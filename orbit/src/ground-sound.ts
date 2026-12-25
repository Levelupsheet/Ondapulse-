// Sound for the ground fight (directive V2.0 package K, first pass): the planet's side of the audio
// layer (docs/abyss/AUDIO_LAYER.md). What is heard for what is in ground-audio.js, as data; this
// file reads a frame of the fight once per drawn frame and asks the layer for the cues it shows.
//
// - Nothing audio exists until the first touch, click or key on this page: the layer, its
//   context and the sound table are all made inside that gesture, and every later gesture
//   unlocks again (cheap, and what iOS needs after an interruption).
// - `update` is only called while the pilot has control, so a paused or hidden page asks for
//   nothing; the layer suspends its own context when the page is hidden.
// - The layer owns the voice limits, the retrigger gaps and the volume; this file allocates
//   nothing per event (one small record per hostile, made when it is first seen).
// - Presentation only. It reads state and never writes it.
// - The music (K-2) and the interface sounds are music.js, the file the flight and the race use.
//   The score engine is made with the layer, on the layer's music bus, so the Music level, the
//   limiter and the duck are the layer's. Which state plays is read here: the film's bars
//   (#letter), the fight's own frame, the Keeper's phase. Hosted in the flight, this page's music
//   starts when the host says the planet is on screen (k9-shown) and then stops the host's
//   (createStage in music.js); the host stops this one when it takes the picture back.
// - The levels are the flight's own (Sound, Volume, Music, Effects in abyss.settings.v1), read
//   again whenever that store changes.
import {sharedAudioLayer} from './audio-layer.js'
import {ABYSS_MUSIC} from './music.js'
import {SOUNDS,STATE_CUES,IMMINENT,BEAM_EVERY,cueFor,deathCue} from './ground-audio.js'
import type {Frame} from './outpost'

type Layer=ReturnType<typeof sharedAudioLayer>
type Seen={type:string,x:number,z:number,frame:number,warnAt:number,imminent:boolean}
const M:any=ABYSS_MUSIC
/** The flight's own settings (SheeT src/settings.js): the planet follows them, it does not write them. */
function flightSettings():{sound:boolean,volume:number,music:number,effects:number}{
 let store:Storage|null=null
 try{store=localStorage}catch{/* Storage can be closed to a frame. */}
 return M.readSettings(store)
}
/** Pure: the state of the score for what the planet shows.
 *  @param film the letterbox bars are up; @param play the pilot has control */
