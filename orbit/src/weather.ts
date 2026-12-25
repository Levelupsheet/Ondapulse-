import * as T from 'three/webgpu'
import {CPU_CANVAS} from './slices'

// One moving point field and one instanced bank of drifting ground haze.
// Seeded in scene space, so steering the camera never moves the weather.
export function weather(parent:T.Group,world:string,compact:boolean){
 const snow=world==='rime-3',ash=world==='cinder-7'
 let seed=117
 const random=()=>((seed=Math.imul(seed,48271)>>>0)/4294967296)
 const count=compact?460:950
 const xyz=new T.BufferAttribute(new Float32Array(count*3),3)
 const initial=Array.from({length:count},()=>[random()*48-24,random()*16,random()*48-24,random()])
 const particles=new T.BufferGeometry()
 particles.setAttribute('position',xyz.setUsage(T.DynamicDrawUsage))
 const dust=new T.Points(particles,new T.PointsMaterial({color:snow?0xe1f8ff:ash?0xff9546:0x86e3ff,
  sizeAttenuation:true,size:snow?.052:.035,transparent:true,opacity:snow?.84:.64,depthWrite:false,blending:T.AdditiveBlending}))
 dust.frustumCulled=false;parent.add(dust)
 const sheet=document.createElement('canvas');sheet.width=256;sheet.height=96
 const ctx=sheet.getContext('2d',CPU_CANVAS)!
 for(let i=0;i<80;i++){
  const x=38+random()*180,y=41+random()*14,r=9+random()*29
  const g=ctx.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'#ffffff38');g.addColorStop(1,'#ffffff00')
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)
 }
 const fog=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
  map:new T.CanvasTexture(sheet),transparent:true,depthWrite:false,opacity:snow?.156:.14,
  color:snow?0x99d4ff:ash?0xff8760:0x9c97f3,side:T.DoubleSide}),16)
 fog.frustumCulled=false;parent.add(fog)
 const pose=new T.Object3D()
 return (time:number,visible:boolean,motion:boolean)=>{
  dust.visible=visible&&motion;fog.visible=visible
  if(!visible)return
  const t=motion?time:0
  if(motion){
   for(let i=0;i<count;i++){
    const [x,y,z,k]=initial[i]
    const h=(y+t*(1.1+k))%16
    xyz.setXYZ(i,x+1.5*Math.sin(t*k+z),snow?16-h:h,z+Math.cos(t*.42+x))
   }
   xyz.needsUpdate=true
  }
  for(let i=0;i<16;i++){
   const a=i*2.3999
   pose.position.set(18*Math.cos(a)+Math.sin(t*.28+a)*2,1.3+i%3*.48,19*Math.sin(a))
   pose.rotation.y=Math.PI/2-a
   pose.scale.set(14+i%4*2,4+i%3,1);pose.updateMatrix()
   fog.setMatrixAt(i,pose.matrix)
  }
  fog.instanceMatrix.needsUpdate=true
 }
}
