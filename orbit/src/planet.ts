import {exposure,damageReadout} from './readouts.js'
import {Vector3} from 'three/webgpu'
import {flankSignals} from './chase'
import {map,destination} from './destination.js'
import {rotationGuide} from './orientation'

import {survey} from './survey'
import {Budget,makeRenderer} from './renderer'
import {compileInSlices} from './optics'
import {pageMeter} from './frame-meter.js'
import {buildOutpost,type Frame,type Outpost} from './outpost'
import {slicer} from './slices'
import {storedPilot,pilotFor,PILOTS} from './pilots.js'
import {inputs} from './input'
import {actionBar,hydrateIcons,primeHud,loadFaces} from './ground-hud'
import {pauseSheet} from './ground-pause'
import {groundSound} from './ground-sound'
import {setValue,toastQueue,hydrate} from './ui-kit/kit.js'
import {pilotFromAddress,quantiseAim,aimHeading} from './ground-kit.js'
import {parseBinds,serialiseBinds,compileBinds} from './ground-binds.js'
import {desktopClass,deskFraming,pixelCeiling} from './ground-desk.js'
import type {Desk} from './outpost'
import {guardTouch} from './touch-guard.js'
import {walkingRoute,expedition,stepExpedition,lootNote,KITS,KEEPER} from '../../server/expedition-sim.js'