export function groundScene(v:{film:boolean,play:boolean,phase:string,keeper:number,keeperLow:boolean,hostiles:boolean},was:{state:string,intensity:number}){
 if(v.film)return {state:'descent',intensity:0}
 if(v.phase==='failed')return {state:'debriefLoss',intensity:0}
 if(v.phase==='extracted')return {state:'debriefWin',intensity:0}
 if(!v.play)return was
 if(v.keeper>0)return {state:'groundBoss',intensity:v.keeperLow?2:v.keeper>=2?1:0}
 return {state:'ground',intensity:v.hostiles?1:0}
}
/** A planet's own key: the same ground set, moved by a few semitones per stage. */
export const groundKey=(stage:number)=>Number.isFinite(stage)&&stage>0?(Math.floor(stage)*5)%7-3:0
/** @param across where a point on the ground is across the screen, 0 (left) to 1 (right) */
export function groundSound(across:(x:number,z:number)=>number,count=false){
 let layer:Layer|null=null,own=false,enabled=flightSettings().sound
 // ---------- music ----------
 const hosted=window.parent!==window
 const key=groundKey(Number(new URLSearchParams(location.search).get('stage')))
 let music:any=null,stage:any=null,shown=!hosted,took=false,quiet=false
 let scene={state:'descent',intensity:0},phase='',keeperPhase=0,keeperLow=false,hostileAt=-Infinity,heard=true
 function conduct(){
  if(!music)return
  const letter=document.getElementById('letter'),ui=document.getElementById('ui')
  const next=groundScene({film:!!letter&&!letter.hidden,play:!!ui&&!ui.hidden,phase,keeper:keeperPhase,keeperLow,hostiles:performance.now()-hostileAt<4000},scene)
  if(next.state!==scene.state||next.intensity!==scene.intensity){
   const ends=next.state.startsWith('debrief')
   music.set(next.state,{intensity:next.intensity,transpose:next.state==='ground'?key:0,immediate:ends})
   if(ends&&!scene.state.startsWith('debrief'))music.stinger(next.state==='debriefWin'?'extract':'fail')
   scene=next
  }
  // With Sound off or Music at zero the score is not played at all, rather than played unheard.
  const on=shown&&enabled&&heard
  stage.play(on)
  // This page is about to sound: the page above stops its own music.
  if(on&&stage.sounding&&!took){took=true;stage.take()}
 }
 let seenEvent=0,lastTick=-1,hurt=0,defeat='',beamUntil=0,beamAt=0,frame=0,primed=false
 const seen=new Map<number,Seen>()
 // One options object for every call: the layer reads it and keeps nothing of it.
 const at={x:.5,gain:1}
 /** Test build only: how often each cue and each event kind was asked for. */
 const counts=count?{cues:{} as Record<string,number>,kinds:{} as Record<string,number>,unknown:{} as Record<string,number>}:null
 function cue(name:string,x:number,z:number,gain=1){
  if(counts)counts.cues[name]=(counts.cues[name]||0)+1
  if(!layer||!enabled)return
  at.x=across(x,z);at.gain=gain
  layer.play(name,at)
 }
 function apply(){
  if(!layer)return
  // A host page's layer carries the host's settings; only a layer this page made takes them here.
  // The interface follows the Effects level, as it does in the flight.
  const s=flightSettings()
  heard=s.sound&&s.volume>0&&s.music>0
  if(own)layer.settings({sound:enabled&&s.sound,volume:s.volume,music:s.music,effects:s.effects,interface:s.effects})
 }
 // The flight's settings sheet writes the store while this page is open in its frame.
 window.addEventListener('storage',e=>{if(e.key===null||e.key===M.SETTINGS_KEY)apply()})
 /** Inside a user gesture (or once the host has shown this page, the gesture having been made there).
  *  The first call makes the layer, its sounds and the score's voices: nothing is made later. */
 function unlock(){
  if(!layer){
   const host=(globalThis as any).__abyssAudio
   let parentLayer:unknown=null
   try{parentLayer=window.parent!==window?(window.parent as any).__abyssAudio:null}catch{/* another origin */}
   own=!host&&!parentLayer
   layer=sharedAudioLayer({settings:{...flightSettings(),sound:enabled}})
   for(const name in SOUNDS)layer.define(name,(SOUNDS as Record<string,any>)[name])
   for(const name in M.UI_CUES)layer.define('ui.'+name,{category:'ui',synth:M.UI_CUES[name]})
   apply()
   const context=layer.context()
   if(context&&own){
    music=M.createMusic({context,destination:layer.bus('music')})
    stage=M.createStage(window,music,{id:'planet'})
    stage.levels=()=>{const s=layer!.stats();return {master:s.master,music:s.buses.music,context:s.state,scene}}
    stage.bus=M.createTap(context,layer.bus('music'))
    music.set(scene.state,{immediate:true})
    const able=()=>{stage.able(context.state==='running');conduct()}
    context.addEventListener?.('statechange',able)
    window.setInterval(conduct,250)
    window.addEventListener('pagehide',()=>{stage.give();music.stop(60)})
    able()
   }
  }
  void layer.unlock()
 }
 const gesture=()=>unlock()
 window.addEventListener('pointerdown',gesture,true)
 window.addEventListener('keydown',gesture,true)
 // Shown by the host: the pilot's gesture was made on the page above, which the browser counts
 // for a frame of the same origin. Where it does not, the first touch here starts the sound.
 if(hosted)window.addEventListener('message',e=>{
  if(e.source!==window.parent||e.origin!==location.origin||e.data?.type!=='k9-shown')return
  shown=true
  let active=false
  try{active=!!navigator.userActivation?.hasBeenActive||!!(window.parent as any).navigator.userActivation?.hasBeenActive}catch{/* another origin */}
  if(active)unlock()
  conduct()
 })
 M.bindUi(document,(cue:string)=>{if(enabled)layer?.play('ui.'+cue)})
 // Called for each hostile that was in the last frame and is not in this one.
 let fighting=false,nowFrame=0
 const gone=(o:Seen,id:number)=>{
  if(o.frame===nowFrame)return
  seen.delete(id)
  const name=fighting?deathCue(o.type):null
  if(name)cue(name,o.x,o.z)
 }
 function reset(g:Frame){
  seen.clear();hurt=g.player.hurt;defeat=g.defeat?g.defeat.id+'/'+g.defeat.tick:'';beamUntil=0
  seenEvent=0
  for(let i=0;i<g.events.length;i++){const e=g.events[i],id=e.id??e.start*32+i+1;if(id>seenEvent)seenEvent=id}
  for(const e of g.enemies)seen.set(e.id,{type:e.type,x:e.x,z:e.z,frame:frame+1,warnAt:e.warn?e.warn.at:-1,imminent:!!e.warn&&e.warn.at-g.tick<=IMMINENT})
  primed=true
 }
 /** Once per drawn frame of play. */
 function update(g:Frame){
  const tick=g.tick,p=g.player
  // A new visit, a resume or a long gap: take the frame as the starting point and say nothing.
  if(quiet){quiet=false;music?.level(1,400)}
  phase=g.phase
  if(!primed||tick<lastTick||tick-lastTick>45){lastTick=tick;reset(g);frame++;return}
  if(tick===lastTick)return
  lastTick=tick;nowFrame=++frame;fighting=g.phase!=='extracted'
  // ---------- events, each once ----------
  let newest=seenEvent
  for(let i=0;i<g.events.length;i++){
   const e=g.events[i],id=e.id??e.start*32+i+1
   if(id<=seenEvent)continue
   if(id>newest)newest=id
   if(tick-e.start>12)continue
   if(counts)counts.kinds[e.kind]=(counts.kinds[e.kind]||0)+1
   const name=cueFor(e.kind)
   if(name)cue(name,e.x,e.z)
   else if(counts)counts.unknown[e.kind]=(counts.unknown[e.kind]||0)+1
   if(e.kind==='shift')music?.stinger('phase')
   // The beam hums for as long as it turns.
   if(e.kind==='spin'){beamUntil=e.end;beamAt=tick+BEAM_EVERY}
  }
  seenEvent=newest
  // ---------- hostiles: an attack wound up, about to land, and a hostile gone ----------
  let keeper:Frame['enemies'][number]|null=null
  for(const e of g.enemies){
   let o=seen.get(e.id)
   if(!o){o={type:e.type,x:e.x,z:e.z,frame:nowFrame,warnAt:-1,imminent:false};seen.set(e.id,o)}
   o.x=e.x;o.z=e.z;o.frame=nowFrame
   if(e.type==='keeper')keeper=e
   const w=e.warn
   if(!w){o.warnAt=-1;continue}
   if(w.at!==o.warnAt){o.warnAt=w.at;o.imminent=false;cue(STATE_CUES.telegraph,e.x,e.z,e.type==='keeper'?1:.7)}
   if(!o.imminent&&w.at-tick<=IMMINENT){o.imminent=true;if(w.at>tick)cue(STATE_CUES.imminent,e.x,e.z,e.type==='keeper'?1:.7)}
  }
  seen.forEach(gone)
  // What the score follows: hostiles on the field, and the Keeper's phase and last third.
  if(g.enemies.length)hostileAt=performance.now()
  keeperPhase=keeper?Math.max(1,keeper.phase||1):0
  keeperLow=!!keeper&&keeper.max>0&&keeper.hp/keeper.max<.34
  if(keeper&&tick<beamUntil){if(tick>=beamAt){beamAt=tick+BEAM_EVERY;cue(STATE_CUES.beam,keeper.x,keeper.z)}}
  else beamUntil=0
  // ---------- the pilot is hit; the Keeper falls ----------
  if(p.hurt>hurt&&p.hurt>tick)cue(STATE_CUES.hurt,p.x,p.z)
  hurt=p.hurt
  const d=g.defeat,key=d?d.id+'/'+d.tick:''
  if(key!==defeat){defeat=key;if(d&&tick-d.tick<35){cue(STATE_CUES.defeat,d.x,d.z);music?.stinger('kill')}}
 }
 return {update,
  /** The sound switch in the settings. */
  set enabled(on:boolean){enabled=on;apply();if(!on&&own)layer?.stopAll({fadeMs:60})},
  get enabled(){return enabled},
  /** The page paused, or the fight ended: let what is sounding fade. Only a layer of this page's. */
  hush(){if(own)layer?.stopAll({fadeMs:140});primed=false;quiet=true;music?.level(.45,300)},
  /** For the test build: cue and event counts, and the layer's own figures once it exists. */
  get report(){return {counts,created:!!layer,own,enabled,layer:layer?layer.stats():null,music:stage?stage.stats():null,scene}}}
}
