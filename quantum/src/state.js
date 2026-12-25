let previewUntil=0
const $=s=>document.getElementById(s),read=(k,d)=>{try{return JSON.parse(localStorage.getItem('qs1'+k))??d}catch{return d}},save=(k,v)=>{try{localStorage.setItem('qs1'+k,JSON.stringify(v))}catch{}}
let cfg={ui:.7,volume:.48,music:.24,fx:.6,auto:false,calm:false,perf:false,dead:.14,quality:4,...read('options',{})}
if(platform?.wormhole)cfg.quality=platform.wormhole.quality??4
const autoQuality=()=>matchMedia('(pointer:coarse)').matches||navigator.hardwareConcurrency<5?1:2
let quality=cfg.quality===4?autoQuality():cfg.quality,selected=read('ship',[1,'blue']),track=0,laps=3,difficulty=1,mode='Quick Race',game,me=0,watch=0,cam=0,count=3,paused=false,playback,record=[],cup=null,account=null,online=false,roster=[],db=read('records',{}),lastInput=[],time=0,screen='home'
const modes=['Quick Race','Online Race','Grand Prix','Time Trial','Survival','Practice'],levels=['Rookie','Pilot','Elite','Quantum','Ascendant'],names=['You','Kestrel','Sora','Vanta','Flux','Nyx'],rating=['Beginner','Intermediate','Advanced','Intermediate','Advanced','Intermediate','Expert','Legendary']
const fmt=t=>t?floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0'):'—',esc=s=>String(s).replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';')
// ---- sound ----
// One context per page, made in a gesture: effects and the engines on one bus, the music on another,
//   bus -> master -> limiter -> destination.
// The music is the shared score engine (music.js, the file the flight and the planet use): the
// race state while a race runs, its final-stretch level near the line, the hub theme in the menu
// of the standalone game, a debrief colour at the result. Inside the flight (platform.wormhole)
// the levels are the flight's own settings, read from its store and again whenever it changes, and
// this page's music starts when the grid is released (racePicture, called on quantum-go) and then
// stops the flight's; the flight stops this one when it takes the picture back (createStage).
let audio,master,engine,thrust,beat=0
let fxBus,musicBus,raceMusic=null,raceStage=null,raceScene='',raceLevel=1,raceKey=0,raceShown=!platform?.wormhole,rampUntil=0,stored=null
const uiGate=ABYSS_MUSIC.createUiGate()
// The race's own effect recipes were balanced against its old master (0.48) and effects level (0.6).
const FX_TRIM=.36,MUSIC_TRIM=4.8
const LV={master:0,fx:0,music:0}
function raceLevels(){
 if(platform?.wormhole){
  if(!stored){let store=null;try{store=localStorage}catch{}stored=ABYSS_MUSIC.mixLevels(ABYSS_MUSIC.readSettings(store))}
  LV.master=stored.master;LV.fx=stored.effects*FX_TRIM;LV.music=stored.music
 }else{LV.master=cfg.volume;LV.fx=cfg.fx;LV.music=Math.min(2,cfg.music*MUSIC_TRIM)}
 return LV
}
if(platform?.wormhole&&typeof window.addEventListener==='function')window.addEventListener('storage',e=>{if(e.key===null||e.key===ABYSS_MUSIC.SETTINGS_KEY)stored=null})
function tone(f,d=.13,type='sine',vol=.15,to=f,music=false,delay=0){
 if(!audio||audio.state!=='running')return
 let o=audio.createOscillator(),a=audio.createGain(),t=audio.currentTime+delay
 o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+d)
 // A few milliseconds of rise: a tone that starts at full level clicks.
 a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(Math.max(.0002,vol),t+.004);a.gain.exponentialRampToValueAtTime(.0001,t+d)
 o.connect(a).connect(music?musicBus:fxBus);o.start(t);o.stop(t+d+.01)
 o.onended=()=>{o.disconnect();a.disconnect()}
}
// An interface cue from the shared table (focus, sheet open and close, error...), a few voices at most.
function uiTone(cue){
 const layers=ABYSS_MUSIC.UI_CUES[cue]
 if(!layers||!audio||audio.state!=='running'||!uiGate.allow(audio.currentTime,ABYSS_MUSIC.cueLength(layers)))return
 for(const l of layers)if(l.kind==='tone')tone(l.freq,l.duration,l.type,l.gain/FX_TRIM*cfg.ui/.7,l.to,false,l.delay)
}
// Menu buttons already sound through ui.js; the pedals and the stick must not.
if(typeof document.addEventListener==='function')ABYSS_MUSIC.bindUi(document,uiTone,{skip:['press','tab','confirm','back','toggle']})
function sound(){
 if(!window.AudioContext)return
 if(audio){if(audio.state==='suspended'&&!document.hidden)audio.resume();return}
 audio=new AudioContext();master=audio.createGain()
 const limiter=audio.createDynamicsCompressor(),lv=raceLevels()
 limiter.threshold.value=-3;limiter.knee.value=0;limiter.ratio.value=20;limiter.attack.value=.003;limiter.release.value=.25
 master.connect(limiter).connect(audio.destination);master.gain.value=lv.master
 fxBus=audio.createGain();fxBus.gain.value=lv.fx;fxBus.connect(master)
 musicBus=audio.createGain();musicBus.gain.value=lv.music;musicBus.connect(master)
 engine=audio.createOscillator();engine.type='triangle';thrust=audio.createGain();thrust.gain.value=0;engine.connect(thrust).connect(fxBus);engine.start()
 whine=audio.createOscillator();whine.type='sine';filterGain=audio.createGain();filterGain.gain.value=0;whine.connect(filterGain).connect(fxBus);whine.start()
 raceMusic=ABYSS_MUSIC.createMusic({context:audio,destination:musicBus})
 raceStage=ABYSS_MUSIC.createStage(window,raceMusic,{id:'race'})
 raceStage.levels=()=>({master:master.gain.value,music:musicBus.gain.value,fx:fxBus.gain.value,context:audio.state,scene:raceScene})
 raceStage.bus=ABYSS_MUSIC.createTap(audio,musicBus)
 const able=()=>raceStage.able(audio.state==='running')
 audio.addEventListener('statechange',able);able()
 window.addEventListener('pagehide',()=>{raceStage.give();raceMusic.stop(60)})
 conduct()
}
window.addEventListener('pointerdown',sound)
// The grid is released: the race has the picture. The pilot's gesture was made on the flight's
// page, which the browser counts for a frame of the same origin; where it does not, the first
// touch or key here starts the sound.
function racePicture(){
 raceShown=true
 let active=false
 try{active=!!navigator.userActivation?.hasBeenActive||!!parent.navigator.userActivation?.hasBeenActive}catch{}
 if(active)sound()
}
let whine,filterGain
// Kept for ui.js: the circuit's score. Each of the three themes is the race state in its own key.
function score(index){raceKey=[0,3,-2][index]||0;conduct()}
// Which state of the score plays, from what the race is doing. Called every frame; it only acts on a change.
function conduct(p){
 if(!raceMusic)return
 let next='hub',intensity=0,key=0
 if(game&&!game.finished){
  const span=game.laps*game.c.length,car=p||game.cars[me]
  next='race';key=raceKey
  if(mode!=='Practice'&&car&&span-car.s<Math.max(600,.15*(span-(game.c.start||0))))intensity=1
 }else if(game){
  const rank=order(game).indexOf(game.cars[me])
  next=rank>=0&&rank<3&&!game.cars[me].out?'debriefWin':'debriefLoss'
 }
 const id=next+intensity+key
 if(id!==raceScene){
  const was=raceScene
  raceScene=id
  raceMusic.set(next,{intensity,transpose:key,immediate:next!=='race'||!was.startsWith('race')})
  if(next==='race'&&intensity&&was.startsWith('race'))raceMusic.stinger('final')
  if(was.startsWith('race')&&next.startsWith('debrief'))raceMusic.stinger(next==='debriefWin'?'extract':'fail')
 }
 const level=paused?.4:1
 if(level!==raceLevel){raceLevel=level;raceMusic.level(level,300)}
 // With Sound off or Music at zero the score is not played at all, rather than played unheard.
 raceStage.play(raceShown&&LV.master>0&&LV.music>0)
 // This page is about to sound: the page above stops its own music.
 if(raceShown&&raceStage.sounding&&!raceStage.took){raceStage.took=true;raceStage.take()}
}
function mix(p){
 if(!audio)return
 const n=audio.currentTime
 const lv=raceLevels()
 if(n>rampUntil){
  // Levels follow the settings while the page runs, by ramps.
  if(Math.abs(master.gain.value-lv.master)>.002||Math.abs(fxBus.gain.value-lv.fx)>.002||Math.abs(musicBus.gain.value-lv.music)>.002){
   master.gain.setTargetAtTime(lv.master,n,.03);fxBus.gain.setTargetAtTime(lv.fx,n,.03);musicBus.gain.setTargetAtTime(lv.music,n,.03);rampUntil=n+.3
  }
 }
 conduct(p)
 if(whine){
  const v=p?p.v/300:0
  whine.frequency.setTargetAtTime(90+(p?p.ship[0]*31:0)+v*419,n,.09)
  filterGain.gain.setTargetAtTime(p?(v*.048+(p.fire?.067:0)+abs(lastInput[4]||0)*.04):0,n,.06)
 }
}
if(typeof document.addEventListener==='function')document.addEventListener('visibilitychange',()=>{
 if(document.hidden){window.onblur();audio?.suspend().catch(()=>{})}
 else{last=performance.now();audio?.resume().catch(()=>{})}
})
