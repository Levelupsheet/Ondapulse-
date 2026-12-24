import * as T from 'three/webgpu'

// The Keeper's targeting filament: a thin line from its eye to each marked area for the last
// eight ticks of the lead, which becomes an energy discharge once the simulation confirms the
// impact. The marked areas themselves are the effect kit's telegraphs (ground-fx.ts).
// One mesh and one dynamic buffer, made with the Keeper; nothing is created when it attacks.
type Warning={at:number,areas:{x:number,z:number,r:number}[]}
export function keeperField(group:T.Group){
 const line=new T.BufferGeometry()
 const verts=new T.BufferAttribute(new Float32Array(6*6*3),3).setUsage(T.DynamicDrawUsage)
 line.setAttribute('position',verts)
 // The unlit ribbon is double-sided. Supply the surface basis required
 // by the shared TSL output path even on a direct WebGL pass.
 const normal=new Float32Array(verts.count*3)
 for(let j=1;j<normal.length;j+=3)normal[j]=1
 line.setAttribute('normal',new T.BufferAttribute(normal,3))
 const ray=new T.Mesh(line,new T.MeshBasicMaterial({color:0xffae55,transparent:true,depthWrite:false,
   side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false}))
 ray.material.forceSinglePass=true
 ray.frustumCulled=false
 ray.visible=false
 group.add(ray)
 const eye=new T.Vector3(),end=new T.Vector3(),side=new T.Vector3()
 return (tick:number,warn:Warning|null,body:T.Group,motion:boolean)=>{
  const left=warn?warn.at-tick:Infinity
  const age=-left
  const firing=age>=0&&age<9
  let count=0
  eye.set(0,1.8,1.57).applyQuaternion(body.quaternion).add(body.position)
  // Keep the line off in calm mode.
  if(warn&&motion&&(firing||(left>0&&left<=8)))for(let i=0;i<warn.areas.length&&count<verts.count;i++){
   const a=warn.areas[i]
   end.set(a.x-group.position.x,.23,a.z-group.position.z)
   side.copy(end).sub(eye).cross(T.Object3D.DEFAULT_UP)
   if(side.lengthSq()<.0001)side.set(1,0,0)
   side.setLength(firing?.091*(1-age/9):.012)
   verts.setXYZ(count++,eye.x-side.x,eye.y,eye.z-side.z)
   verts.setXYZ(count++,eye.x+side.x,eye.y,eye.z+side.z)
   verts.setXYZ(count++,end.x+side.x,end.y,end.z+side.z)
   verts.setXYZ(count++,end.x+side.x,end.y,end.z+side.z)
   verts.setXYZ(count++,end.x-side.x,end.y,end.z-side.z)
   verts.setXYZ(count++,eye.x-side.x,eye.y,eye.z-side.z)
  }
  ray.visible=count>0
  if(count){
   line.setDrawRange(0,count)
   verts.needsUpdate=true
   ray.material.opacity=firing?.92*(1-age/9):.43
  }
 }
}
