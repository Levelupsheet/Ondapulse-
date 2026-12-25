import {map} from './destination.js'
import type {Frame} from './outpost'
import * as T from 'three/webgpu'

export type View={angle:number,pitch:number}
/** A desktop-class window's framing (ground-desk.js); absent, the phone's. */
export type Framing={fov:number,distance:number,height:number,side:number,drop:number,fog:number}
// How far the desktop's boom climbs over the boundary ridges (m); the phone's is 6.
const DESK_LIFT=3.4
export function followPilot(){
 let elevation=0,pressure=0,rear=0
 return (aim:T.Vector3,pos:T.Vector3,g:Frame,view:View,aspect:number,dt:number,boss:number,motion:boolean,desk?:Framing|null)=>{
  const p=g.player,portrait=aspect<.9
  const z=Math.cos(view.angle),x=Math.sin(view.angle)
  // Pull above melee attackers as they surround the pilot.
  let crowd=0
  for(const e of g.enemies){
   const r=(e.x-p.x)**2+(e.z-p.z)**2
   crowd=Math.max(crowd,Math.min(1,(16-r)/12))
  }
  pressure+=((motion?crowd:.38)-pressure)*(motion?1-Math.exp(-dt*4):1)
  // On a desktop the boom also draws back and up while a hostile winds up an attack from behind
  // the pilot, so that its source is in the picture and not only its mark on the ground. (The
  // phone keeps its framing and its edge arrows.) Still under reduced motion.
  let behind=0
  if(desk&&motion)for(const e of g.enemies){
   if(!e.warn||e.hp<=0)continue
   behind=Math.max(behind,Math.min(1.6,((e.x-p.x)*x+(e.z-p.z)*z-2.5)/4))
  }
  rear+=(behind-rear)*(1-Math.exp(-dt*(behind>rear?10:2.5)))
  const distance=pressure*1.4+(desk?desk.distance+rear*5.5:portrait?7.35:5.85)+boss*2.32
  const side=desk?desk.side:portrait?.32:.65
  const cx=p.x+x*distance+z*side,cz=p.z+z*distance-x*side
  // Lift the boom over the boundary ridges. The projected player remains
  // in the lower third, even when backed up against the perimeter.
  const overlap=Math.max(Math.abs(cx)-16.2,Math.abs(cz)-19,0)
  let lift=Math.min(desk?DESK_LIFT:6,overlap*1.75)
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
  const height=(desk?desk.height+rear*5:portrait?5.5:4)+pressure*(desk?2.1:2.9)+elevation+boss*2.36+view.pitch
  pos.set(cx,height,cz)
  const pitch=Math.atan2(height-1.05,distance)-(desk?desk.drop:portrait?.204:.168)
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
