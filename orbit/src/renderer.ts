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
   if(child.material.name==='Livery')child.material.color.setHex(tint)
  }
 })
 return g
}
export function disposeTree(root:T.Object3D){
 const resources=new Set<{dispose():void}>()
 root.traverse((o:any)=>{
  if(o.isInstancedMesh)resources.add(o)
  if(o.geometry)resources.add(o.geometry)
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
export async function makeRenderer(canvas:HTMLCanvasElement,loss:(message:string)=>void){
 const forced=new URLSearchParams(location.search).get('backend')==='webgl'
 const r=new T.WebGPURenderer({canvas,forceWebGL:forced,antialias:!matchMedia('(pointer:coarse)').matches,powerPreference:'high-performance'})
 let disposed=false
 r.onDeviceLost=()=>{if(!disposed)loss('Graphics connection lost')}
 await r.init()
 const backend=(r.backend as any).isWebGPUBackend?'WebGPU':'WebGL2'
 canvas.dataset.backend=backend
 r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.27
 const lost=(e:Event)=>{e.preventDefault();if(!disposed)loss('Graphics context lost')}
 canvas.addEventListener('webglcontextlost',lost)
 return {renderer:r,backend,dispose(){disposed=true;canvas.removeEventListener('webglcontextlost',lost);r.dispose()}}
}
export class Budget{
 tier=matchMedia('(pointer:coarse)').matches?0:1
 preset='auto'
 private slow=0
 private fast=0
 update(ms:number){
  if(this.preset!=='auto'||ms>350)return false
  this.slow=ms>36?this.slow+1:Math.max(0,this.slow-1)
  this.fast=ms<19?this.fast+1:Math.max(0,this.fast-3)
  const prev=this.tier
  if(this.slow>30&&prev>0)this.tier--
  if(this.fast>360&&prev<2)this.tier++
  if(prev===this.tier)return false
  this.fast=this.slow=0;return true
 }
 pixelRatio(){return Math.min(devicePixelRatio,[.8,1.15,1.65][this.tier])}
}
