import * as T from 'three/webgpu'
import {casting} from './foundry'
import engine from './foundry/turbine.bin?url&inline'
import tail from './foundry/tail.bin?url&inline'
import pier from './foundry/pier.bin?url&inline'

export function engines(root:T.Group,span:number,aft:number,paint:number,light:number){
 const geo=casting(engine,paint,light)
 const paintwork=new T.MeshStandardMaterial({vertexColors:true,metalness:.49,roughness:.33})
 const pair=new T.InstancedMesh(geo,paintwork,2)
 const scale=Math.min(1,span/1.25)
 for(const i of [0,1]){
  const matrix=new T.Matrix4().makeScale(scale,scale,1)
  pair.setMatrixAt(i,matrix.setPosition((2*i-1)*span,.08,aft))
 }
 const cowling=new T.Mesh(casting(tail,paint,light),paintwork)
 cowling.position.set(0,.046,aft-.25)
 cowling.scale.set(span,1,Math.min(1,aft*.78))
 root.add(pair,cowling)
}
type Pose={point:(x:number,y:number,z?:number)=>T.Vector3,q:T.Quaternion}
export function viaduct(world:T.Group,frame:(s:number)=>Pose,length:number,width:number,low:boolean){
 const geo=casting(pier,0x6179a8,0x7cefff)
 const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.44,metalness:.44,side:T.DoubleSide})
 // Recycle nearby supports only when the pilot crosses a span.
 const spacing=length/Math.round(length/(low?136:102))
 const count=low?6:9
 const batch=new T.InstancedMesh(geo,paint,count*2)
 batch.frustumCulled=false
 batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
 world.add(batch)
 const pose=new T.Matrix4(),size=new T.Vector3()
 let previous=NaN
 return (s:number)=>{
  const base=Math.floor(s/spacing)-1
  if(previous===base)return
  previous=base
  for(let i=0;i<count;i++){
   const index=base+i,f=frame(index*spacing)
   for(const j of [0,1]){
    const side=2*j-1
    // A half turn mirrors the opposite pier without negative instance scales.
    const q=f.q.clone()
    if(!j)q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI))
    pose.compose(f.point(side*(width+5),0),q,size.set(10,index%4===0?12:7,10))
    batch.setMatrixAt(i*2+j,pose)
   }
  }
  batch.instanceMatrix.needsUpdate=true
 }
}
