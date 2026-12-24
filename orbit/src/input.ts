import type {Frame} from './outpost'
export function inputs(){
 const joy=document.querySelector<HTMLElement>('#stick')!,knob=joy.querySelector('i')!
 const actions=[...document.querySelectorAll<HTMLButtonElement>('[data-button]')]
 const held=new Map<number,number>(),keys=new Set<string>(),pad=document.querySelector('canvas')!
 let dx=0,dz=0,stick:number|null=null,taps=0,mouse=false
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
   let axes:readonly number[]=[]
   try{axes=Array.from(navigator.getGamepads?.()||[]).find(Boolean)?.axes||[]}catch{}
   const axis=(i:number)=>Math.abs(axes[i])>.19?axes[i]:0
   const dt=Math.min(ms,75)*.001
   rotate((axis(2)+Number(keys.has('KeyL'))-Number(keys.has('KeyJ')))*dt*2.75,axis(3)*dt*2.5)
   const boss=state.enemies.find(e=>e.type==='keeper')
   if(boss&&drag===null&&performance.now()>manualUntil){
    const delta=Math.atan2(state.player.x-boss.x,state.player.z-boss.z)-angles.angle
    angles.angle+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*3))
   }
  }
  return angles
 }
 const reset=()=>{drag=null;held.clear();stick=null;keys.clear();dx=dz=taps=0;mouse=false;knob.style.transform='';actions.forEach(b=>b.classList.remove('held'))}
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
 pad.onpointerdown=e=>{
  if(e.pointerType==='mouse'&&e.button===0)mouse=true
  else if(enabled&&!locked&&drag===null){drag=e.pointerId;px=e.clientX;py=e.clientY}
  else return
  pad.setPointerCapture(e.pointerId)
 }
 pad.onpointermove=e=>{
  if(drag!==e.pointerId||locked)return
  rotate((e.clientX-px)*.006,(e.clientY-py)*.012);px=e.clientX;py=e.clientY
 }
 pad.oncontextmenu=e=>e.preventDefault()
 pad.onpointerup=pad.onlostpointercapture=pad.onpointercancel=e=>{
  if(e.pointerType==='mouse')mouse=false
  if(drag===e.pointerId)drag=null
 }
 const keyMap:Record<string,number>={Space:1,ShiftLeft:2,ShiftRight:2,KeyQ:4,KeyE:8}
 window.addEventListener('keydown',e=>{if(document.querySelector('dialog[open]'))return;if(e.code==='KeyR')center();keys.add(e.code);if(!e.repeat)taps|=keyMap[e.code]||0})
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
  const x=bound(dx+k('KeyD','ArrowRight')-k('KeyA','ArrowLeft')+axis(0)),z=bound(dz+k('KeyS','ArrowDown')-k('KeyW','ArrowUp')+axis(1))
  const c=Math.cos(angles.angle),s=Math.sin(angles.angle),mag=Math.max(1,Math.hypot(x,z))
  return {x:(x*c+z*s)/mag,z:(z*c-x*s)/mag,buttons}
 }
 function update(s:Frame){
  for(const b of actions){
   const i=Math.log2(Number(b.dataset.button)),cool=s.player.ready[i]-s.tick
   const q=s.player,chain=i===0&&q.chain&&s.tick<=(q.chainAt||0)?q.chain:0,heat=i===0&&!chain&&q.heat&&s.tick<=(q.heatAt||0)?q.heat:0
   const label=cool>0&&i!==0?(Math.ceil(cool/3)/10).toFixed(1):chain?'Blade '+chain+'/3':heat?'Rail '+heat+'/5':b.getAttribute('aria-label')!
   const text=b.lastElementChild!
   if(label!==text.textContent)text.textContent=label
   const turns=Math.round(100*Math.min(1,Math.max(cool,0)/[9,51,102,180][i]))+'%'
   if(b.style.getPropertyValue('--wait')!==turns)b.style.setProperty('--wait',turns)
   b.classList.toggle('cool',cool>0)
  }
 }
 return {read,update,reset,camera,setFollow,get look(){return enabled?{...angles}:null}}
}
