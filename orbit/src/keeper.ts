import * as T from 'three/webgpu'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import full from './keeper-relay.glb?url'
import small from './keeper-relay-lite.glb?url'
import {disposeTree} from './renderer'
import {keeperPose} from './keeper-pose.js'

// A single private worker per load. The site's CSP forbids runtime WASM
// compilation. Keep the pinned JS meshopt decoder off the interaction thread.
async function unpack(url:string){
 const worker=new Worker(new URL('./keeper.worker.ts',import.meta.url),{type:'module'})
 try{
  return await new Promise<ArrayBuffer>((resolve,reject)=>{
   worker.onmessage=({data})=>data instanceof ArrayBuffer?resolve(data):reject(Error(data.error))
   worker.onerror=e=>reject(Error(e.message))
   worker.postMessage(url)
  })
 }finally{worker.terminate()}
}

export async function loadKeeper(low:boolean) {
 const bytes=await unpack(low?small:full)
 const manager=new T.LoadingManager()
 // Embedded PNGs are permitted as images. Avoid ImageBitmapLoader fetches
 // under the guest page's same-origin connect policy.
 manager.addHandler(/^data:image\/png/,new T.TextureLoader(manager))
 const {scene}=await new GLTFLoader(manager).parseAsync(bytes,'')
 try{return articulate(scene,low)}
 catch(error){disposeTree(scene);throw error}
}

function articulate(root:T.Group,low:boolean){
 function bone(name:string){
  const b=root.getObjectByName(name)
  if(!(b instanceof T.Bone))throw Error('Missing relay joint '+name)
  return b
 }
 const keel=bone('Keel'),iris=bone('Iris')
 const fans=[-1,1].map(side=>({side,fan:bone('Fan'+side),fang:bone('Fang'+side)}))
 const legs=fans.flatMap(({side})=>[0,1,2].map(j=>({
  side,row:j-1,offset:((j+(side>0?1:0))%2)*Math.PI,
  strut:bone('Strut'+side+'_'+j),shin:bone('Shin'+side+'_'+j)
 })))
 const meshes:T.SkinnedMesh<T.BufferGeometry,T.MeshStandardMaterial>[]=[]
 root.traverse(o=>{if(o instanceof T.SkinnedMesh)meshes.push(o)})
 const emitter=meshes.find(m=>m.material.name==='Filament')?.material
 if(!emitter)throw Error('Missing relay emitter')
 const lamp=emitter
 const rest=keel.position.y
 let previous=0,x=0,z=0,stride=0,walk=0,charge=0,open=0,priorTick=-1
 function animate(time:number,tick:number,position:{x:number,z:number},phase:number,
                  remaining:number,impactAge:number,hit:number,fall:number,motion:boolean){
  const dt=Math.min(.08,Math.max(0,time-previous))
  const reset=priorTick<0||tick<priorTick
  const distance=reset?0:Math.min(.4,Math.hypot(position.x-x,position.z-z))
  x=position.x;z=position.z;previous=time;priorTick=tick
  const pose=keeperPose(remaining,impactAge,phase,fall,motion)
  const blend=reset||!motion?1:1-Math.exp(-dt*16)
  const driving=motion&&!remaining&&!fall&&distance>0
  if(driving)stride=(stride+distance*3.7)%(Math.PI*2)
  // Server snapshots can span multiple render frames. Let each step settle
  // gradually, and never run an idle walk cycle while the feet are planted.
  walk=reset||!motion?0:driving?1:walk*Math.exp(-dt*7)
  charge+=(pose.charge-charge)*blend
  open+=(pose.open-open)*blend
  const breathe=motion?Math.sin(time*2.8)*.034*(1-charge):0
  keel.position.y=rest+breathe-.21*charge+.14*pose.release-.36*fall
  keel.rotation.x=.13*charge-.21*pose.release-.24*hit+.47*fall
  iris.rotation.z=open*.45-charge*.72
  lamp.emissive.setHex(phase===2?0xff3511:0xff8b25)
  lamp.emissiveIntensity=pose.brightness
  for(const {side,fan,fang} of fans){
   fan.rotation.z=side*(-open*.24+charge*.23+.72*fall)
   fan.rotation.x=-.18*open-.54*pose.release
   fang.rotation.y=side*(open*.18+charge*.36-.23*pose.release)
   fang.rotation.x=.12*charge+.26*pose.release+.26*fall
  }
  for(const {side,row,offset,strut,shin} of legs){
   const lift=walk*Math.max(0,Math.sin(stride+offset))
   const sweep=walk*Math.cos(stride+offset)
   const front=row===1?1:0
   strut.rotation.z=side*(.17*lift-.067*charge+front*(.32*charge-.15*pose.release)-.32*fall)
   strut.rotation.y=side*(-.19*sweep-row*.11*charge)
   shin.rotation.z=side*(.14*lift+.08*charge+.42*fall)
   shin.rotation.x=front*(.4*charge-.33*pose.release)
  }
 }
 return {root,animate,detail:low?'light':'full',
  dispose(){new Set(meshes.map(m=>m.skeleton)).forEach(s=>s.dispose())}}
}