const id=<T extends HTMLElement=HTMLElement>(name:string)=>document.getElementById(name) as T
const val=(key:string)=>id<HTMLInputElement>(key).value
const box=(key:string)=>id<HTMLInputElement>(key).checked
const panel=id<HTMLDialogElement>('panel'),start=id<HTMLButtonElement>('main'),canvas=document.querySelector('canvas')!
const prefs=['view','auto','left','size','opacity','tier','calm']
// The kit's drawings for the page's own markup, before anything measures or paints it.
hydrateIcons()
const params=new URLSearchParams(location.search),runId=params.get('run'),stage=Number(params.get('stage')),hosted=window.parent!==window
// Frame times and transition marks for the gate (directive 5.1). Published on a debug or test page only.
const timing=pageMeter(import.meta.env.MODE==='test'||undefined)
if(params.get('warm')!=='1')timing.mark('load:planet:start')
let settle=0
// 0 not held · 1 waiting to draw the first film frame · 2 drawn, waiting for the host to show it
let filmHeld=0
const joined=hosted&&params.get('join')==='1'
// Every state the HUD and the pause sheet can take is painted once, out of sight, before the pilot
// has control, so its first paint is not a long frame in the fight (ground-hud.ts). While it runs
// the HUD's elements are not the page's to write: the cut to play waits for it and pause ignores it.
let priming:Promise<void>|null=null
function prime(hold:number){
 timing.mark('load:planet-hud:start')
 priming=primeHud(hold).finally(()=>{priming=null;timing.mark('load:planet-hud:end')})
 return priming
}
// Those paints only count for a page the browser is compositing, and a frame its host hides
// (visibility) is not: measured, a HUD primed in a hidden frame still cost 267 ms at the reveal
// and 116 and 66 ms in the first seconds of control. Two ways to be composited before the pilot
// looks:
//  · A warmed page is told to enter (k9-enter) only once the host's glow covers the whole screen
//    (SheeT src/landing.js), and the host shows this page's frame under that glow as it says so:
//    `shown` in the message (`underCover` here). The page primes then, before it says it has
//    loaded, and the reveal that follows has nothing left to paint.
//  · Any other joined page (no warm-up, or a host that does not say `shown`) waits for the host
//    to say it is on screen (k9-shown) and primes there, under the glow as it lifts, holding its
//    first picture (the film's first frame, or the first frame of a fight it rejoins) for that long.
let underCover=false,wasShown=false,onShown:(()=>void)|null=null
const onScreen=()=>wasShown?Promise.resolve():new Promise<void>(done=>{onShown=done})
if(joined)window.addEventListener('message',e=>{
 if(e.source!==parent||e.origin!==location.origin||e.data?.type!=='k9-shown')return
 wasShown=true;onShown?.();onShown=null
})
// Screen shake is the flight's setting (Off / Reduced / Full in abyss.settings.v1; SheeT
// src/settings.js, and seam.js shakeScale for the multipliers): the ground camera's shake takes
// the same share of it. Read when the page starts and again whenever the store changes, as the
// sound's levels are (ground-sound.ts), so a change made in the flight's settings holds here at once.
const SHAKE:Record<string,number>={off:0,reduced:.4,full:1}
function shakeSetting(){
 try{
  const level=JSON.parse(localStorage.getItem('abyss.settings.v1')||'{}')?.shake
  return typeof level==='string'&&Object.hasOwn(SHAKE,level)?SHAKE[level]:1
 }catch{return 1}
}
let shakeGain=shakeSetting()
window.addEventListener('storage',e=>{if(e.key===null||e.key==='abyss.settings.v1'){shakeGain=shakeSetting();world?.setShake(shakeGain)}})
const practice=!runId,quality=new Budget(),stick=inputs(),hotbar=actionBar()
const notices=toastQueue(id('toasts'))
// Where a point on the ground is across the screen, 0 to 1, for the sound's place between the ears.
const heard=new Vector3()
const sound=groundSound((x,z)=>world?Math.min(1,Math.max(0,(heard.set(x,1,z).project(world.camera).x+1)/2)):.5,import.meta.env.MODE==='test')
// The stick, the five actions and the ground itself are pointer driven. On iOS a double
// tap or a hold on them must never reach Safari, or it zooms and opens the text magnifier.
guardTouch({held:'canvas,#stick,#actions,#shade,#letter'})
const orientation=rotationGuide(hosted&&params.get('rotate')==='1')
const sector=Number.isSafeInteger(stage)&&stage>0?String(stage).padStart(2,'0'):'04'
let shipNumber=Number(params.get('hull')||(hosted?0:1)),paint=params.get('paint')||(hosted?'':'blue')
let cancelReturn=()=>{}
const tag=(label:string)=>{id('tag').textContent='Sector '+sector+'　 /　 '+label}
tag('Planetary descent')
document.title=destination.title+' • SheeTy Abyss'
id('site').textContent=destination.site+' · '+sector
id('title').textContent=destination.title
const tell=(type:string,data:object={})=>{if(hosted)parent.postMessage({type,...data},location.origin)}
// The pilot of this visit: the address (`pilot`, or an older `loadout`), else the hangar's stored
// choice. Online the landing was sent by the host with the same value and the authority's state
// carries the kit; this page never sends it.
const pilotChoice=storedPilot(),pilotId=pilotFromAddress(params,pilotChoice.id)
const kitNow=()=>(state.player as {kit?:string}).kit||pilotId
const saved=(k:string)=>{try{return localStorage.getItem('k9.'+k)}catch{return null}}
const save=(k:string,v:string)=>{try{localStorage.setItem('k9.'+k,v)}catch{}}
// Which key, mouse button and pad button does what: a stored choice, edited on the pause sheet's
// controls page (ground-binds.js). The captions on the action bar follow it and the device in use.
let binds=parseBinds(saved('binds'))
stick.setBinds(compileBinds(binds))
const caption=()=>hotbar.captions(binds,stick.device,stick.family)
stick.onDevice=caption
caption()
// A desktop-class window (wide, fine pointer) gets the desktop presentation: a longer, lower
// camera, a larger shadow map and a native-resolution picture (ground-desk.js, directive J-2).
// Asked again on every resize, so a window can change class without the visit restarting.
const finePointer=matchMedia('(pointer:fine)')
let desk=desktopClass(innerWidth,innerHeight,finePointer.matches)
const deskNow=()=>{desk=desktopClass(innerWidth,innerHeight,finePointer.matches);document.body.classList.toggle('is-desk',desk)}
deskNow()
// What a frame is told about the desktop: the framing for this window's shape and the aim to draw
// the reticle for. One object, rewritten each frame.
const aimView={heading:0,point:null as {x:number,z:number}|null},ground={x:0,z:0}
const deskView:Desk={framing:null,aim:null}
let framedFor=0
function framing(){
 if(!desk){deskView.framing=null;framedFor=0;return}
 const aspect=innerWidth/innerHeight
 if(framedFor!==aspect){framedFor=aspect;deskView.framing=deskFraming(aspect)}
}
let world:Outpost|null=null,graphics:Awaited<ReturnType<typeof makeRenderer>>|null=null
let state=expedition(pilotId,stage||1) as Frame,raf=0,prev=0,acc=0,elapsed=0,seq=0,busy=false,netTimer=0,queued:Promise<any>=Promise.resolve()
let loadGeneration=0,mode='briefing',outbound=false,cinema=0,disposed=false,slow=0,warned=false,receipt:{items:number[],shards?:number}|null=null
const duration=6.4
// A further automatic step only after sustained misses on the lowest
// tier. Leave text, controls, input sampling and fixed simulation step alone.
let relief=false,pressure=0,headroom=0
let renderScale=1,overBudget=0,underBudget=0
function pace(ms:number){
 // Retain the requested lighting, maps and shadows on slower laptops.
 // Only the internal render size changes. Ignore isolated compilation stalls.
 if(quality.preset==='3'||quality.preset==='2'){
  overBudget=ms>40?overBudget+1:Math.max(0,overBudget-1)
  underBudget=ms<21?underBudget+1:0
  if(overBudget>=12&&renderScale>.65){
   renderScale=Math.max(.65,renderScale-.12);overBudget=0;return true
  }
  if(underBudget>=150&&renderScale<1){
   renderScale=Math.min(1,renderScale+.06);underBudget=0;return true
  }
 }
 const auto=quality.preset==='auto'&&quality.tier===0
 pressure=auto&&ms>42?pressure+Math.min(ms,150):Math.max(0,pressure-2*ms)
 headroom=ms<26?headroom+ms:Math.max(0,headroom-3*ms)
 if((!relief&&pressure>2000)||(relief&&(!auto||headroom>5200))){
  relief=!relief;pressure=headroom=0;return true
 }
 return false
}
// Cinematic passes are unlike combat. Let the film shed resolution quickly,
// but do not carry shader warmup or a slow capture into the player's budget.
let misses=0,cinemaStep=0
function filmPace(ms:number){
 if(quality.preset!=='auto'||cinemaStep===2)return
 misses=ms>43?misses+1:Math.max(0,misses-1)
 if(misses>=4){misses=0;cinemaStep++;resize()}
}
function inOrbit(){
 return mode==='film'&&(outbound?1-cinema:cinema)<.475&&quality.preset!=='0'
}
function resize(){
 if(!graphics||mode==='leaving'||(mode==='result'&&state.phase!=='failed'))return
 // Ultra on a desktop draws at the screen's own resolution, up to the desktop ceiling below
 // (the shared budget stops at 2.56 megapixels, under a 2560-wide window).
 const ratio=relief ? Math.min(matchMedia('(pointer:coarse)').matches?.85:.67,devicePixelRatio) : desk&&quality.tier===3 ? Math.min(Math.max(1,devicePixelRatio),2.5) : quality.pixelRatio()
 // Bound fill cost on large screens and keep a separate budget for combat.
 const limit=inOrbit()?1400000:780000
 const filmRatio=Math.min(devicePixelRatio,inOrbit()?1.85:1.42,Math.sqrt(limit/(innerWidth*innerHeight)))
 let target=Math.min(ratio,Math.sqrt(pixelCeiling(desk,quality.tier)/(innerWidth*innerHeight)))
 if(mode==='film'&&quality.preset!=='0'&&!relief){
  target=quality.preset==='3'?target:quality.preset==='2'?Math.max(filmRatio,target*.86):filmRatio
  if(quality.preset==='auto'&&cinemaStep>0)target=Math.min(target,cinemaStep===1?1:.72)
 }
 if(quality.preset==='auto'&&!inOrbit())target=Math.min(target,Math.sqrt((relief?470000:1180000)/(innerWidth*innerHeight)))
 graphics.renderer.setDrawingBufferSize(innerWidth,innerHeight,target*(mode==='film'?1:renderScale))
 // A new buffer is empty until something draws into it. Play and the films draw the next frame
 // themselves; a paused or finished visit would sit behind its sheet as a blank until resumed.
 if(mode==='result'||mode==='paused'||mode==='film-pause')drawDefeat()
}
function configure(graphicsChanged=true){
 document.body.classList.toggle('left',box('left'));document.body.style.setProperty('--alpha',String(+val('opacity')/100))
 document.body.classList.toggle('ak-left-handed',box('left'))
 document.body.style.setProperty('--key',val('size')+'px')
 document.body.classList.toggle('calm',box('calm'));document.body.classList.toggle('ak-reduce-motion',box('calm'))
 stick.setFollow(val('view')==='follow'&&params.get('ground')!=='classic')
 if(!graphicsChanged)return
 slow=0;warned=false
 relief=false;pressure=headroom=0
 if(quality.preset!==val('tier')){renderScale=1;overBudget=underBudget=0}
 quality.preset=val('tier')
 quality.tier=quality.preset==='auto'?1:+quality.preset
 resize()
}
// Honor per-planet preferences until the parent flight preset changes.
const flightPreset=hosted?params.get('graphics'):null
const tiers:Record<string,string>={auto:'auto',saver:'0',balanced:'1',high:'2',ultra:'3'}
if(flightPreset&&Object.prototype.hasOwnProperty.call(tiers,flightPreset)&&saved('flightPreset')!==flightPreset){
 id<HTMLSelectElement>('tier').value=tiers[flightPreset]
 save('tier',tiers[flightPreset]);save('flightPreset',flightPreset)
}
for(const name of prefs){
 const el=id<HTMLInputElement>(name),v=saved(name)
 if(el.type==='checkbox')el.checked=v===null?name==='calm'&&matchMedia('(prefers-reduced-motion:reduce)').matches:v==='1'
 else if(v!==null)el.value=v
 el.onchange=()=>{save(name,el.type==='checkbox'?String(+el.checked):el.value);configure(name==='tier')}
}
// The sliders' fill follows their thumb (kit).
hydrate()
// Sound follows the ship's setting until it is switched here.
{
 const el=id<HTMLInputElement>('sound'),v=saved('sound')
 if(v!==null)sound.enabled=v==='1'
 el.checked=sound.enabled
 el.onchange=()=>{save('sound',String(+el.checked));sound.enabled=el.checked}
}
configure();window.addEventListener('resize',()=>{deskNow();resize()})
finePointer.addEventListener?.('change',()=>{deskNow();resize()})
function syncBack(){id('back').hidden=hosted&&mode==='result'}
function dialog(title:string,desc:string,button:string,status:string){
 cancelReturn();sheets.close()
 panel.classList.remove('loading','secured','lost')
 tag('Planetary descent')
 start.hidden=false
 panel.querySelector<HTMLElement>('.buttons')!.hidden=false
 id('title').textContent=title;id('desc').textContent=desc;start.textContent=button;id('status').textContent=status
 id('gear').hidden=mode!=='briefing';id('options').hidden=mode==='result'||mode==='error'
 syncBack()
 if(!panel.open)panel.showModal()
}
function cargo(host=id('cargo')){
 host.replaceChildren()
 for(const i of state.loot){
  const [name,rarity]=map.loot[i],[kind,use]=lootNote(String(name))
  const row=document.createElement('li'),text=document.createElement('span'),title=document.createElement('span'),label=document.createElement('span'),note=document.createElement('span')
  // A name, a plain type line and one sentence on what it is for.
  row.className='ak-item ak-rarity--'+String(rarity).toLowerCase();text.className='ak-item__text'
  title.className='ak-item__name';label.className='ak-item__type';note.className='ak-item__use'
  title.textContent=String(name);label.textContent=rarity+' · '+kind;note.textContent=use
  text.append(title,label,note);row.append(text);host.append(row)
 }
 return state.loot.length
}
function stop(){cancelAnimationFrame(raf);clearTimeout(netTimer);stick.reset();prev=0;acc=0}
function fail(message:string){
 if(disposed||mode==='error')return
 orientation(false)
 stop();mode='error';id('ui').hidden=id('letter').hidden=true
 dialog('Link interrupted',message,'Retry','Return to space to restore the ship checkpoint. Unsecured cargo will be lost.')
 start.disabled=false;id('back').hidden=false;busy=false
}
function request(op:string,extra:object={}){
 const perform=async()=>{
  const body=JSON.stringify({action:params.get('wing')==='1'?'sortie':'planet',runId,stage,op,...extra})
  for(let i=0;i<3;i++){
   const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),3200)
   try{
    const res=await fetch('/api/sheet/authority',{method:'POST',headers:{'Content-Type':'application/json'},body,signal:abort.signal})
    if(res.status===429||res.status>=500)throw Error('Retry')
    if(!res.ok)return Promise.reject(Error('Checkpoint unavailable · '+res.status))
    const data=await res.json()
    if(data.state){state=data.state;seq=data.sequence;receipt=data.receipt}
    return data
   }catch(e){if(i===2)throw e;await new Promise(r=>setTimeout(r,120*(i+1)))}
   finally{clearTimeout(timeout)}
  }
 }
 queued=queued.then(perform,perform);return queued
}
async function poll(){
 if(mode!=='play'||disposed)return
 const t=performance.now()
 try{
  const data=await request('input',{seq:seq+1,input:stick.read()})
  if(mode!=='play'||disposed)return
  if(data.space){releaseWorld();tell('k9-space',data);return}
  if(data.paused){void pause();return}
  lastPacket=performance.now()
  if(state.phase==='extracted'||state.phase==='failed'){finish();return}
  netTimer=window.setTimeout(poll,Math.max(12,85-(performance.now()-t)))
 }catch{fail('Reconnect within 90 seconds to continue.')}
}
function put(name:string,value:string){
 const slot=id(name)
 if(slot.textContent!==value)slot.textContent=value
}
const life=id('life'),ult=id('ult'),bagShard=id('bag-shard'),task=id('task')
const plot=survey(),flanks=flankSignals()
const crown=id('crown'),integrity=id('integrity'),threat=id('threat')
const notches=[...integrity.querySelectorAll<HTMLElement>('.ak-boss__notch')]
// What the page last wrote, so a frame with nothing new writes nothing.
const shown={boss:-1,ghost:-1,ghostAt:0,turns:-1,life:-1,ult:-1,low:false}
const flag=(el:Element,name:string,on:boolean)=>{if(el.classList.contains(name)!==on)el.classList.toggle(name,on)}
let skipHit=false,played='',inbound=false,taken=false
const loss=damageReadout(),damage=id('damage')
function hud(){
 plot(state)
 const p=state.player,enemy=state.enemies.find(o=>o.type==='keeper')
 if(crown.hidden!==!enemy)crown.hidden=!enemy
 const amount=loss(enemy,state.tick)
 if(damage.hidden!==!amount)damage.hidden=!amount
 if(amount)put('damage','−'+amount)
 flag(task,'engaged',!!enemy)
 if(enemy){
  const fraction=enemy.hp/enemy.max
  put('foe',map.boss);put('percent','Phase '+enemy.phase+' · '+Math.ceil(100*fraction)+'%')
  // Where the Keeper turns, from the rules' own table: the same test the simulation makes.
  const variant=(enemy as {variant?:number}).variant===0?0:1
  if(shown.turns!==variant){
   shown.turns=variant
   const turns:readonly number[]=variant===0?KEEPER.phases:[.5]
   notches.forEach((notch,i)=>{notch.hidden=i>=turns.length;if(i<turns.length)notch.style.setProperty('--at',String(turns[i]))})
  }
  // The bar drops at once; the paler bar behind it follows half a second later, so a hit can be read.
  if(shown.boss!==fraction){
   if(fraction>shown.ghost||shown.boss<0)shown.ghost=fraction
   shown.boss=fraction;shown.ghostAt=state.tick+15
   setValue(integrity,fraction,shown.ghost)
  }else if(shown.ghost!==fraction&&state.tick>=shown.ghostAt){shown.ghost=fraction;setValue(integrity,fraction,fraction)}
  const warning=enemy.warn,remaining=warning?warning.at-state.tick:0
  if(threat.hidden!==(remaining<=0))threat.hidden=remaining<=0
  if(warning&&remaining>0){
   const inside=exposure(warning,p)
   flag(threat,'ak-chip--danger',inside)
   put('threat-label',(inside?'Evade':'Incoming')+' · '+(Math.ceil(remaining/3)/10).toFixed(1)+' s')
  }
 }else shown.boss=-1
 const healing=p.hp<p.max&&(p.regenAt??Infinity)-state.tick<=12
 flag(life,'is-recovering',healing)
 put('vital',p.hp+' / '+p.max)
 const health=p.hp/p.max
 if(shown.life!==health){shown.life=health;setValue(life,health,health);flag(life,'is-low',health<=.3)}
 const kill=state.defeat,age=kill?state.tick-kill.tick:Infinity
 if(kill&&played!==kill.id+'/'+kill.tick){
  played=kill.id+'/'+kill.tick;inbound=taken=skipHit=false
  if(age<35)tell('k9-hit')
 }
 if(kill&&age>=51&&!inbound){inbound=true;if(age<96)tell('k9-inbound')}
 if(state.shardTaken&&!taken){taken=true;tell('k9-shard')}
 put('bag-count',state.loot.length+' / '+map.capacity)
 if(bagShard.hidden!==!state.shardTaken)bagShard.hidden=!state.shardTaken
 document.body.classList.toggle('hurt',p.hurt>state.tick&&!box('calm'))
 const dest=state.shard||state.pad||map.extraction
 const meters=state.phase==='return'?walkingRoute(p,dest).length:0
 const range=Number.isFinite(meters)?Math.ceil(meters)+' m':'Follow beacon'
 const goal=state.phase==='return'?age<46?map.boss+' defeated':state.progress?'Boarding · '+((90-state.progress)/30).toFixed(1)+' s':
   state.shard?'Sheet Shard · '+range:age<96?'Ship inbound':'Board ship · '+range:
  enemy?map.boss+' · Phase '+enemy.phase:state.wave===2&&state.spawnAt?'Suit recharged · '+map.boss:state.wave===0?'Clear the landing zone':state.wave===1?'Clear the '+map.biome:'Reach the north relay'
 put('goal',goal)
 hotbar.update(state.player,state.tick)
 // The ultimate's charge, also where the eyes rest: beside the health.
 const charge=Math.round(100*hotbar.ult)
 if(shown.ult!==charge){shown.ult=charge;setValue(ult,charge/100);put('ult-value',hotbar.ultReady?'Ready':charge+'%')}
 sound.update(state)
}
// Authoritative samples arrive at about 12 Hz. Blend corrections on the
// presentation layer only. Late data, dodges and transitions snap to server
// coordinates, and only real inputs are ever sent back.
let lastPacket=0
const displayed=new Map<number,{x:number,z:number}>()
function presentFrame(ms:number){
 if(practice||mode!=='play'||performance.now()-lastPacket>240){
  displayed.clear()
  return state
 }
 const f=1-Math.exp(-ms/46),dt=Math.min(50,ms)*.001
 const {x,z}=stick.read(false),n=Math.max(1,Math.hypot(x,z))
 const p=state.player,velocity=((KITS as Record<string,{speed:number}>)[kitNow()]?.speed||6.4)*dt/n
 function follow<T extends Point2>(slot:number,target:T,dx=0,dz=0){
  let prev=displayed.get(slot)
  if(!prev||Math.hypot(target.x-prev.x,target.z-prev.z)>1.4){
   prev={x:target.x,z:target.z};displayed.set(slot,prev)
  }else{
   prev.x+=(target.x-prev.x)*f+dx
   prev.z+=(target.z-prev.z)*f+dz
  }
  return {...target,x:prev.x,z:prev.z}
 }
 return {...state,player:follow(-1,p,x*velocity,z*velocity),enemies:state.enemies.map(e=>follow(e.id,e))}
}
type Point2={x:number,z:number}
// The page's size, kept from the last resize: reading it in a frame makes the browser lay the page out there and then.
let viewW=innerWidth,viewH=innerHeight
window.addEventListener('resize',()=>{viewW=innerWidth;viewH=innerHeight})
const targetPoint=new Vector3()
// Where the mouse points on the ground, as a heading from the pilot (0 along +z). The page owns the
// camera, so it does this for the input layer; null when no mouse is aiming or it points at the sky.
function pointerHeading(){
 const at=stick.pointer
 if(!at||!world||mode!=='play')return null
 const eye=world.camera.position
 targetPoint.set(2*at.x/innerWidth-1,1-2*at.y/innerHeight,.5).unproject(world.camera).sub(eye)
 if(targetPoint.y>-.0001)return null
 const k=-eye.y/targetPoint.y,p=state.player
 ground.x=eye.x+targetPoint.x*k;ground.z=eye.z+targetPoint.z*k
 return Math.atan2(ground.x-p.x,ground.z-p.z)
}
// The aim the rules are being sent this frame, for the reticle: the same quantised heading, and
// the cursor's point on the ground when it is the mouse that aims. Null when nothing aims (touch,
// keys alone): the rules then face the nearest hostile and there is nothing to draw.
function aimNow(){
 const toward=pointerHeading()
 stick.aimAt(toward)
 if(mode!=='play')return null
 const sent=stick.read(false) as {aim?:number}
 if(!Number.isInteger(sent.aim))return null
 aimView.heading=aimHeading(sent.aim!)
 aimView.point=toward!==null&&stick.pointer&&quantiseAim(toward)===sent.aim?ground:null
 return aimView
}
function draw(ms=16){
 if(!world||!graphics)return
 const view=stick.camera(mode==='play'?ms:0,state.phase==='return'&&(!state.defeat||state.tick-state.defeat.tick>=41),state)
 const displayedFrame=presentFrame(ms)
 // Read against the camera of the frame before: the pointer has not moved a frame's worth.
 framing();deskView.aim=aimNow()
 world.draw(displayedFrame,innerWidth/innerHeight,elapsed,!box('calm'),mode==='film'?cinema:null,outbound,quality.tier,skipHit,view,deskView)
 graphics.lens.draw(world.scene,world.camera,quality.tier,box('calm'),mode==='film'?(inOrbit()?'orbit':'descent'):'ground')
 const enemy=displayedFrame.enemies.find(e=>e.type==='keeper'),lock=id('lock')
 let tracked=false
 if(enemy&&mode==='play'&&view){
  targetPoint.set(enemy.x,1.65,enemy.z).project(world.camera)
  if(Math.abs(targetPoint.x)<.8&&Math.abs(targetPoint.y)<.64&&Math.abs(targetPoint.z)<1){
   tracked=true
   // Moved by transform alone: the compositor shifts the layer, nothing is laid out or painted.
   lock.style.transform='translate3d('+((targetPoint.x+1)*viewW/2).toFixed(1)+'px,'+((1-targetPoint.y)*viewH/2).toFixed(1)+'px,0)'
   flag(lock,'is-danger',!!enemy.warn)
  }
 }
 if(lock.hidden!==!tracked)lock.hidden=!tracked
 flanks(displayedFrame,world.camera,!!view&&mode==='play'&&state.phase!=='return')
}
function frame(now:number){
 if(disposed||!['film','play'].includes(mode))return
 const info=graphics?.renderer.info.memory
 timing.sample(now,info&&{textures:info.textures,geometries:info.geometries})
 // The first second and a half of control is the seam the recordings measured; after it, play.
 if(settle&&now>=settle){settle=0;timing.mark('cut:film-ground:end',now);timing.mark('play:ground:start',now)}
 const raw=prev?Math.max(0,now-prev):16;prev=now;elapsed+=Math.min(raw,200)/1000
 if(mode==='film'){
  filmPace(raw)
  const before=inOrbit()
  // Exclude long startup stalls. Once moving, keep the descent on time
  // even on the fallback renderer. A visibility pause resets prev.
  // A host that joins on a glow (?join=1) is still covering this frame: draw the film's first
  // frame and wait, so the pilot sees the descent from its start. The loaded signal follows that
  // frame, so the cover never lifts off an empty canvas.
  if(filmHeld){if(filmHeld===1){filmHeld=2;requestAnimationFrame(()=>tell('k9-loaded'))}}
  else cinema=Math.min(1,cinema+Math.min(cinema<.01?150:1000,raw)/(duration*1000))
  if(before!==inOrbit())resize()
  if(cinema>=1){void handoff();return}
 }else{
  const resized=quality.update(raw)
  if(pace(raw)||resized)resize()
  if(practice){
   acc+=Math.min(raw,200)
   while(acc>=1000/30){stepExpedition(state as any,stick.read());acc-=1000/30}
   if(['extracted','failed'].includes(state.phase)){finish();return}
  }
  slow=raw>42?slow+Math.min(raw,250):Math.max(0,slow-2*raw)
  if(slow>5200&&!warned){
   warned=true
   notices.push({kind:'frame-rate',tone:'warning',icon:'warning',text:quality.preset==='auto'?'Adapting graphics to frame rate':'Low frame rate · Try Automatic in settings'})
  }
  hud()
  // Start on a controller pauses (the sheet reads the controller from there on).
  if(stick.start){void pause();return}
 }
 try{draw(raw)}catch{fail('The graphics device stopped responding.');return}
 // A heavy hit is felt as well as seen, on a controller that can (J-5): the cue is the effect kit's
 // camera shake, so reduced motion, which asks for no shake, gets no rumble either.
 if(mode==='play'&&world)stick.rumble(world.shake.trauma,!box('calm'))
 raf=requestAnimationFrame(frame)
}
function film(exit:boolean){
 orientation(!exit)
 stop();mode='film';outbound=exit;cinema=box('calm')||!world?.hasFilm?1:0
 misses=cinemaStep=0
 resize()
 id('ui').hidden=true;id('letter').hidden=false
 if(exit)timing.mark('play:ground:end')
 if(exit||!filmHeld)timing.mark('play:'+(exit?'ascent':'descent')+':start')
 tell(exit?'k9-ascent':'k9-entry')
 raf=requestAnimationFrame(frame)
}
function finish(){
 if(state.phase==='extracted')film(true)
 else result()
}
// The ascent is the transition. Let the parent prepare its first frame,
// then release the checkpoint immediately, even for reduced motion.
function prepareFlight(){
 const ticket=String(performance.timeOrigin)+'-'+String(performance.now())
 function prepared(e:MessageEvent){
  if(e.source!==parent||e.origin!==location.origin||e.data?.type!=='k9-prepared'||e.data.ticket!==ticket)return
  cancelReturn()
  if(!e.data.ok){fail('Flight preparation failed. Retry to restore your ship.');return}
  void leave()
 }
 const deadline=window.setTimeout(()=>{cancelReturn();void leave()},6000)
 cancelReturn=()=>{
  clearTimeout(deadline)
  window.removeEventListener('message',prepared)
  cancelReturn=()=>{}
 }
 window.addEventListener('message',prepared)
 tell('k9-prepare',{ticket})
}
function drawDefeat(){
 // A failed final frame must never block the retry or return actions.
 try{draw(0)}catch(error){console.warn('Could not frame the last signal',error)}
}
function result(){
 orientation(false)
 stop();mode='result';id('letter').hidden=id('ui').hidden=true
 const success=state.phase==='extracted'
 if(!success)drawDefeat()
 if(success&&!practice&&!receipt){fail('Awaiting a cargo receipt. Retry to check the flight record.');return}
 if(success&&hosted){prepareFlight();return}
 cargo()
 const banked=practice?Number(Boolean(state.shardTaken)):receipt?.shards||0
 const count=practice?state.loot.length:receipt?.items.length||0
 const desc=count+' component'+(count===1?'':'s')+'　·　'+banked+' Sheet Shard'+(banked===1?'':'s')
 const hit=state.fatalHit
 const source=hit?.source==='keeper'?map.boss:hit?.source==='hazard'?'Terrain':hit?.source
 const down=state.ally&&state.player.hp>0?'Wingmate down':'Pilot down'
 const cause=source&&hit?source[0].toUpperCase()+source.slice(1)+' · −'+hit.damage+' HP. ':''
 dialog(success?'Cargo secured':down,success?desc:cause+'Unsecured cargo lost. Banked inventory is safe.',
  hosted?'Return to flight':'Fly again',
  practice?'Guest · Local cargo only · No account rewards':success?'Account · Cargo banked':'Ship checkpoint retained')
 if(!success)tag('Ground combat')
 panel.classList.toggle('lost',!success)

}
async function handoff(){
 if(mode==='loading')return
 mode='loading';stop();id('letter').hidden=true
 if(priming){await priming;if(disposed||mode!=='loading')return}
 timing.mark('play:'+(outbound?'ascent':'descent')+':end')
 if(outbound){timing.mark('cut:planet-flight:start');result();return}
 timing.mark('cut:film-ground:start')
 resize()
 save('seen','1')
 if(practice)state.phase='active'
 else try{
  // A reduced-motion arrival skips the cinematic that normally warms ground shaders.
  // Submit a first frame before starting the server input lease.
  draw()
  await request('activate')
 }catch{fail('Could not activate the expedition.');return}
 if(disposed||mode!=='loading')return
 play()
}
function play(){
 settle=performance.now()+1500;stop();displayed.clear();lastPacket=0;panel.close();sheets.close();mode='play';hud();id('ui').hidden=false;id('letter').hidden=true
 if(!practice)void poll()
 raf=requestAnimationFrame(frame)
}
// The pause sheet (ground-pause.ts). Resume takes the same path the old Resume button took;
// leaving asks first, then takes the same path the old Return button took.
const sheets=pauseSheet({resume:()=>void enter(),leave:()=>void leave(),
 binds(next){binds=next;save('binds',serialiseBinds(next));stick.setBinds(compileBinds(next));caption()}})
