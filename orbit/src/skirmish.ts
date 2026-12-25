import * as T from 'three/webgpu'
import type {Frame} from './outpost'
import {isRoster,ROSTER_HEIGHT} from './roster'

// Status rings over regular hostiles: gold while one is open (takes extra damage), cyan while it
// is staggered. Pooled at construction; update() only moves and recolours.
// Telegraphs, releases, bolts and the pilot's strikes are drawn by the effect kit (ground-fx.ts).
const cyan=0x58f0ff,gold=0xffd25a
export function skirmish(scene:T.Group){
 const halo=new T.TorusGeometry(.42,.035,6,20).rotateX(Math.PI/2)
 const halos=Array.from({length:6},()=>{
  const m=new T.Mesh(halo,new T.MeshBasicMaterial({color:gold,transparent:true,opacity:.95,depthWrite:false,toneMapped:false,
   blending:T.AdditiveBlending,side:T.DoubleSide}))
  m.visible=false;m.frustumCulled=false;m.renderOrder=4
  scene.add(m);return m
 })
 function update(g:Frame,t:number,motion:boolean){
  let next=0
  for(const m of halos)m.visible=false
  for(const e of g.enemies){
   if(!((e.open??0)>g.tick||(e.stun??0)>g.tick))continue
   const h=halos[next++]
   if(!h||e.type==='keeper')continue
   const stunned=(e.stun??0)>g.tick
   h.visible=true;h.position.set(e.x,e.type==='elite'?3.1:isRoster(e.type)?ROSTER_HEIGHT[e.type]-.28:2.35,e.z)
   h.rotation.y=motion?t*4:0;h.scale.setScalar(e.type==='elite'?1.5:1.1)
   h.material.color.setHex(stunned?cyan:gold)
  }
 }
 // Link the pipelines during the hidden loading pass.
 function prepare(position:T.Vector3){
  for(const m of halos){m.visible=true;m.position.copy(position);m.scale.setScalar(.01)}
 }
 return {update,prepare,dispose(){halo.dispose();for(const m of halos)m.material.dispose()}}
}
