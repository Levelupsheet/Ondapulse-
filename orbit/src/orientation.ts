// Rotation is always optional. Native requests are restricted to a direct
// gesture in an installed/fullscreen phone. Never rotate the touch surface in CSS.
export function rotationGuide(enabled:boolean){
 const phone=matchMedia('(pointer: coarse) and (max-width: 600px), (pointer: coarse) and (max-height: 520px)')
 const landscape=matchMedia('(orientation: landscape)')
 const device=screen.orientation as (ScreenOrientation&{lock?:(target:string)=>Promise<void>})|undefined
 const guide=document.getElementById('turn')!,button=document.getElementById('turn-lock') as HTMLButtonElement
 let active=false,owned=false,rejected=false,generation=0
 function unlock(){
  if(!owned)return
  owned=false
  try{device?.unlock()}catch{/* The OS may have already released the lock. */}
 }
 function sync(){
  const installed=matchMedia('(display-mode: standalone)').matches||!!document.fullscreenElement
  const offer=active&&installed&&typeof device?.lock==='function'&&!rejected
  guide.hidden=!enabled||!phone.matches||landscape.matches===active||offer
  button.hidden=!enabled||!phone.matches||landscape.matches||!offer
  guide.textContent=active?'Turn sideways for a wider view':'Turn upright for flight'
 }
 button.onclick=async()=>{
  if(button.hidden||button.disabled||!active||!device?.lock)return
  const version=generation
  button.disabled=true
  try{
   await device.lock('landscape')
   owned=true
   if(version!==generation||!active)unlock()
  }catch{rejected=true}
  finally{button.disabled=false;sync()}
 }
 function phase(ground:boolean){
  generation++;active=ground
  if(!ground)unlock()
  sync()
 }
 if(enabled){
  phone.addEventListener?.('change',sync);landscape.addEventListener?.('change',sync)
  window.addEventListener('pagehide',()=>phase(false),{once:true})
 }
 return phase
}
