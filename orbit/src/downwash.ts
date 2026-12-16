import * as T from 'three/webgpu'
import {Forge} from './forge'

// Bake a soft plume from the same wind field as the cloud passage. The deck
// is lit by two independent jets. Dust expands from their impact points.
function dustMask(noise:T.Texture){
 const size=192,canvas=document.createElement('canvas')
 canvas.width=canvas.height=size
 const ctx=canvas.getContext('2d')!
 ctx.drawImage(noise.image as HTMLImageElement,0,0,size,size)
 const pixels=ctx.getImageData(0,0,size,size),p=pixels.data
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const at=4*(x+y*size)
  const d=Math.hypot(x/size-.5,y/size-.5)
  p[at+3]=Math.max(0,1-d*2)**1.4*p[at]*1.9
  p[at]=230;p[at+1]=202;p[at+2]=178
 }
 ctx.putImageData(pixels,0,0)
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace
 return tex
}
// Running gear belongs to the hull. It remains extended on the ground even
// when a pilot disables cinematics or optional cloud textures cannot load.
export function undercarriage(ship:T.Group,frame:number){
 const span=[1.14,1.95,2.48][frame-1]
 const gear=new Forge(true)
 for(const side of [-1,1]){
  const x=side*span
  gear.link(0x26272c,[x,-.05,1.61],[x*.9,-1.27,1.94],.13,.8)
  gear.link(0x657585,[x*.87,-1.18,1.97],[x*.56,-.16,1.06],.064)
  gear.link(0xffae58,[x*.9,-1.19,1.92],[x*.9,-1.3,1.95],.12)
  gear.link(0xbabeca,[x*.9,-1.27,1.94],[x*.87,-1.49,2.01],.09)
  gear.link(0x3a4147,[x*.87,-1.48,1.7],[x*.87,-1.48,2.35],.123,1,1.9)
 }
 gear.link(0x777b84,[0,-.12,-.94],[0,-1.49,-1.45],.12)
 gear.link(0x292b34,[0,-1.48,-1.81],[0,-1.48,-1.18],.113,1,1.7)
 const strut=gear.build(ship,new T.MeshStandardMaterial({vertexColors:true,metalness:.46,roughness:.36}))
 strut.name='Landing gear'
 return strut
}
export function downwash(sky:T.Group,detail:T.Group,camera:T.Camera,frame:number,noise:T.Texture,halo:T.Texture){
 const deck=new T.Group()
 deck.visible=false;sky.parent!.add(deck)
 const span=[1.14,1.95,2.48][frame-1]
 const jets:T.Sprite[]=[],spots:T.Mesh[]=[]
 const additive={map:halo,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false,toneMapped:false}
 const beam=new T.SpriteMaterial({...additive,color:0x56d8ff})
 const pool=new T.MeshBasicMaterial({...additive,color:0x3abbff})
 const plate=new T.PlaneGeometry()
 for(const side of [-1,1]){
  const x=side*span
  const jet=new T.Sprite(beam)
  jet.position.set(x,-.69,1.47);detail.add(jet);jets.push(jet)
  const spot=new T.Mesh(plate,pool)
  spot.rotation.x=-Math.PI/2;deck.add(spot);spots.push(spot)
 }
 const smoke=new T.MeshBasicMaterial({map:dustMask(noise),transparent:true,depthWrite:false})
 const grit=new T.InstancedMesh(plate,smoke,26)
 grit.frustumCulled=false;deck.add(grit)
 const q=new T.Quaternion(),m=new T.Matrix4(),p=new T.Vector3(),size=new T.Vector3()
 const ship=detail.parent!
 return (k:number)=>{
  deck.visible=k>.56&&k<.992
  jets.forEach(j=>j.visible=deck.visible)
  if(!deck.visible)return
  const strength=T.MathUtils.smoothstep(k,.56,.73)*(1-T.MathUtils.smoothstep(k,.83,.922))
  const h=ship.position.y
  beam.opacity=strength*.93
  pool.opacity=strength*.97
  jets.forEach((j,i)=>{
   j.scale.set(1.87,Math.min(7,h*2.48),1)
   j.position.y=-h*.62
   spots[i].position.set(ship.position.x+(i?1:-1)*span*.72,.112,ship.position.z+1.13)
   spots[i].scale.setScalar(4.7+strength)
  })
  camera.getWorldQuaternion(q)
  smoke.opacity=.59*T.MathUtils.smoothstep(k,.645,.815)*(1-T.MathUtils.smoothstep(k,.89,.992))
  for(let i=0;i<grit.count;i++){
   const angle=i*2.39996+k*1.8
   const f=(i*.618+k*5.9)%1
   const radius=1.14+f*(4.8+1.18*Math.sin(i*17.3))
   p.set(ship.position.x+Math.sin(angle)*radius,.09+.42*Math.sin(f*Math.PI),ship.position.z+1.1+Math.cos(angle)*radius)
   const r=Math.sin(f*Math.PI)
   size.set(4.16*r,(1.52+.48*Math.sin(i*5))*r,1)
   grit.setMatrixAt(i,m.compose(p,q,size))
  }
  grit.instanceMatrix.needsUpdate=true
 }
}
