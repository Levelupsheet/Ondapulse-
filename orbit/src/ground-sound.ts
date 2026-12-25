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
import {sharedAudioLayer} from './audio-layer.js'
import {SOUNDS,STATE_CUES,IMMINENT,BEAM_EVERY,cueFor,deathCue} from './ground-audio.js'
import type {Frame} from './outpost'

type Layer=ReturnType<typeof sharedAudioLayer>
type Seen={type:string,x:number,z:number,frame:number,warnAt:number,imminent:boolean}
/** The flight's own settings (SheeT src/settings.js): the planet follows them, it does not write them. */
const FLIGHT_SETTINGS='abyss.settings.v1'
function flightSettings(){
 try{
  const raw=JSON.parse(localStorage.getItem(FLIGHT_SETTINGS)||'null')
  if(raw&&typeof raw==='object')return {sound:raw.sound!==false,volume:typeof raw.volume==='number'&&Number.isFinite(raw.volume)?Math.min(1,Math.max(0,raw.volume)):.8}
 }catch{/* Storage can be closed to a frame. */}
 return {sound:true,volume:.8}
}
/** @param across where a point on the ground is across the screen, 0 (left) to 1 (right) */
export function groundSound(across:(x:number,z:number)=>number,count=false){
 let layer:Layer|null=null,own=false,enabled=flightSettings().sound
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
  if(own)layer.settings({sound:enabled,volume:flightSettings().volume})
 }
 /** Inside a user gesture. The first call makes the layer and its sounds. */
 function unlock(){
  if(!layer){
   const host=(globalThis as any).__abyssAudio
   let parentLayer:unknown=null
   try{parentLayer=window.parent!==window?(window.parent as any).__abyssAudio:null}catch{/* another origin */}
   own=!host&&!parentLayer
   layer=sharedAudioLayer({settings:{...flightSettings(),sound:enabled}})
   for(const name in SOUNDS)layer.define(name,(SOUNDS as Record<string,any>)[name])
   apply()
  }
  void layer.unlock()
 }
 const gesture=()=>unlock()
 window.addEventListener('pointerdown',gesture,true)
 window.addEventListener('keydown',gesture,true)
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
  if(keeper&&tick<beamUntil){if(tick>=beamAt){beamAt=tick+BEAM_EVERY;cue(STATE_CUES.beam,keeper.x,keeper.z)}}
  else beamUntil=0
  // ---------- the pilot is hit; the Keeper falls ----------
  if(p.hurt>hurt&&p.hurt>tick)cue(STATE_CUES.hurt,p.x,p.z)
  hurt=p.hurt
  const d=g.defeat,key=d?d.id+'/'+d.tick:''
  if(key!==defeat){defeat=key;if(d&&tick-d.tick<35)cue(STATE_CUES.defeat,d.x,d.z)}
 }
 return {update,
  /** The sound switch in the settings. */
  set enabled(on:boolean){enabled=on;apply();if(!on&&own)layer?.stopAll({fadeMs:60})},
  get enabled(){return enabled},
  /** The page paused, or the fight ended: let what is sounding fade. Only a layer of this page's. */
  hush(){if(own)layer?.stopAll({fadeMs:140});primed=false},
  /** For the test build: cue and event counts, and the layer's own figures once it exists. */
  get report(){return {counts,created:!!layer,own,enabled,layer:layer?layer.stats():null}}}
}
