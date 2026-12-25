import {map as OUTPOST} from './destination.js'
import * as T from 'three/webgpu'
import {CPU_CANVAS} from './slices'


// Bake the refinery's work lights, rail markings and scorch into the existing
// deck UVs. No additional texture sampling or per-frame passes on phones.
// `art` is the deck's picture as a bitmap, when the caller has one: a canvas decodes an image
// element on the main thread as it is painted (traced: 33 ms of a 52 ms frame while the flight was
// still in play, W-66), and a bitmap was decoded off it. The same picture either way.
export function serviceDeck(base:T.Texture,art?:ImageBitmap|null){
 const sheet=document.createElement('canvas')
 const src=art??base.image as HTMLImageElement
 sheet.width=src.width;sheet.height=src.height
 const ctx=sheet.getContext('2d',CPU_CANVAS)!
 ctx.drawImage(src,0,0)
 ctx.setTransform(sheet.width/40,0,0,sheet.height/50,sheet.width/2,sheet.height/2)
 function pool(x:number,z:number,r:number,core:string,rim:string){
  const light=ctx.createRadialGradient(x,z,0,x,z,r)
  light.addColorStop(0,core);light.addColorStop(.48,rim);light.addColorStop(1,'transparent')
  ctx.fillStyle=light;ctx.fillRect(x-r,z-r,2*r,2*r)
 }
 for(const [x,z,r] of OUTPOST.obstacles){
  pool(x+.7,z+.55,3.6*r,'#010105e8','#0d071b61')
  ctx.globalCompositeOperation='screen'
  pool(x,z,r*2.5,'#ff932d99','#ea471e45')
  ctx.globalCompositeOperation='source-over'
 }
 // Inlaid service rails guide the eye from the landing pad to the relay.
 for(const side of [-1,1]){
  ctx.save();ctx.scale(side,1)
  for(let j=-6;j<=4;j++){
   const z=j*2.8
   ctx.fillStyle='#070e17b0';ctx.fillRect(2.84,z,.57,2.76)
   ctx.fillStyle='#a0b1b568';ctx.fillRect(2.9,z,.045,2.76)
   ctx.fillStyle='#fbb36781';ctx.fillRect(3.45,z,.073,2.42)
   for(let k=0;k<12;k++){
    ctx.fillStyle='#939ba646';ctx.fillRect(3,z+.12+k*.21,.32,.065)
   }
   ctx.fillStyle='#97e6f5ba';ctx.fillRect(2.93,z+.08,.44,.085)
   ctx.fillStyle='#aceafa73';ctx.fillRect(2.37,z+.08,.37,.056)
  }
  ctx.restore()
  ctx.globalCompositeOperation='screen'
  for(const z of [12,20])pool(4*side,z,3.4,'#55dfff90','#148cec42')
  ctx.globalCompositeOperation='source-over'
 }
 for(const [x,z] of OUTPOST.hazards){
  ctx.save();ctx.translate(x,z)
  pool(0,0,2.8,'#06060afe','#0b0506cb')
  for(let i=0;i<32;i++){
   ctx.rotate(Math.PI/16)
   ctx.fillStyle=i%4?'#ef9a42a6':'#ffd483bb'
   ctx.fillRect(-.075,1.71,.17,i%4?.17:.32)
  }
  ctx.restore()
 }
 ctx.save();ctx.translate(0,10.35);ctx.scale(1.5,1)
 ctx.textAlign='center';ctx.font='900 2px sans-serif';ctx.fillStyle='#e5eddeb5'
 ctx.fillText(OUTPOST.id==='rime-3'?'03':OUTPOST.id==='cinder-7'?'07':'09',0,0)
 ctx.restore()
 ctx.globalCompositeOperation='soft-light'
 ctx.drawImage(src,-20,-25,40,50)
 // Wind scours the central lane and piles frost against the berms.
 if(OUTPOST.id==='rime-3'){
  ctx.globalCompositeOperation='screen'
  ctx.fillStyle='#56809961';ctx.fillRect(-20,-25,40,50)
  for(let z=-23;z<25;z+=1.8){
   for(const side of [-1,1]){
    const drift=side*(6.8+Math.sin(z*.41)*2.6)
    pool(drift,z,4.8,'#e4ffffbb','#c3e9ff5e')
    pool(side*15,z,5,'#f3ffffcc','#cbe3ff89')
   }
  }
  // Accumulate spindrift along the wheel tracks and plate edges.
  for(let j=0;j<1200;j++){
   const x=17*Math.sin(j*31.1),z=23*Math.cos(j*1.8)
   ctx.fillStyle=j%3?'#a3e9ff37':'#ffffff66'
   ctx.fillRect(x,z,.05+.65*Math.sin(j*.04)**4,.014)
  }
  for(let i=0;i<155;i++){
   const x=Math.sin(i*4.26)*17,z=Math.sin(i*7.015)*24
   pool(x,z,2.3+Math.abs(x)*.18,'#d6f6ff86','#94c7de4d')
  }
  ctx.globalCompositeOperation='overlay'
  ctx.drawImage(src,-20,-25,40,50)
 }else if(OUTPOST.id==='cinder-7'){
  ctx.globalCompositeOperation='screen'
  for(const side of [-1,1]){
   ctx.beginPath()
   for(let i=0;i<=200;i++){
    const z=i/4-25,x=side*(11+Math.sin(z*.47)*3+Math.cos(i*7.3)*.7)
    ctx.lineTo(x,z)
    if(i%5===0)pool(x,z,2.3,'#ff540386','#ff320022')
   }
   ctx.lineWidth=.074;ctx.strokeStyle='#ff8839dc';ctx.stroke()
   ctx.lineWidth=.026;ctx.strokeStyle='#ffed99';ctx.stroke()
  }
 }
 // Recessed deck plates and occlusion at the bases of the stationary
 // vents. Bake into the deck atlas once. No additional passes per frame.
 ctx.globalCompositeOperation='source-over'
 const ice=OUTPOST.id==='rime-3'
 for(const side of [-1,1]){
  ctx.save();ctx.scale(side,1)
  for(let i=-8;i<8;i++){
   ctx.save();ctx.translate(0,i*3.1)
   const offset=i%2?.15:0
   ctx.beginPath()
   ctx.moveTo(.036,.01);ctx.lineTo(2.14,.01);ctx.lineTo(2.74,.58)
   ctx.lineTo(2.74,2.68);ctx.lineTo(2.28,3.055);ctx.lineTo(.036,3.055)
   ctx.closePath()
   ctx.fillStyle=ice?'#11264443':'#080f1b54';ctx.fill()
   ctx.strokeStyle='#050c16d1';ctx.lineWidth=.069;ctx.stroke()
   ctx.translate(0,.028)
   ctx.strokeStyle='#a1cbec78';ctx.lineWidth=.024;ctx.stroke()
   ctx.fillStyle='#07121c99'
   for(let j=0;j<8;j++)ctx.fillRect(2.23,1+j*.126+offset,.31,.063)
   for(const z of [.14,2.83]){
    ctx.fillRect(.18,z,.13,.079);ctx.fillRect(2.01,z,.13,.079)
   }
   ctx.fillRect(2.58,.82,.11,1.65)
   ctx.fillStyle=ice?'#74faffcb':'#ffd29abc'
   ctx.fillRect(2.61,.84,.049,1.11)
   ctx.restore()
  }
  ctx.restore()
 }
 for(const [x,z,r] of OUTPOST.obstacles){
  pool(x+.62*r,z+.78*r,2.48*r,'#00040bf6','#020415a8')
  pool(x,z,1.74*r,'#02040cff','#020616ca')
  ctx.save();ctx.translate(x,z);ctx.scale(r,r)
  for(let j=0;j<24;j++){
   ctx.rotate(Math.PI/12)
   ctx.fillStyle=j%4===0?(ice?'#a5ebffad':'#ffb744d0'):'#080e14b8'
   ctx.fillRect(-.10,1.11,.184,.045)
  }
  ctx.restore()
 }
 const deck=new T.CanvasTexture(sheet)
 deck.colorSpace=T.SRGBColorSpace;deck.anisotropy=4
 deck.wrapS=deck.wrapT=T.MirroredRepeatWrapping
 return deck
}
