import {map} from './destination.js'
import * as T from 'three/webgpu'
import {Forge} from './forge'
import {CPU_CANVAS,type Pause} from './slices'

// Distant atmosphere and the broken orbital lift share the horizon. Paint
// the sky once per scene instead of running a cloud shader during combat.
function evening(){
 const sheet=document.createElement('canvas');sheet.width=2048;sheet.height=1024
 const ctx=sheet.getContext('2d',CPU_CANVAS)!
 let seed=31989
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const g=ctx.createLinearGradient(0,265,0,550)
 for(const [p,c] of [[0,'#030922'],[.38,'#142350'],[.62,'#445892'],[.76,'#bd7e89'],[.84,'#f2ab83'],[.89,'#ffdbac'],[1,'#533443']] as const)g.addColorStop(p,c)
 ctx.fillStyle=g;ctx.fillRect(0,0,2048,1024)
 for(let i=0;i<5200;i++){
  ctx.fillStyle='rgba(190,230,255,'+random()*.83+')'
  ctx.fillRect(random()*2048,random()*447,random()*1.75+.35,.9)
 }
 function halo(x:number,y:number,r:number,c:string){
  const light=ctx.createRadialGradient(x,y,0,x,y,r)
  light.addColorStop(0,c);light.addColorStop(1,'transparent')
  ctx.fillStyle=light;ctx.fillRect(x-r,y-r,2*r,2*r)
 }
 // On a Three sphere the north axis (-Z) maps to u=.75.
 halo(1470,499,190,'#ffb174')
 ctx.save();ctx.translate(1597,435);ctx.rotate(-.28)
 halo(0,0,121,'#b7daff94')
 const moon=ctx.createRadialGradient(-19,-23,0,-19,-23,93)
 moon.addColorStop(0,'#172350');moon.addColorStop(.69,'#404b78');moon.addColorStop(.89,'#ad808b');moon.addColorStop(1,'#ffdeab')
 ctx.beginPath();ctx.arc(0,0,67,0,Math.PI*2);ctx.fillStyle=moon;ctx.fill()
 ctx.strokeStyle='#ffdfbb';ctx.lineWidth=1.4;ctx.stroke()
 ctx.save();ctx.clip()
 for(let i=0;i<220;i++){
  ctx.fillStyle=i%2?'#eda3780b':'#10153712'
  ctx.fillRect(-70,random()*134-67,140,random()*2)
 }
 ctx.restore()
 for(let i=0;i<124;i++){
  const r=82+random()*54
  if(r>109&&r<115)continue
  ctx.strokeStyle=i%3?'#ffe1ae62':'#b5dfff66';ctx.lineWidth=.65
  ctx.beginPath();ctx.ellipse(0,0,r,r*.145,0,-Math.acos(67/r),Math.PI+Math.acos(67/r));ctx.stroke()
 }
 ctx.restore()
 for(let i=0;i<500;i++){
  const x=random()*2048,y=421+random()*86
  ctx.fillStyle=i%3?'#ffd9b516':'#52477a12'
  ctx.beginPath();ctx.ellipse(x,y,random()*91,random()*1.7,-.018,0,Math.PI*2);ctx.fill()
 }
 if(map.id==='rime-3'){
  ctx.fillStyle='#0719519a';ctx.fillRect(0,0,2048,1024)
  ctx.globalCompositeOperation='screen'
  for(let x=0;x<2048;x++){
   const t=x*Math.PI/1024,y=429+22*Math.sin(t*9)+6*Math.sin(t*29)
   const curtain=ctx.createLinearGradient(0,y-126-random()*34,0,y+10)
   curtain.addColorStop(0,'#751aed00');curtain.addColorStop(.5,'#674af846')
   curtain.addColorStop(.89,'#29ffceac');curtain.addColorStop(1,'#14dbff00')
   ctx.globalAlpha=(.55+.38*Math.sin(t*5))*(.6+.4*random())
   ctx.fillStyle=curtain;ctx.fillRect(x,210,1,260)
  }
 }else if(map.id==='cinder-7'){
  ctx.globalCompositeOperation='overlay'
  ctx.fillStyle='#ff5325af';ctx.fillRect(0,0,2048,1024)
 }
 const texture=new T.CanvasTexture(sheet);texture.colorSpace=T.SRGBColorSpace
 return texture
}
export async function relaySky(scene:T.Scene,pause?:Pause){
 const sheet=evening()
 await pause?.('evening sky',true)
 const dome=new T.Mesh(new T.SphereGeometry(110,56,32),new T.MeshBasicMaterial({
  map:sheet,side:T.BackSide,fog:false,toneMapped:false,depthWrite:false
 }))
 dome.renderOrder=-50
 const lift=new Forge(true)
 const navy=0x1e273e,alloy=0x586381,ice=0x58d6ff
 // Two courses of struts interrupted by a fractured south-east segment.
 for(let i=0;i<64;i++){
  if(i>8&&i<15)continue
  const arc=(j:number,r:number,z:number):[number,number,number]=>{
   const a=2*Math.PI*j/64
   return [Math.cos(a)*r,5+Math.sin(a)*r,z]
  }
  lift.link(navy,arc(i,9.5,-33),arc(i+1,9.5,-33),.68,1,1.4)
  lift.link(alloy,arc(i,10.4,-33),arc(i+1,10.4,-33),.18,1)
  lift.link(ice,arc(i,8.7,-32.8),arc(i+.87,8.7,-32.8),.062,1,1,true)
  if(i%2===0)lift.link(alloy,arc(i,9,-32.4),arc(i,10.9,-32.4),.23,.55)
 }
 await pause?.('orbital lift')
 for(const side of [-1,1])for(let j=0;j<12;j++){
  const x=side*(8+j*3.6),z=-26-(j*7%13),h=4+(j*17%11)+side
  lift.link(navy,[x,-3,z],[x,h,z],1.3,.52)
  lift.link(alloy,[x,h,z],[x,h+2,z],.23,.16)
  lift.link(0xff804a,[x,h+1.9,z],[x,h+2.22,z],.09,1,1,true)
  for(let i=0;i<3;i++)lift.hoop(i===2?ice:alloy,[x,h-.6*i,z],.81,.063,Math.PI/2,i===2)
  if(j)lift.link(navy,[x,2,z],[x-side*3.6,2,-26-((j-1)*7%13)],.42,1)
 }
 await pause?.('lift towers')
 const gantry=lift.build(scene,new T.MeshBasicMaterial({vertexColors:true}))
 scene.add(dome)
 return (active:boolean,at:T.Vector3)=>{
  dome.visible=gantry.visible=active
  if(active)dome.position.copy(at)
 }
}
