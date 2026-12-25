import type {Frame} from './outpost'
import {packInput,aimFrom,quantiseAim} from './ground-kit.js'
import {compileBinds,defaultBinds,heldBits,padBits,anyHeld,padFamily,rumblePlan,padMark,padSettle,padClaims} from './ground-binds.js'
// Controls (docs/abyss/GROUND_RULES_V2.md): five buttons and an optional aim.
//  Touch     the stick moves; five action buttons; a swipe on the ground turns the view.
//  Keyboard  WASD or arrows move; Space dodges; Q and E the skills; R or F the ultimate;
//            Enter strikes; J and L turn the view; C faces it north.
//  Mouse     aims; the left button strikes, the right dodges; a middle-button drag turns the view.
//  Gamepad   left stick moves, right stick aims; A strike (and the right trigger), B dodge, X and Y
//            the skills, either bumper the ultimate; the d-pad turns the view.
// `aim` is sent only while a mouse or a right stick is aiming; without it the rules face the nearest
// hostile, which is what touch and a keyboard alone get.
// The keys, mouse buttons and pad buttons above are the defaults: which is which is a stored
// choice (ground-binds.js) that the pause sheet edits. The sticks are fixed.
export type Device='touch'|'keys'|'pad'
export function inputs(){
 const joy=document.querySelector<HTMLElement>('#stick')!,knob=joy.querySelector('i')!
 const actions=[...document.querySelectorAll<HTMLButtonElement>('[data-button]')]
 const held=new Map<number,number>(),keys=new Set<string>(),clicks=new Set<string>(),pad=document.querySelector('canvas')!
 let dx=0,dz=0,stick:number|null=null,taps=0
 let binds=compileBinds(defaultBinds())
 // Which device the pilot last used: it picks the captions on the action bar (keys or pad glyphs).
 let device:Device=matchMedia('(pointer:coarse)').matches?'touch':'keys',padId='',onDevice:(()=>void)|null=null
 // A pad takes the device by being used, which is a change in what it reports since the device was
 // last settled (`mark`, ground-binds.js): a stick that drifts, or a button that is simply held,
 // reports the same thing every frame and claims nothing, so it cannot trade the captions back and
 // forth with a mouse that is moving. A moving mouse, in turn, leaves a pad that is in use alone.
 const mark=padMark()
 let settle=false,padAt=-1e9
 const use=(next:Device,id='')=>{if(device===next&&(next!=='pad'||padId===id))return;if(device==='pad'&&next!=='pad')settle=true;device=next;if(next==='pad')padId=id;onDevice?.()}
 // One look at the controller for each task. A frame reads the input several times (each rules
 // tick, the drawn frame, the reticle, the camera, the rumble) and all of them are given the same
 // pad. A read made during the look itself gets the one before: a harness whose stand-in for
 // navigator.getGamepads reads this page would otherwise go round until the stack ran out.
 let seen:Gamepad|null=null,fresh=false
 const stale=()=>{fresh=false}
 function gamepadNow(){
  if(fresh)return seen
  fresh=true;queueMicrotask(stale)
  // Some embedders disable Gamepad access. Keep touch and keys active.
  try{seen=Array.from(navigator.getGamepads?.()||[]).find(p=>p&&p.connected!==false)||null}catch{seen=null}
  return seen
 }
 // Which device last aimed: a mouse that moved, or nothing (touch, keys, a pad's own stick).
 let pointing=false,mx=0,my=0,heading:number|null=null
 let enabled=false,locked=false,drag:number|null=null,px=0,py=0
 let manualUntil=0
 const angles={angle:0,pitch:0}
 function center(){angles.angle=angles.pitch=0;drag=null}
 function setFollow(on:boolean){enabled=on;if(!on)center()}
 function rotate(dx:number,dy:number){
  if(dx||dy)manualUntil=performance.now()+2200
  angles.angle-=dx
  angles.pitch=Math.max(-1.25,Math.min(3.1,angles.pitch+dy))
 }
 function camera(ms:number,returning:boolean,state:Frame){
  locked=returning
  if(!enabled)return
  if(returning)center()
  else if(ms){
   const dt=Math.min(ms,75)*.001
   // The right stick aims now; the d-pad turns the view on a pad.
   const pad=gamepadNow()
   const press=(i:number)=>Number(!!pad?.buttons?.[i]?.pressed),any=(list:number[])=>Number(list.some(i=>pad?.buttons?.[i]?.pressed))
   if(any(binds.padNorth))center()
   rotate((any(binds.padTurnRight)-any(binds.padTurnLeft)+Number(anyHeld(keys,binds.turnRight))-Number(anyHeld(keys,binds.turnLeft)))*dt*2.75,(press(13)-press(12))*dt*2.5)
   const boss=state.enemies.find(e=>e.type==='keeper')
   if(boss&&drag===null&&performance.now()>manualUntil){
    const delta=Math.atan2(state.player.x-boss.x,state.player.z-boss.z)-angles.angle
    angles.angle+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*3))
   }
  }
  return angles
 }
 // Start on a controller. After a reset (a pause) a Start that is still down is not a new press.
 let startWas=false,startTap=false
 const reset=()=>{startTap=false;startWas=true;drag=null;held.clear();stick=null;keys.clear();clicks.clear();dx=dz=taps=0;heading=null;knob.style.transform='';actions.forEach(b=>b.classList.remove('is-held'))}
 function move(e:PointerEvent){
  if(stick!==e.pointerId)return
  const r=joy.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,z=e.clientY-r.top-r.height/2
  const mag=Math.max(r.width*.33,Math.hypot(x,z));dx=x/mag;dz=z/mag
  knob.style.transform='translate('+dx*r.width*.29+'px,'+dz*r.height*.29+'px)'
 }
 joy.onpointerdown=e=>{if(stick!==null)return;e.preventDefault();stick=e.pointerId;joy.setPointerCapture(stick);move(e)}
 joy.onpointermove=move
 joy.onpointerup=joy.onpointercancel=joy.onlostpointercapture=e=>{if(stick===e.pointerId){dx=dz=0;stick=null;knob.style.transform=''}}
 for(const b of actions){
  const bit=Number(b.dataset.button)
  b.onclick=e=>{if(e.detail===0)taps|=bit}
  b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);held.set(e.pointerId,bit);taps|=bit;b.classList.add('is-held')}
  b.onpointerup=b.onlostpointercapture=b.onpointercancel=e=>{held.delete(e.pointerId);if(![...held.values()].includes(bit))b.classList.remove('is-held')}
 }
 // Which mouse buttons are down, from the event's own mask: a second button pressed while one is
 // held arrives as a move, not as a press, so the mask is the only whole picture. Only bound
 // buttons count; true when one of them is down.
 const MASK:[number,string][]=[[1,'Mouse0'],[2,'Mouse2'],[4,'Mouse1'],[8,'Mouse3'],[16,'Mouse4']]
 function mouseButtons(e:PointerEvent){
  let down=false
  for(const [mask,code] of MASK){
   const bit=binds.bits.get(code)||0
   if(!bit)continue
   if(e.buttons&mask){down=true;if(!clicks.has(code)){clicks.add(code);taps|=bit}}
   else clicks.delete(code)
  }
  return down
 }
 pad.onpointerdown=e=>{
  if(e.pointerType==='mouse'&&binds.bits.has('Mouse'+e.button)&&mouseButtons(e)){if(e.button)e.preventDefault()}
  else if(enabled&&!locked&&drag===null&&(e.pointerType!=='mouse'||e.button===1)){drag=e.pointerId;px=e.clientX;py=e.clientY;e.preventDefault()}
  else return
  pad.setPointerCapture(e.pointerId)
 }
 pad.onpointermove=e=>{
  if(e.pointerType==='mouse'&&e.button>=0&&pad.hasPointerCapture(e.pointerId))mouseButtons(e)
  if(drag!==e.pointerId||locked)return
  rotate((e.clientX-px)*.006,(e.clientY-py)*.012);px=e.clientX;py=e.clientY
 }
 pad.oncontextmenu=e=>e.preventDefault()
 pad.onpointerup=pad.onlostpointercapture=pad.onpointercancel=e=>{
  if(e.pointerType==='mouse'){
   // pointerup names the button that changed; a lost capture releases them all.
   if(e.type==='pointerup')mouseButtons(e)
   else clicks.clear()
  }
  if(drag===e.pointerId)drag=null
 }
 // A mouse that moves is aiming, wherever on the page it is; a touch hands aiming back to the rules.
 window.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){pointing=true;mx=e.clientX;my=e.clientY;if(device!=='pad'||performance.now()-padAt>400)use('keys')}})
 window.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'){pointing=true;mx=e.clientX;my=e.clientY;use('keys')}else{pointing=false;heading=null;use('touch')}},true)
 window.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open],.ak-sheet.is-open'))return
  use('keys')
  if(binds.north.includes(e.code))center()
  // Space would also press whichever button has the focus.
  if(e.code==='Space')e.preventDefault()
  keys.add(e.code);if(!e.repeat)taps|=binds.bits.get(e.code)||0
 })
 window.addEventListener('keyup',e=>keys.delete(e.code))
 window.addEventListener('blur',reset)
 function read(consume=true){
  const gamepad=gamepadNow()
  const axis=(n:number)=>{const x=gamepad?.axes?.[n]||0;return Math.abs(x)>.17?x:0}
  // Start is not a move: the page takes it as pause. Read here, from the one look at the pad.
  const startDown=binds.padPause.some((i:number)=>gamepad?.buttons?.[i]?.pressed)
  if(startDown&&!startWas)startTap=true
  startWas=startDown
  let buttons=taps|(document.querySelector<HTMLInputElement>('#auto')!.checked?1:0)
  if(consume)taps=0
  for(const value of held.values())buttons|=value
  const fromPad=padBits(gamepad?.buttons,binds)
  buttons|=heldBits(keys,binds)|heldBits(clicks,binds)|fromPad
  const k=(codes:string[])=>+anyHeld(keys,codes),bound=(x:number)=>Math.min(1,Math.max(-1,x))
  const x=bound(dx+k(binds.right)-k(binds.left)+axis(0)),z=bound(dz+k(binds.down)-k(binds.up)+axis(1))
  // A pad that is being used is the pilot's device from then on (until a key, the mouse or a touch).
  if(gamepad){
   const padNow=fromPad|(startDown?256:0)
   if(settle){settle=false;padSettle(mark,padNow,gamepad.axes)}
   else if(padClaims(mark,padNow,gamepad.axes)){padAt=performance.now();use('pad',gamepad.id||'')}
  }
  const c=Math.cos(angles.angle),s=Math.sin(angles.angle),mag=Math.max(1,Math.hypot(x,z))
  // A right stick aims in the view's own frame, like the left one moves; it wins over the mouse.
  const ax=gamepad?.axes?.[2]||0,az=gamepad?.axes?.[3]||0
  let aim=aimFrom(ax*c+az*s,az*c-ax*s)
  if(aim!==null)pointing=false
  else if(pointing&&heading!==null)aim=quantiseAim(heading)
  return packInput((x*c+z*s)/mag,(z*c-x*s)/mag,buttons,aim)
 }
 // Rumble for a heavy hit (J-5), where the pad that is in use has an actuator. `trauma` is the
 // effect kit's camera shake, which is already nothing under reduced motion.
 let shaken=0
 function rumble(trauma:number,allowed:boolean){
  const before=shaken;shaken=trauma
  if(device!=='pad')return
  const g=gamepadNow()
  const actuator=(g as (Gamepad&{vibrationActuator?:{playEffect?:(kind:string,o:object)=>Promise<unknown>}})|null|undefined)?.vibrationActuator
  const plan=rumblePlan(trauma,before,allowed&&!!actuator?.playEffect)
  if(plan)try{void actuator!.playEffect!('dual-rumble',{startDelay:0,...plan})?.catch?.(()=>{})}catch{}
 }
 return {read,reset,camera,setFollow,rumble,get look(){return enabled?{...angles}:null},
  /** The bindings to read from now on (a compiled set from ground-binds.js). */
  setBinds(next:ReturnType<typeof compileBinds>){binds=next;keys.clear();clicks.clear();taps=0},
  /** True for a key that pauses. */
  pauses:(code:string)=>binds.pause.includes(code),
  /** Which device the pilot last used, the pad's family for its glyphs, and a callback when either changes. */
  get device(){return device},get family(){return padFamily(padId)},
  set onDevice(fn:(()=>void)|null){onDevice=fn},
  /** True once for each press of Start on a controller. */
  get start(){const tap=startTap;startTap=false;return tap},
  /** Where the mouse is while it is the aiming device, in client pixels; null otherwise. */
  get pointer(){return pointing?{x:mx,y:my}:null},
  /** The page turns the pointer into a heading on the ground (it owns the camera) and gives it here. */
  aimAt(yaw:number|null){heading=yaw}}
}
