import {finishMaps} from './optics'
import {CPU_CANVAS} from './slices'
// UVs are reconstructed in hull space so all six exports can share a small
// finish atlas without downloading images. Painted metal and glass stay separate.
import * as T from 'three/webgpu'

export function finish(model:T.Group,frame:number,tint:number,low:boolean){
 const plate=document.createElement('canvas')
 const size=low?512:1024
 plate.width=plate.height=size
 // Painted once and read as a texture: painted in memory (slices.ts, CPU_CANVAS), on the planet
 // as in the race. On the GPU the browser painted it later, all at once, in its GPU process.
 const c=plate.getContext('2d',CPU_CANVAS)!
 c.scale(size/1024,size/1024)
 c.fillStyle='#'+tint.toString(16).padStart(6,'0');c.fillRect(0,0,1024,1024)
 function line(points:number[][],w:number,col:string){
  c.strokeStyle=col;c.lineWidth=w;c.beginPath()
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()
 }
 const engine=[128,222,282][frame-1]
 for(const side of [1,-1]){
  c.save();c.translate(512,0);c.scale(side,1)
  const x=engine
  // Lapped metal sheets, access fasteners and a recessed spine.
  for(let i=0;i<7;i++){
   const y=151+i*103
   const path=[[9,y],[78,y+24],[x-13,y+3],[x+42,y+74],[430,y+120]]
   line(path,4,'#090f2266');line(path.map(([a,b])=>[a,b+3]),1.5,'#d3ffff98')
   line([[x+14,y-17],[x+14,y+18]],3,'#1017278a')
   for(const [u,v] of path.slice(0,4)){
    c.fillStyle='#071729ab';c.fillRect(u,v+8,4,4)
    c.fillStyle='#ddf8ffb8';c.fillRect(u+1,v+9,2,2)
   }
  }
  line([[4,21],[8,447],[5,691],[4,907]],7,'#d7faff')
  line([[19,36],[29,287],[36,320],[40,387]],5,'#1b2542')
  line([[x-10,274],[x-31,436],[x-28,718],[x-43,801]],9,'#e6f3ff')
  line([[x-2,299],[x-17,441],[x-16,718]],3,'#96f4ff')
  line([[x+17,549],[x+105,649],[379,866]],17,'#0b1b36')
  line([[x+17,563],[x+105,663],[379,880]],4,'#c9e8ff')
  for(let i=0;i<8;i++)line([[x+12,491+i*10],[x+40,508+i*10]],5,'#08152bd6')
  for(let i=0;i<3;i++)line([[x-35,748+i*14],[x-14,748+i*14]],6,'#fcaf4a')
  c.restore()
 }
 c.fillStyle='#f9fcff';c.font='italic 900 34px system-ui';c.textAlign='center'
 c.fillText('0'+frame,512,322)
 c.font='800 12px system-ui';c.fillText('QS   /   86',512,344)
 let seed=71
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 for(let i=0;i<9500;i++){
  c.fillStyle=i%2?'rgba(0,6,23,.12)':'rgba(232,252,255,.12)'
  c.fillRect(1024*rand(),1024*rand(),.65,3+rand()*4)
 }
 const atlas=new T.CanvasTexture(plate)
 atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=low?1:4
 model.updateMatrixWorld(true)
 model.traverse(obj=>{
  if(!(obj instanceof T.Mesh))return
  const m=obj.material
  if(m.name==='Livery'){
   const geo=obj.geometry,position=geo.getAttribute('position'),uv=new Float32Array(position.count*2)
   const v=new T.Vector3()
   for(let i=0;i<position.count;i++){
    v.fromBufferAttribute(position,i).applyMatrix4(obj.matrixWorld)
    uv[i*2]=.5+v.x/9.1;uv[i*2+1]=1-(v.z+5)/9
   }
   geo.setAttribute('uv',new T.BufferAttribute(uv,2));m.map=atlas;m.color.setHex(0xffffff)
   m.roughness=.32;m.metalness=.46
   if(!low){Object.assign(m,finishMaps(2));m.normalScale.setScalar(.36);m.roughness=.46}
  }
  if(m.name==='Canopy'){m.emissive.setHex(0x032345);m.roughness=.16}
 })
}
