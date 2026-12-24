import {blackHole} from './singularity.js'

// Use unwrapped race distance. The last well overlaps the starting grid in
// world space. Only the final approach should reveal it or pull the player.
export function approach(distance,side,calm){
 if(distance<0||distance>1460)return null
 const phase=(1460-distance)/1130
 const blend=calm?1:Math.min(1,Math.max(0,(650-distance)/320))
 return {
  phase, x:side*(2.55*phase-1.58), y:.33+.105*Math.sin(phase*Math.PI),
  lock:blend*blend*(3-2*blend)
 }
}

export function raceLens(T){
 const lens=blackHole(T),root=lens.root
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)')
 const wells=[]
 root.visible=false
 return {root,
  add(zone,point){wells.push({zone,point,side:Math.sign(zone.x)||(wells.length%2?-1:1)})},
  update(camera,s,time,calm){
   calm=calm||motion.matches
   root.visible=false
   for(const {zone,point,side} of wells){
    const d=zone.s-s
    const path=approach(d,side,calm)
    if(!path)continue
    // Sweep the sky, then dock to the physical lane before gravity begins
    // at 330 m. Never screen-lock the hitbox, including on banked curves.
    const depth=126,halfY=depth*Math.tan(camera.fov*Math.PI/360)
    const halfX=halfY*camera.aspect
    const radius=.176*Math.min(halfX,halfY)
    root.position.set(path.x*halfX,path.y*halfY,-depth)
     .applyQuaternion(camera.quaternion).add(camera.position)
    if(path.lock===1)root.position.copy(point)
    else root.position.lerp(point,path.lock)
    root.scale.setScalar(radius+(zone.b-radius)*path.lock)
    root.quaternion.copy(camera.quaternion)
    root.visible=true
    // When the background sun aligns with the disc, protect the contrast of
    // the rim against the sky. Fade the gas as the camera passes the core.
    const exposure=calm?1:1-.29*Math.max(0,1-Math.abs(path.phase-.56)*3.6)
    lens.update(calm?.22:path.phase,side,time,calm,exposure*Math.min(1,.12+d/125))
    break
   }
  }
 }
}
