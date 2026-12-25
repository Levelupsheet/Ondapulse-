import {finishMaps} from './optics'
import * as T from 'three/webgpu'
import {normalView,positionView,vec3,float,mix} from 'three/tsl'
import type {Pause} from './slices'

// The companion flight package supplies this exact revision of sculptHull.
// It operates on RGBA data and is independent of either Three.js version.
type Shell={
 position:Float32Array,uv:Float32Array,index:Uint16Array|Uint32Array,filled:number,
 bounds:{u0:number,u1:number,v0:number,v1:number},engine:{x:number,y:number}
}
type Airframe={
 clearBackdrop:(c:CanvasRenderingContext2D,w:number,h:number)=>void,
 sculptHull:(rgba:Uint8ClampedArray,size:number,grid:number)=>Shell
}
export type Mounts={span:number,aft:number}
export async function selectedHull(n:number,paint:string,compact:boolean,pause?:Pause){
 const path=document.querySelector<HTMLMetaElement>('meta[name="abyss-airframe"]')?.content
 if(!path)return null
 if(!/^\/assets\/airframe-[0-9a-f]{16}\.js$/.test(path))throw Error('Invalid flight package')
 const jpeg=n===1&&paint==='green'
 const image=new Image()
 image.src='/Sprites/playerShip'+n+'_'+paint+(jpeg?'.jpg':'.png')
 const [library]=await Promise.all([import(/* @vite-ignore */path) as Promise<Airframe>,image.decode()])
 await pause?.('hull art',true)
 const atlas=document.createElement('canvas')
 const sample=Math.min(1,(compact?640:1024)/Math.max(image.naturalWidth,image.naturalHeight))
 atlas.width=Math.round(image.naturalWidth*sample);atlas.height=Math.round(image.naturalHeight*sample)
 // Both canvases feed CPU hull extraction. A GPU-backed atlas forces a
 // synchronous readback of all previously queued work before sculpting.
 const paintCtx=atlas.getContext('2d',{willReadFrequently:true})!
 paintCtx.drawImage(image,0,0,atlas.width,atlas.height)
 if(jpeg)library.clearBackdrop(paintCtx,atlas.width,atlas.height)
 const height=document.createElement('canvas')
 const size=compact?144:192
 height.width=height.height=size
 const ctx=height.getContext('2d',{willReadFrequently:true})!
 ctx.drawImage(atlas,0,0,size,size)
 await pause?.('hull atlas',true)
 const {position,uv,index,bounds:b,engine,filled}=library.sculptHull(
  ctx.getImageData(0,0,size,size).data,size,compact?76:116)
 await pause?.('hull sculpt',true)
 if(!filled)throw Error('Empty flight model')
 const aspect=atlas.width/atlas.height
 const length=Math.min(8.2/((b.u1-b.u0)*aspect),8.65/(b.v1-b.v0))
 const width=length*aspect
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(position,3))
 geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
 geometry.setIndex(new T.BufferAttribute(index,1))
 // Convert the flight plane to metres with an asymmetric keel and raised spine.
 geometry.scale(width,length,.97).rotateX(-Math.PI/2)
 geometry.computeVertexNormals()
 await pause?.('hull shell')
 const coating=new T.CanvasTexture(atlas)
 coating.colorSpace=T.SRGBColorSpace;coating.anisotropy=compact?2:4
 const metal=new T.MeshStandardNodeMaterial({name:'Flight plating',map:coating,
  alphaTest:.45,metalness:.34,roughness:.41,side:T.DoubleSide})
 if(!compact){
  Object.assign(metal,finishMaps(1))
  metal.normalScale.setScalar(.38);metal.roughness=.56
 }
 // Maintain a cool edge against the dark ground without recolouring the
 // source. Moving specular bands pick up the horizon as the camera banks.
 const view=positionView.normalize(),r=view.reflect(normalView)
 const rim=float(1).sub(normalView.dot(view.negate()).abs().clamp()).pow(3)
 const horizon=r.y.add(.08).sub(r.x.mul(.21)).abs().mul(-8).exp()
 const sky=mix(vec3(.004,.015,.034),vec3(.21,.41,.62),r.y.mul(.7).add(.24).clamp())
 metal.emissiveNode=sky.add(horizon.mul(vec3(.51,.72,.89))).mul(rim.mul(.38).add(.052))
 const group=new T.Group()
 const surface=new T.Mesh(geometry,metal)
 surface.name='Flight plating'
 group.add(surface)
 const aft=-engine.y*length*(b.v1-b.v0)
 const span=engine.x*width*(b.u1-b.u0)
 return {group,mounts:{span:T.MathUtils.clamp(span,.65,2.78),aft:T.MathUtils.clamp(aft,1.2,4.3)}}
}
