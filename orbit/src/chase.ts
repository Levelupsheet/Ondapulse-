import {map} from './destination.js'
import type {Frame} from './outpost'
import * as T from 'three/webgpu'

export type View={angle:number,pitch:number}
export function followPilot(){
 let elevation=0,pressure=0
 return (aim:T.Vector3,pos:T.Vector3,g:Frame,view:View,aspect:number,dt:number,boss:number,motion:boolean)=>{
  const p=g.player,portrait=aspect<.9
  const z=Math.cos(view.angle),x=Math.sin(view.angle)
  // Pull above melee attackers as they surround the pilot.
  let crowd=0
  for(const e of g.enemies){
   const r=(e.x-p.x)**2+(e.z-p.z)**2
   crowd=Math.max(crowd,Math.min(1,(16-r)/12))
  }
  pressure+=((motion?crowd:.38)-pressure)*(motion?1-Math.exp(-dt*4):1)
  const distance=pressure*1.4+(portrait?7.35:5.85)+boss*2.32
  const side=portrait?.32:.65
  const cx=p.x+x*distance+z*side,cz=p.z+z*distance-x*side
  // Lift the boom over the boundary ridges. The projected player remains
  // in the lower third, even when backed up against the perimeter.
  const overlap=Math.max(Math.abs(cx)-16.2,Math.abs(cz)-19,0)
  let lift=Math.min(6,overlap*1.75)
  // Lift the boom when the player backs up to a vent, before its cap can
  // cover the pilot. Keep the reticle and input axes in the same frame.
  for(const [ox,oz,r] of map.obstacles){
   const dx=ox-p.x,dz=oz-p.z
   const along=dx*x+dz*z,across=Math.abs(dx*z-dz*x)
   if(along<=0||along>distance+r)continue
   const weight=1-T.MathUtils.smoothstep(across,r*.6,r+.52)
   lift=Math.max(lift,weight*(1-T.MathUtils.smoothstep(along,r,r+3.4))*2.35)
  }
  elevation=motion?Math.max(lift,elevation*Math.exp(-dt*4)):lift
  const height=(portrait?5.5:4)+pressure*2.9+elevation+boss*2.36+view.pitch
  pos.set(cx,height,cz)
  const pitch=Math.atan2(height-1.05,distance)-(portrait?.204:.168)
  aim.set(cx-x*distance,height-Math.tan(pitch)*distance,cz-z*distance)
 }
}

// One signal per edge, even in a crowd. Read the camera matrix after render
// so the arrows account for actual viewport, pitch and shoulder offset.
export function flankSignals(){
 const point=new T.Vector3()
 const left=document.getElementById('port')!,right=document.getElementById('starboard')!
 return (g:Frame,camera:T.PerspectiveCamera,active:boolean)=>{
  let port=false,starboard=false
  if(active)for(const e of g.enemies){
   if((e.x-g.player.x)**2+(e.z-g.player.z)**2>144)continue
   point.set(e.x,1.2,e.z).applyMatrix4(camera.matrixWorldInverse)
   const behind=point.z>=0,side=point.x
   if(!behind){
    point.applyMatrix4(camera.projectionMatrix)
    if(Math.abs(point.x)<.98&&Math.abs(point.y)<.98)continue
   }
   if(side<0)port=true
   else starboard=true
  }
  if(left.hidden===port)left.hidden=!port
  if(right.hidden===starboard)right.hidden=!starboard
 }
}