async function pause(tab:'moves'|'cargo'|'controls'='moves'){
 if(!['play','film'].includes(mode)||priming)return
 const prior=mode
 id('ui').hidden=true;id('letter').hidden=true
 // The span the frame meter judges as play ends here; a resume starts a new one.
 if(prior==='play'){if(settle){settle=0;timing.mark('cut:film-ground:end')}else timing.mark('play:ground:end')}
 stop();mode=prior==='film'?'film-pause':'paused';sound.hush();notices.clear()
 const held=state.loot.length,enemy=state.enemies.find(o=>o.type==='keeper')
 sheets.open({
  kit:kitNow(),tab,binds,device:stick.device,family:stick.family,
  mission:prior==='film'?'On approach to '+destination.title+'.':id('goal').textContent+(enemy?' · '+Math.ceil(100*enemy.hp/enemy.max)+'%':''),
  // The authority holds a paused landing for ninety seconds; practice is held for as long as you like.
  hold:practice?null:90,
  // Renderer and frame-time figures are for developers: only with ?debug=1, never on a player's pause screen.
  debug:prior==='play'&&graphics&&params.get('debug')==='1'?timing.read(graphics.backend,canvas.width+'×'+canvas.height+' · '+quality.preset):'',
  cargo,
  cargoNote:(held?held+' of '+map.capacity+' carried':'Nothing carried yet')+(state.shardTaken?' · Sheet Shard taken':'')+'. Cargo is yours once you board the ship'+(practice?'; a practice landing keeps none of it.':'.'),
  leaveLabel:hosted?'Return to ship':'Leave',
  leaveTitle:'Leave '+destination.title+'?',
  // What is lost, in the directive's words (F-9); then what happens to the landing.
  leaveText:(held?'Cargo not yet secured: '+held+' of '+map.capacity+' will be left behind. ':'You carry no cargo yet. ')+
   (practice?'This practice landing ends here.':'Your ship returns to its checkpoint; what you have banked is safe.')
 })
 if(!practice)try{await request('pause')}catch{fail('Could not confirm pause.')}
}
// Test builds only: every shader stage and pipeline the renderer makes once loading is over, with
// the object and material that asked for it (window.__pipes). Anything listed is a first use the
// loading passes missed.
function watchPipelines(renderer:unknown){
 const r=renderer as {backend:Record<string,(...a:any[])=>unknown>,_pipelines:Record<string,(...a:any[])=>unknown>}
 const log:unknown[][]=(window as any).__pipes=[]
 const where=()=>mode+(mode==='film'?(outbound?' out ':' in ')+cinema.toFixed(3):'')
 const path=(o:any)=>{const names=[];for(let n=o;n&&names.length<5;n=n.parent)names.push(n.name||n.type);return names.join(' < ')}
 const wrap=(host:Record<string,(...a:any[])=>unknown>,key:string,say:(...a:any[])=>string)=>{
  const inner=host[key]
  host[key]=function(this:unknown,...a:any[]){
   const from=performance.now(),out=inner.apply(this,a)
   if(mode!=='loading'&&log.length<400)log.push([from,where(),key,say(...a),+(performance.now()-from).toFixed(1)])
   return out
  }
 }
 const material=(m:any)=>m?(m.name||m.type)+(m.transparent?' transparent':'')+(m.fog===false?'':' fog')+(m.lights?' lit':''):''
 wrap(r.backend,'createProgram',(stage:any)=>stage.stage+' '+(stage.name||'')+' '+stage.code.length)
 wrap(r.backend,'createRenderPipeline',(o:any)=>path(o.object)+' | '+material(o.material)+' | target '+(o.context?.renderTarget?o.context.renderTarget.texture?.name||'rt':'canvas'))
 wrap(r._pipelines,'_releasePipeline',()=>'')
 wrap(r._pipelines,'_releaseProgram',(stage:any)=>stage.stage+' '+(stage.name||''))
}
// Renderer, world, meshes, textures and pipelines for this planet. Nothing here needs the server,
// so a host can ask for it before the landing is confirmed (warm) and the cut finds it ready.
let worldShip=''
async function prepareScene(generation:number){
 // A few milliseconds of work, then let the page that is on screen draw a frame (slices.ts).
 const breathe=slicer()
 if(world&&worldShip!==shipNumber+'-'+paint+'-'+kitNow()){world.dispose();world=null}
 if(!graphics){
  timing.mark('load:planet-renderer:start')
  const acquired=await makeRenderer(canvas,message=>{
   // On device loss a fresh canvas/context is required. A verified reload
   // resumes the checkpoint. Guest practice cannot settle inventory.
   if(disposed)return
   if(!practice&&params.get('backend')!=='webgl'){
    const path=new URL(location.href);path.searchParams.set('backend','webgl')
    location.replace(path.href);return
   }
   fail(message)
  },quality.preset==='1')
  if(disposed||mode!=='loading'||generation!==loadGeneration){acquired.dispose();return false}
  // Asked now, with nothing waiting in the GPU process: the first texture that filters at an angle
  // asks the driver for this and waits on this thread behind everything sent before it (racing.ts).
  try{acquired.renderer.getMaxAnisotropy()}catch{}
  graphics=acquired;resize()
  if(import.meta.env.MODE==='test')watchPipelines(acquired.renderer)
  timing.mark('load:planet-renderer:end')
  await breathe('renderer',true)
 }
 if(disposed||mode!=='loading'||generation!==loadGeneration)return false
 if(world&&!world.hasFilm&&!box('calm')){world.dispose();world=null}
 if(!world){
  const shadows=quality.tier>=2
  graphics.renderer.shadowMap.enabled=shadows
  timing.mark('load:planet-build:start')
  const temp=await buildOutpost(shadows,quality.tier===0,quality.tier===3,graphics.lens.capable,pilotFor(kitNow()).livery,
   {renderer:graphics.renderer,quality:quality.preset,wing:params.get('wing')==='1',pause:breathe,desk})
  try{
   timing.mark('load:planet-build:end');timing.mark('load:planet-assets:start')
   await temp.preload(shipNumber,paint,quality.tier===0,!box('calm'))
   timing.mark('load:planet-assets:end')
   if(!disposed&&mode==='loading'&&generation===loadGeneration){
    const calm=box('calm')
    // Upload meshes and textures and link the actual pipelines while the
    // loading card is visible. No simulation time or server lease is consumed.
    id('status').textContent='Preparing approach lights…'
    const renderer=graphics.renderer
    canvas.style.visibility='hidden'
    try{
     renderer.setDrawingBufferSize(48,48,1)
     // Yield between scene variants. The loading panel stays responsive
     // during parallel linking and no input or simulation lease is running.
     // Reduced motion skips the cinematic but still needs the ground
     // pipeline before the first combat frame.
     for(const k of temp.hasFilm&&!calm?[.405,.76,null]:[null]){
      if(disposed||mode!=='loading'||generation!==loadGeneration)break
      const phase=k===null?'ground':k<.475?'orbit':'descent'
      timing.mark('load:planet-'+phase+':start')
      const tier=quality.tier
      await breathe('look',true)
      framing()
      temp.draw(state,innerWidth/innerHeight,0,!calm,k,false,tier,false,k===null?stick.look??undefined:undefined,deskView)
      if(k===null)temp.prepareGround()
      await breathe('pose',true)
      await graphics.lens.prepare(temp.scene,temp.camera,tier,phase,calm,breathe)
      if(k===null&&!disposed&&mode==='loading'&&generation===loadGeneration){
       // The hull has a second, see-through finish for when the pilot stands under it, which is
       // where play begins. Draw the first for real, then link and draw the other.
       graphics.lens.draw(temp.scene,temp.camera,tier,calm,phase)
       temp.prepareGround(true)
       await graphics.lens.prepare(temp.scene,temp.camera,tier,phase,calm,breathe)
      }
      if(disposed||mode!=='loading'||generation!==loadGeneration)break
      await breathe('compiled',true)
      graphics.lens.draw(temp.scene,temp.camera,tier,calm,phase)
      await renderer.waitForGPU()
      timing.mark('load:planet-'+phase+':end')
     }
     if(!disposed&&generation===loadGeneration&&mode==='loading'&&quality.preset==='auto'&&quality.tier>0){
      // Compile the alternate static materials before accepting input.
      temp.draw(state,innerWidth/innerHeight,0,false,null,false,0)
      await compileInSlices(renderer,temp.scene,temp.camera,breathe)
      renderer.render(temp.scene,temp.camera)
     }
     await renderer.waitForGPU()
    }finally{
     canvas.style.visibility=''
     if(!disposed)resize()
    }
   }
  }
  catch(e){temp.dispose();throw e}
  if(disposed||mode!=='loading'||generation!==loadGeneration){temp.dispose();return false}
  world=temp;worldShip=shipNumber+'-'+paint+'-'+kitNow()
  temp.setShake(shakeGain)
 }
 return true
}
// Asked for by the flight while the planet is still approaching (?warm=1). The scene is built and
// compiled out of sight; the landing itself starts when the host sends k9-enter.
let warmed:Promise<void>|null=null
async function warm(){
 const generation=++loadGeneration
 mode='loading'
 timing.mark('load:planet-warm:start')
 try{
  // The HUD's faces are fetched and decoded now; its paints wait for the cover (see `prime`).
  void loadFaces()
  if(await prepareScene(generation))tell('k9-warm')
 }
 catch(e){console.warn('Planet warm-up failed; it will load on entry',e)}
 finally{timing.mark('load:planet-warm:end');if(generation===loadGeneration&&mode==='loading')mode='briefing'}
}
async function enter(){
 if(busy||disposed||mode==='result'&&start.hidden)return
 const generation=++loadGeneration
 busy=true;start.disabled=true
 const timeout=window.setTimeout(()=>{
  if(mode==='loading'&&!disposed)fail('Loading timed out. Return to your ship or retry.')
 },32000)
 try{
  if(mode==='result'){
   if(hosted){await leave();return}
   state=expedition(val('kit'),stage||1) as Frame;id('cargo').replaceChildren();mode='briefing'
  }
  if(mode==='paused'||mode==='film-pause'){
   if(!practice&&mode==='paused')await request('activate')
   if(mode==='film-pause'){panel.close();sheets.close();id('letter').hidden=false;mode='film';if(box('calm'))cinema=1;resize();raf=requestAnimationFrame(frame)}
   else play()
   return
  }
  mode='loading';id('back').hidden=true;
  panel.classList.remove('lost')
  if(hosted){panel.classList.add('loading');id('gear').hidden=id('options').hidden=true;id('title').textContent='';id('desc').textContent=''}
  id('status').textContent='Loading renderer and flight model…'
  // The authenticated checkpoint wins over stale URL hints, including on reload.
  if(!practice){
   const checkpoint=await request('resume')
   if(disposed||mode!=='loading'||generation!==loadGeneration)return
   if(checkpoint.space?.runId===runId){releaseWorld();tell('k9-space',checkpoint);return}
   if(checkpoint.state.planet!==destination.id||checkpoint.state.version!==destination.version)throw Error('Unexpected planet')
   shipNumber=checkpoint.ship.shipNum;paint=checkpoint.ship.color
  }
  if(!Number.isInteger(shipNumber)||shipNumber<1||shipNumber>3||!['red','green','blue','orange','purple'].includes(paint))throw Error('Unknown ship')
  // The suit's livery is the chosen pilot's: settle the kit before the world is built.
  if(practice&&kitNow()!==val('kit'))state=expedition(val('kit'),stage||1) as Frame
  if(!await prepareScene(generation))return
  if(practice)state=expedition(val('kit'),stage||1) as Frame
  if(disposed||mode!=='loading'||generation!==loadGeneration)return
  // Before the page says it has loaded: the HUD's first paints (see `prime` and `underCover`),
  // behind the loading card or under the host's glow. Every way in comes through here: a
  // landing, a rejoin into a fight in progress, reduced motion.
  const painted=!joined||underCover
  if(painted)await prime(2)
  if(disposed||mode!=='loading'||generation!==loadGeneration)return
  // The host keeps the flight on screen until this arrives, so no loading card is seen.
  panel.classList.remove('loading');panel.close();timing.mark('load:planet:end')
  filmHeld=joined&&state.phase==='landing'&&!box('calm')&&!!world?.hasFilm?1:0
  // The film holds its first frame until the host shows it; a page that could not prime under
  // the host's cover does it then.
  const begin=()=>{if(!filmHeld)return;filmHeld=0;prev=0;timing.mark('play:descent:start')}
  if(filmHeld)void onScreen().then(()=>painted||mode!=='film'||outbound?undefined:prime(2)).then(begin,begin)
  else{
   // No film to hold (a rejoin, reduced motion): one frame of where the pilot stands, so the
   // cover lifts off a picture, then the same wait before anything moves.
   if(joined&&!painted)try{draw(0)}catch{}
   tell('k9-loaded')
   if(joined&&!painted){
    await onScreen();await prime(2)
    if(disposed||mode!=='loading'||generation!==loadGeneration)return
   }
  }
  if(state.phase==='landing')film(false)
  else if(['failed','extracted'].includes(state.phase))result()
  else{
   if(!practice){draw();await request('activate')}
   if(!disposed&&generation===loadGeneration&&mode==='loading')play()
  }
 }catch(e){if(generation!==loadGeneration||disposed)return;console.error(e);fail('The scene or checkpoint did not load. Check connectivity, then retry.')}
 finally{clearTimeout(timeout);if(generation===loadGeneration){busy=false;start.disabled=false;syncBack()}}
}
async function leave(){
 if(disposed||mode==='leaving')return
 if(!hosted){location.assign('https://abyss.sheethole.net/');return}
 cancelReturn();stop()
 const op=mode==='result'?'space':'abort';mode='leaving';loadGeneration++
 try{
  let data=practice?{}:await request(op)
  while(data.waiting&&!disposed){await new Promise(r=>setTimeout(r,500));data=await request(op)}
  // Keep the last camera frame alive through the parent's crossfade.
  // pagehide tears down the context when the iframe leaves the document.
  tell('k9-space',data)
  setTimeout(releaseWorld,1400)
 }catch{fail('Could not restore the flight. Retry before leaving.')}
}
id('pause').onclick=()=>void pause()
id('bag').onclick=()=>void pause('cargo')
id('back').onclick=()=>void leave()
start.onclick=()=>void enter()
panel.oncancel=e=>e.preventDefault()
// Esc pauses. With the sheet open the kit has already taken the key (it resumes) and this is skipped.
window.addEventListener('keydown',e=>{if((e.code==='Escape'||stick.pauses(e.code))&&!e.repeat&&!e.defaultPrevented&&!panel.open&&!sheets.isOpen){e.preventDefault();void pause()}})
window.addEventListener('gamepaddisconnected',()=>void pause())
document.addEventListener('visibilitychange',()=>{if(document.hidden)void pause()})
function releaseWorld(){
 if(disposed)return
 disposed=true;orientation(false)
 cancelReturn();stop()
 world?.dispose()
 graphics?.dispose()
 world=null;graphics=null
}
window.addEventListener('pagehide',releaseWorld)
// A back-forward cache restore may revive the document after GPU teardown.
// Restore from the authority checkpoint rather than showing an inert canvas.
window.addEventListener('pageshow',e=>{if(e.persisted&&disposed)location.reload()})
// The test object. Everything that reads the input, the page or the scene is read when it is asked
// for, never when the object is: a harness reads `__k9.state` several times a frame, and one whose
// stand-in for navigator.getGamepads reads it does so from inside this page's own look at the pad.
// (When `input` was read with the object, that look read the pad again, and so on down until the
// stack ran out: about 2,000 rounds and 6 ms for every look at the pad.)
if(import.meta.env.MODE==='test') Object.defineProperty(window,'__k9',{get:()=>({state,mode,get input(){return stick.read(false)},
 // Where a point on the ground is on the page, in client pixels (for a test that aims with the mouse).
 screen:(x:number,z:number,y=1)=>{if(!world)return null;const v=new Vector3(x,y,z).project(world.camera);return v.z<1?{x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2}:null},cinema,outbound,get look(){return stick.look},shipNumber,paint,
 // The desktop presentation: the class of this window, its framing, the reticle's pieces, the device and bindings in use.
 desk,framing:deskView.framing,get reticle(){return world?.reticle},get device(){return stick.device},get family(){return stick.family},binds,get shake(){return world?.shake.trauma},shakeGain,
 get identity(){return world?.identity},get effects(){return world?.effects},get draws(){return graphics?.renderer.info.render.drawCalls},
 get resources(){return graphics&&{...graphics.renderer.info.memory,backend:graphics.backend,tier:quality.tier,
  pixels:canvas.width*canvas.height,relief,canvases:document.querySelectorAll('canvas').length}},
 // Cue and event counts for the sound pass (heard by nobody in a headless run).
 get audio(){return sound.report}})})
// The four pilots, with the health the rules give each (never a copied number).
for(const option of id<HTMLSelectElement>('kit').options){
 const pilot=PILOTS.find(p=>p.id===option.value)
 if(pilot)option.textContent=pilot.name+' · '+(KITS as Record<string,{hp:number}>)[pilot.id].hp+' HP'
}
id<HTMLSelectElement>('kit').value=pilotId
id('pilot-name').textContent='Pilot · '+pilotFor(pilotId).name
hotbar.update(state.player,0)
if(hosted&&params.get('warm')==='1'){
 // Out of sight in the host. Build now, enter when told. No dialog yet: opening one takes the
 // keyboard focus away from the flight that is still being played.
 panel.classList.add('loading');id('title').textContent='';id('desc').textContent=''
 warmed=warm()
 const go=(e:MessageEvent)=>{
  if(e.source!==parent||e.origin!==location.origin||e.data?.type!=='k9-enter')return
  window.removeEventListener('message',go)
  underCover=e.data.shown===true
  timing.mark('load:planet:start')
  panel.showModal()
  tell('k9-ready');void warmed!.then(()=>enter())
 }
 window.addEventListener('message',go)
}else if(hosted){panel.showModal();tell('k9-ready');void enter()}
else panel.showModal()
