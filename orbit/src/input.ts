import type {Frame} from './outpost'
import {KEYS,MOUSE,keyButtons,padButtons,packInput,aimFrom,quantiseAim} from './ground-kit.js'
// Controls (docs/abyss/GROUND_RULES_V2.md): five buttons and an optional aim.
//  Touch     the stick moves; five action buttons; a swipe on the ground turns the view.
//  Keyboard  WASD or arrows move; Space or Shift dodge; Q and E the skills; R or F the ultimate;
//            Enter or K strike; J and L turn the view; C faces it north.
//  Mouse     aims; the left button strikes, the right dodges; a middle-button drag turns the view.
//  Gamepad   left stick moves, right stick aims; A strike (and the right trigger), B dodge, X and Y
//            the skills, either bumper the ultimate; the d-pad turns the view.
// `aim` is sent only while a mouse or a right stick is aiming; without it the rules face the nearest
// hostile, which is what touch and a keyboard alone get.
export function inputs(){
 const joy=document.querySelector<HTMLElement>('#stick')!,knob=joy.querySelector('i')!
 const actions=[...document.querySelectorAll<HTMLButtonElement>('[data-button]')]
 const held=new Map<number,number>(),keys=new Set<string>(),pad=document.querySelector('canvas')!
 let dx=0,dz=0,stick:number|null=null,taps=0,mouse=0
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
   let pad:Gamepad|null|undefined
   try{pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean)}catch{}
   const press=(i:number)=>Number(!!pad?.buttons?.[i]?.pressed)
   rotate((press(15)-press(14)+Number(keys.has('KeyL'))-Number(keys.has('KeyJ')))*dt*2.75,(press(13)-press(12))*dt*2.5)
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
 const reset=()=>{startTap=false;startWas=true;drag=null;held.clear();stick=null;keys.clear();dx=dz=taps=0;mouse=0;heading=null;knob.style.transform='';actions.forEach(b=>b.classList.remove('is-held'))}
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
 pad.onpointerdown=e=>{
  const bit=e.pointerType==='mouse'?(MOUSE as Record<number,number>)[e.button]||0:0
  if(bit){mouse|=bit;taps|=bit;if(e.button===2)e.preventDefault()}
  else if(enabled&&!locked&&drag===null&&(e.pointerType!=='mouse'||e.button===1)){drag=e.pointerId;px=e.clientX;py=e.clientY;e.preventDefault()}
  else return
  pad.setPointerCapture(e.pointerId)
 }
 pad.onpointermove=e=>{
  if(drag!==e.pointerId||locked)return
  rotate((e.clientX-px)*.006,(e.clientY-py)*.012);px=e.clientX;py=e.clientY
 }
 pad.oncontextmenu=e=>e.preventDefault()
 pad.onpointerup=pad.onlostpointercapture=pad.onpointercancel=e=>{
  if(e.pointerType==='mouse'){
   // pointerup names the button that changed; a lost capture releases them all.
   const bit=e.type==='pointerup'?(MOUSE as Record<number,number>)[e.button]||0:3
   mouse&=~bit
  }
  if(drag===e.pointerId)drag=null
 }
 // A mouse that moves is aiming, wherever on the page it is; a touch hands aiming back to the rules.
 window.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){pointing=true;mx=e.clientX;my=e.clientY}})
 window.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'){pointing=true;mx=e.clientX;my=e.clientY}else{pointing=false;heading=null}},true)
 const keyMap=KEYS as Record<string,number>
 window.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open],.ak-sheet.is-open'))return
  if(e.code==='KeyC')center()
  // Space would also press whichever button has the focus.
  if(e.code==='Space')e.preventDefault()
  keys.add(e.code);if(!e.repeat)taps|=keyMap[e.code]||0
 })
 window.addEventListener('keyup',e=>keys.delete(e.code))
 window.addEventListener('blur',reset)
 function read(consume=true){
  let gamepad:Gamepad|null|undefined
  // Some embedders disable Gamepad access. Keep touch and keys active.
  try{gamepad=Array.from(navigator.getGamepads?.()||[]).find(p=>p&&p.connected!==false)}catch{}
  const axis=(n:number)=>{const x=gamepad?.axes[n]||0;return Math.abs(x)>.17?x:0}
  // Start is not a move: the page takes it as pause. Read here, from the one look at the pad.
  const startDown=!!gamepad?.buttons?.[9]?.pressed
  if(startDown&&!startWas)startTap=true
  startWas=startDown
  let buttons=taps|mouse|(document.querySelector<HTMLInputElement>('#auto')!.checked?1:0)
  if(consume)taps=0
  for(const value of held.values())buttons|=value
  buttons|=keyButtons(keys)|padButtons(gamepad?.buttons)
  const k=(a:string,b:string)=>+(keys.has(a)||keys.has(b)),bound=(x:number)=>Math.min(1,Math.max(-1,x))
  const x=bound(dx+k('KeyD','ArrowRight')-k('KeyA','ArrowLeft')+axis(0)),z=bound(dz+k('KeyS','ArrowDown')-k('KeyW','ArrowUp')+axis(1))
  const c=Math.cos(angles.angle),s=Math.sin(angles.angle),mag=Math.max(1,Math.hypot(x,z))
  // A right stick aims in the view's own frame, like the left one moves; it wins over the mouse.
  const ax=gamepad?.axes[2]||0,az=gamepad?.axes[3]||0
  let aim=aimFrom(ax*c+az*s,az*c-ax*s)
  if(aim!==null)pointing=false
  else if(pointing&&heading!==null)aim=quantiseAim(heading)
  return packInput((x*c+z*s)/mag,(z*c-x*s)/mag,buttons,aim)
 }
 return {read,reset,camera,setFollow,get look(){return enabled?{...angles}:null},
  /** True once for each press of Start on a controller. */
  get start(){const tap=startTap;startTap=false;return tap},
  /** Where the mouse is while it is the aiming device, in client pixels; null otherwise. */
  get pointer(){return pointing?{x:mx,y:my}:null},
  /** The page turns the pointer into a heading on the ground (it owns the camera) and gives it here. */
  aimAt(yaw:number|null){heading=yaw}}
}
