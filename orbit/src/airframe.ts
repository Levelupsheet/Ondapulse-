import * as T from 'three/webgpu'
import {CPU_CANVAS} from './slices'
import {positionView,normalView,vec3,mix,float} from 'three/tsl'

// The livery UVs in finish.ts are in hull coordinates. Draw flight markings
// once at load, independent of the meshes used by the racing renderer.
function stencil(atlas:T.CanvasTexture,frame:number){
 const c=(atlas.image as HTMLCanvasElement).getContext('2d')!
 c.save();c.setTransform(c.canvas.width/1024,0,0,c.canvas.height/1024,0,0)
 let seed=2186
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 c.fillStyle='#06091866';c.fillRect(0,0,1024,1024)
 const axis=[128,219,279][frame-1]
 for(const side of [-1,1]){
  c.save();c.translate(512,0);c.scale(side,1)
  for(let i=0;i<128;i++){
   const x=55*(i%8)+5,y=Math.floor(i/8)*56+92
   c.fillStyle=i%3?'#0717271c':'#dceafa13'
   c.beginPath();c.moveTo(x,y);c.lineTo(x+53,y+11);c.lineTo(x+53,y+64);c.lineTo(x,y+53);c.closePath();c.fill()
   c.lineWidth=1.45;c.strokeStyle='#03121e84';c.stroke()
   c.fillStyle='#bdcfdad0'
   for(let j=0;j<3;j++)c.fillRect(x+3,y+4+j*22,2,2)
   if(rand()>.68){
    c.fillStyle='#0b1829';c.fillRect(x+9,y+17,35,19)
    for(let j=0;j<5;j++){c.fillStyle='#939ba8';c.fillRect(x+11,y+17+j*4,32,1)}
   }
  }
  for(const x of [axis-56,axis+43]){
   c.fillStyle='#ced8db';c.fillRect(x,195,11,654)
   c.fillStyle='#ef8a39';c.fillRect(x-4,195,3,654)
   c.fillStyle='#081827';c.fillRect(x+12,195,4,654)
   for(let j=0;j<28;j++){
    c.fillStyle='#0a1b2fbb';c.fillRect(x,210+23*j,11,1.6)
   }
  }
  c.save();c.translate(294,770);c.rotate(.44)
  c.fillStyle='#101925';c.fillRect(-121,-32,250,70)
  c.fillStyle='#d6dde1';c.fillRect(-121,-31,250,54)
  c.fillStyle='#df792a';c.fillRect(-121,28,250,6)
  for(let i=0;i<8;i++){c.fillStyle='#151f2c';c.fillRect(53+i*8,-31,4,54)}
  c.fillStyle='#182137';c.font='900 italic 51px sans-serif';c.textAlign='center'
  c.scale(side,1);c.fillText('0'+frame,0,16);c.restore()
  c.fillStyle='#fbbc5f'
  for(let j=0;j<7;j++)c.fillRect(21,775+j*7,20,3)
  c.restore()
 }
 for(let j=0;j<38000;j++){
  c.fillStyle=j%2?'#03040949':'#c5dde447'
  c.fillRect(rand()*1024,rand()*1024,rand()*2,rand()*6)
 }
 c.restore();atlas.needsUpdate=true
}

export function polish(model:T.Group,frame:number){
 const painted=new Set<T.Texture>()
 model.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  const base=o.material as T.MeshStandardMaterial
  const glass=base.name==='Canopy',paint=base.name==='Livery'
  if(!paint&&!glass)return
  if(paint&&base.map&&!painted.has(base.map)){
   painted.add(base.map)
   stencil(base.map as T.CanvasTexture,frame)
  }
  const m=new T.MeshStandardNodeMaterial({
   name:base.name,map:base.map,bumpMap:base.bumpMap,bumpScale:.018,
   color:glass?0x061122:0xffffff,metalness:glass?.8:.57,roughness:glass?.17:.29
  })
  // Analytic sky and sun reflections avoid a six-face dynamic cubemap pass.
  const view=positionView.normalize()
  const r=view.reflect(normalView)
  const rim=float(1).sub(normalView.dot(view.negate()).clamp()).pow(3)
  const band=r.y.add(.1).sub(r.x.mul(.24)).abs().mul(-6).exp()
  const sun=r.dot(vec3(-.46,.48,-.75).normalize()).max(0).pow(35)
  const sky=mix(vec3(.003,.016,.042),vec3(.21,.41,.67),r.y.mul(.74).add(.25).clamp())
  m.emissiveNode=sky.add(band.mul(vec3(.48,.65,.82))).add(sun.mul(vec3(2.6,1.2,.54)))
   .mul(rim.mul(.32).add(glass?.42:.067))
  o.material=m
  base.dispose()
 })
}

export function padMarkings(){
 const c=document.createElement('canvas');c.width=c.height=768
 const p=c.getContext('2d',CPU_CANVAS)!
 p.translate(384,384)
 p.fillStyle='#191c21';p.fillRect(-384,-384,768,768)
 function arc(radius:number,width:number,color:string,end=Math.PI*2){
  p.lineWidth=width;p.strokeStyle=color;p.beginPath();p.arc(0,0,radius,0,end);p.stroke()
 }
 for(let i=0;i<24;i++){
  p.rotate(Math.PI/12)
  arc(249,137,i%3?'#3e4348':'#343a3f',.254)
  arc(288,48,i%6?'#272c31':'#985e3e',.248)
  arc(324,10,'#92979d',.247)
  arc(200,10,'#d99a59',.226)
  arc(179,8,'#737477',.247)
  for(let j=0;j<6;j++){
   p.fillStyle='#141a1f';p.fillRect(271,7+10*j,37,6)
   p.fillStyle='#74787d';p.fillRect(271,7+10*j,37,2)
  }
 }
 arc(152,27,'#505559');arc(137,2,'#868689')
 p.fillStyle='#b5b4aa';p.textAlign='center';p.font='900 130px sans-serif';p.fillText('IX',0,42)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2
 const pad=new T.Mesh(new T.CircleGeometry(3.47,96),new T.MeshBasicMaterial({map,color:0xcdd5e1}))
 pad.rotation.x=-Math.PI/2;pad.position.set(0,.053,17)
 return pad
}
