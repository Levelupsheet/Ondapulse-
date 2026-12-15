import type {Frame} from './outpost'
export function inputs(){
 const joy=document.querySelector<HTMLElement>('#stick')!,knob=joy.querySelector('i')!
 const actions=[...document.querySelectorAll<HTMLButtonElement>('[data-button]')]
 const held=new Map<number,number>(),keys=new Set<string>(),pad=document.querySelector('canvas')!
 let dx=0,dz=0,stick:number|null=null,taps=0,mouse=false
 const reset=()=>{held.clear();stick=null;keys.clear();dx=dz=taps=0;mouse=false;knob.style.transform='';actions.forEach(b=>b.classList.remove('held'))}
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
  b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);held.set(e.pointerId,bit);taps|=bit;b.classList.add('held')}
  b.onpointerup=b.onlostpointercapture=b.onpointercancel=e=>{held.delete(e.pointerId);if(![...held.values()].includes(bit))b.classList.remove('held')}
 }
 pad.onpointerdown=e=>{if(e.pointerType==='mouse'){mouse=true;pad.setPointerCapture(e.pointerId)}}
 pad.onpointerup=pad.onlostpointercapture=pad.onpointercancel=()=>{mouse=false}
 const keyMap:Record<string,number>={Space:1,ShiftLeft:2,ShiftRight:2,KeyQ:4,KeyE:8}
 window.addEventListener('keydown',e=>{if(document.querySelector('dialog[open]'))return;keys.add(e.code);if(!e.repeat)taps|=keyMap[e.code]||0})
 window.addEventListener('keyup',e=>keys.delete(e.code))
 window.addEventListener('blur',reset)
 function read(consume=true){
  let gamepad:Gamepad|null|undefined
  // Some embedders disable Gamepad access. Keep touch and keys active.
  try{gamepad=Array.from(navigator.getGamepads?.()||[]).find(p=>p&&p.connected!==false)}catch{}
  const axis=(n:number)=>{const x=gamepad?.axes[n]||0;return Math.abs(x)>.17?x:0}
  let buttons=taps|(mouse||document.querySelector<HTMLInputElement>('#auto')!.checked?1:0)
  if(consume)taps=0
  for(const value of held.values())buttons|=value
  for(const key of keys)buttons|=keyMap[key]||0
  ;[0,1,2,3].forEach(i=>{if(gamepad?.buttons[i]?.pressed)buttons|=1<<i})
  const k=(a:string,b:string)=>+(keys.has(a)||keys.has(b)),bound=(x:number)=>Math.min(1,Math.max(-1,x))
  return {x:bound(dx+k('KeyD','ArrowRight')-k('KeyA','ArrowLeft')+axis(0)),z:bound(dz+k('KeyS','ArrowDown')-k('KeyW','ArrowUp')+axis(1)),buttons}
 }
 function update(s:Frame){
  for(const b of actions){
   const i=Math.log2(Number(b.dataset.button)),cool=s.player.ready[i]-s.tick
   const label=cool>0&&i!==0?(Math.ceil(cool/3)/10).toFixed(1):b.getAttribute('aria-label')!
   const text=b.lastElementChild!
   if(label!==text.textContent)text.textContent=label
   const turns=Math.round(100*Math.max(cool,0)/[9,51,102,180][i])+'%'
   if(b.style.getPropertyValue('--wait')!==turns)b.style.setProperty('--wait',turns)
   b.classList.toggle('cool',cool>0)
  }
 }
 return {read,update,reset}
}
