import {optics} from './optics'
import {finish} from './finish'
import * as T from 'three/webgpu'
import {color,normalView,pow,positionLocal,sin,vec3,float,uniform,uv,time} from 'three/tsl'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
const models=import.meta.glob('../assets/*.glb',{eager:true,import:'default',query:'?url'}) as Record<string,string>
const fleet=new Map<string,Promise<T.Group>>()
export async function hull(frame:number,tint:number,low=false){
 const path='../assets/hull-'+frame+'-'+Number(low)+'.glb'
 if(!models[path]) throw Error('Unknown ship')
 if(!fleet.has(path))fleet.set(path,new GLTFLoader().loadAsync(models[path]).then(r=>r.scene).catch(e=>{fleet.delete(path);throw e}))
 const g=(await fleet.get(path)!).clone()
 g.traverse(child=>{
  if(child instanceof T.Mesh){
   child.geometry=child.geometry.clone()
   child.material=child.material.clone()

  }
 })
 finish(g,frame,tint,low)
 return g
}
export function disposeTree(root:T.Object3D){
 const resources=new Set<{dispose():void}>()
 root.traverse((o:any)=>{
  if(o.isInstancedMesh)resources.add(o)
  if(o.geometry&&!o.isSprite)resources.add(o.geometry)
  for(const m of [o.material].flat())if(m){
   for(const v of Object.values(m))if(v instanceof T.Texture)resources.add(v)
   resources.add(m)
  }
 })
 resources.forEach(x=>x.dispose())
 root.removeFromParent()
}
export function atmosphere(tint:number,hole:boolean){
 const mat=new T.MeshBasicNodeMaterial()
 const rim=pow(float(1).sub(normalView.z.max(0)),3)
 const v=positionLocal.normalize().mul(12)
 const wave=sin(v.x.add(sin(v.z))).mul(sin(v.y.add(sin(v.x.mul(3))))).mul(.13)
 const day=normalView.dot(vec3(-.69,.67,.2)).max(0)
 mat.colorNode=hole?color(0x050217).add(rim.pow(4).mul(color(tint)).mul(2)):
  color(tint).mul(day.mul(wave.add(.8)).add(.032)).add(rim.mul(vec3(.23,.77,1.25)))
 return mat
}
export function disk(){
 const mat=new T.MeshBasicNodeMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 const r=uv().sub(.5).length(),heat=sin(r.mul(425).add(sin(time.mul(2).add(uv().x.mul(20))))).mul(.31).add(.66)
 mat.colorNode=vec3(1.4,.54,.18).mul(heat);mat.opacityNode=float(.5).sub(r).mul(4).clamp()
 return mat
}
export function ion(tint:number){
 const m=new T.MeshBasicNodeMaterial()
 m.colorNode=uniform(new T.Color(tint)).mul(sin(time.mul(3).add(positionLocal.y)).mul(.15).add(1.25))
 return m
}
// Run a tiny presentation/readback before acquiring a GPU context on the game
// canvas. A device that initializes but drops its first frame must not trap us.
async function checkGPU(){
 if(!navigator.gpu)return false
 const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'})
 if(!adapter||adapter.info?.isFallbackAdapter)return false
 const device=await adapter.requestDevice()
 const surface=document.createElement('canvas');surface.width=surface.height=4
 const context=surface.getContext('webgpu')
 try{
  if(!context)return false
  context.configure({device,format:navigator.gpu.getPreferredCanvasFormat(),alphaMode:'opaque'})
  const encoder=device.createCommandEncoder()
  const pass=encoder.beginRenderPass({colorAttachments:[{view:context.getCurrentTexture().createView(),
    loadOp:'clear',storeOp:'store',clearValue:{r:0,g:1,b:0,a:1}}]})
  pass.end();device.queue.submit([encoder.finish()])
  const scratch=document.createElement('canvas');scratch.width=scratch.height=4
  const ctx=scratch.getContext('2d',{willReadFrequently:true})!
  ctx.drawImage(surface,0,0)
  const [r,g,b]=ctx.getImageData(1,1,1,1).data
  return r<20&&g>230&&b<20
 }finally{context?.unconfigure();device.destroy()}
}
export async function makeRenderer(canvas:HTMLCanvasElement,loss:(message:string)=>void,multisample=true){
 const pref=new URLSearchParams(location.search).get('backend')
 // Explicit diagnostic selection still uses Three's WebGL fallback on init failure.
 // Keep Ultra on the tested WebGL2 path on hybrid graphics laptops.
 const ultra=new URLSearchParams(location.search).get('graphics')==='ultra'
 const forced=pref==='webgl'||(ultra&&pref!=='webgpu')||(pref!=='webgpu'&&!await Promise.race([
  checkGPU().catch(()=>false),new Promise<boolean>(done=>setTimeout(()=>done(false),2500))
 ]))
 // MSAA allocates four samples for every pixel for the life of the context.
 // Automatic planetary rendering uses its adaptive pixel budget instead.
 const r=new T.WebGPURenderer({canvas,forceWebGL:forced,antialias:multisample&&!matchMedia('(pointer:coarse)').matches,powerPreference:'high-performance'})
 let disposed=false
 r.onDeviceLost=()=>{if(!disposed)loss('Graphics connection lost')}
 await r.init()
 const backend=(r.backend as any).isWebGPUBackend?'WebGPU':'WebGL2'
 canvas.dataset.backend=backend
 r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.27
 const lost=(e:Event)=>{e.preventDefault();if(!disposed)loss('Graphics context lost')}
 canvas.addEventListener('webglcontextlost',lost)
 const lens=optics(r)
 return {renderer:r,backend,lens,dispose(){disposed=true;lens.reset();canvas.removeEventListener('webglcontextlost',lost);r.dispose()}}
}
export class Budget{
 tier=1
 preset='auto'
 private slow=0
 private fast=0
 update(ms:number){
  if(this.preset!=='auto'||!Number.isFinite(ms)||ms<=0)return false
  this.slow=ms>36?this.slow+Math.min(200,ms):Math.max(0,this.slow-2*ms)
  this.fast=ms<19?this.fast+1:Math.max(0,this.fast-3)
  const prev=this.tier
  if(this.slow>1400&&prev>0)this.tier--
  if(this.fast>360&&prev<2)this.tier++
  if(prev===this.tier)return false
  this.fast=this.slow=0;return true
 }
 pixelRatio(){
  const mobile=matchMedia('(pointer:coarse)').matches
  if(this.tier===3)return Math.min(Math.max(1,devicePixelRatio),mobile?3:2.5,Math.sqrt((mobile?1850000:2560000)/Math.max(1,innerWidth*innerHeight)))
  return Math.min(devicePixelRatio,(mobile?[1,1.52,1.95]:[.8,1.15,1.65])[this.tier])
 }
}
