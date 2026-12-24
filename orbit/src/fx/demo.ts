// Stand-alone demo of the effect kit's WebGPU / TSL back end (orbit/fx-demo.html).
// It is not part of the game: a plain lit floor, two stand-in figures, a button per effect,
// a tier selector and an automatic run. Query: ?tier=phone-high&reduced=1&capture=1&backend=webgl
// Playwright drives it through window.__fxdemo (see docs/abyss/EFFECT_KIT.md).
import * as T from 'three/webgpu'
import {createFx,type Fx} from './kit'
import {EFFECTS,FIRST_EFFECTS,TIER_NAMES,FLASH,cost,budget} from './defs.js'

const query=new URLSearchParams(location.search)
const canvas=document.querySelector('canvas')!
const el=(id:string)=>document.getElementById(id)!
if(query.get('capture'))document.body.classList.add('capture')
const renderer=new T.WebGPURenderer({canvas,forceWebGL:query.get('backend')==='webgl',antialias:false,powerPreference:'high-performance'})
await renderer.init()
const backend=(renderer.backend as any).isWebGPUBackend?'WebGPU':'WebGL2'
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.27

const scene=new T.Scene();scene.background=new T.Color(0x0b0f16)
const camera=new T.PerspectiveCamera(46,1,.1,140)
const eye=new T.Vector3(0,17,13),aim=new T.Vector3(0,0,.4)
scene.add(new T.HemisphereLight(0xb8c8e0,0x2a241c,1.1))
const sun=new T.DirectionalLight(0xfff0dc,1.6);sun.position.set(-6,12,4);scene.add(sun)
// A floor with enough detail to show whether a telegraph hides it.
function floorTexture(){
 const c=document.createElement('canvas');c.width=c.height=512
 const g=c.getContext('2d')!
 g.fillStyle='#5b5348';g.fillRect(0,0,512,512)
 let seed=91;const r=()=>{seed=(seed*16807)%2147483647;return seed/2147483647}
 for(let y=0;y<4;y++)for(let x=0;x<4;x++){
  const v=70+Math.floor(r()*36);g.fillStyle='rgb('+(v+16)+','+(v+8)+','+(v-4)+')';g.fillRect(x*128+3,y*128+3,122,122)
 }
 for(let i=0;i<900;i++){g.fillStyle='rgba('+(r()<.5?'20,16,12':'190,180,160')+','+(.05+r()*.1)+')';g.fillRect(r()*512,r()*512,2+r()*5,1+r()*3)}
 g.strokeStyle='rgba(18,16,14,.9)';g.lineWidth=5
 for(let i=0;i<=4;i++){g.beginPath();g.moveTo(i*128,0);g.lineTo(i*128,512);g.moveTo(0,i*128);g.lineTo(512,i*128);g.stroke()}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(10,10);t.anisotropy=4
 return t
}
const floor=new T.Mesh(new T.PlaneGeometry(80,80).rotateX(-Math.PI/2),new T.MeshStandardMaterial({map:floorTexture(),roughness:.86,metalness:.05}))
scene.add(floor)
const figure=(color:number,x:number,z:number,tall:number)=>{
 const m=new T.Mesh(new T.CapsuleGeometry(.38,tall-.76,4,10),new T.MeshStandardMaterial({color,roughness:.5,metalness:.2}))
 m.position.set(x,tall/2,z);scene.add(m);return m
}
const pilot=figure(0x4fb6d8,0,2.6,1.8),foe=figure(0xb84a3c,0,-3.2,2.3)
const P=pilot.position,E=foe.position
const at=(x:number,y:number,z:number)=>({x,y,z})

// What the simulation would send with each event, for this little stage.
const stage:Record<string,()=>object>={
 'ground.telegraph.circle':()=>({position:at(P.x,0,P.z),radius:2.6,ticks:26}),
 'ground.telegraph.lane':()=>({position:at(E.x,0,E.z),to:at(P.x,0,P.z+1.6),radius:1.05,ticks:26}),
 'ground.telegraph.cone':()=>({position:at(E.x,0,E.z),direction:0,radius:4.6,half:.95,ticks:24}),
 'ground.melee.slash':()=>({position:at(P.x,0,P.z),direction:Math.PI,radius:2.4}),
 'ground.bolt':()=>({position:at(E.x,1.4,E.z),to:at(P.x,1.1,P.z),ticks:16}),
 'ground.mortar':()=>({position:at(E.x,2,E.z),to:at(P.x+.4,0,P.z-.6),radius:2.4,ticks:40}),
 'ground.charge.streak':()=>({position:at(E.x,0,E.z),to:at(P.x,0,P.z+1.2),ticks:14}),
 'ground.leap.land':()=>({position:at(P.x,0,P.z-.4),radius:3}),
 'pilot.dodge':()=>({position:at(P.x-2.2,0,P.z),to:at(P.x+2.2,0,P.z),ticks:8}),
 'pilot.pulse':()=>({position:at(P.x,0,P.z),radius:5,ticks:16}),
 'hit.spark':()=>({position:at(E.x,1.3,E.z+.4),direction:Math.PI,variant:['metal','organic','shield','rock','energy'][variant++%5]}),
 'death.small':()=>({position:at(E.x,.9,E.z),radius:1}),
 'death.medium':()=>({position:at(E.x,1,E.z),radius:1.6}),
 'death.large':()=>({position:at(E.x,1.2,E.z+1),radius:2.6}),
 'flight.blaster':()=>({position:at(P.x,1.2,P.z),to:at(E.x,1.4,E.z),ticks:14}),
 'flight.laser':()=>({position:at(P.x,1.2,P.z),to:at(E.x,1.4,E.z),ticks:16}),
 'pickup.collect':()=>({position:at(P.x+1.4,.6,P.z-1),color:[0x6fffd0,0xffd25a,0xff6a8a,0x9f8cff][variant++%4],radius:1.2}),
 'shield.up':()=>({position:at(P.x,.9,P.z),radius:1.5}),
 'boss.death':()=>({position:at(0,1.2,-1.2),radius:2.6}),
 'race.boost':()=>({position:at(-2.6,.9,1),direction:Math.PI/2,ticks:48}),
 'race.emp':()=>({position:at(0,.3,0),radius:4.2}),
 'warp.streak':()=>({position:at(0,2.2,-2),direction:0,radius:4.2,ticks:60})
}
let variant=0
// A boost follows its ship: the stand-in flies a slow arc.
const flightPath=(ticks:number)=>at(-2.6+ticks*.11,.9+.4*Math.sin(ticks*.09),1-1.6*Math.sin(ticks*.05))

let fx:Fx,tierName=query.get('tier')||'phone-high',reduced=query.get('reduced')==='1'
const clock={tick:0,alpha:0,frozen:false,origin:performance.now()}
const followers:{handle:number,start:number}[]=[]
const frames:number[]=[],work:number[]=[],kitWork:number[]=[];let lastFrame=0,recording=false
let peakFlash=0,flashStarts:number[]=[],lastFlash=0,rendered=0
async function build(){
 fx?.dispose()
 fx=createFx(T,renderer,scene,{tier:tierName,reducedMotion:reduced,camera,plane:'xz',unit:1})
 followers.length=0
 await fx.prewarm(camera)
}
function fire(name:string,tick?:number){
 const p:any=stage[name]?stage[name]():{position:at(0,0,0)}
 if(tick!==undefined)p.tick=tick
 const handle=fx.spawn(name,p)
 if(name==='race.boost'&&handle)followers.push({handle,start:tick??clock.tick+1})
 return handle
}
function advance(tick:number,alpha:number){
 for(let i=followers.length-1;i>=0;i--)if(!fx.move(followers[i].handle,flightPath(tick+alpha-followers[i].start)))followers.splice(i,1)
 fx.update(tick,alpha)
}
const right=new T.Vector3(),up=new T.Vector3()
function draw(ms:number){
 const began=performance.now()
 if(!clock.frozen){const t=(ms-clock.origin)*.06;clock.tick=Math.floor(t);clock.alpha=t-clock.tick;advance(clock.tick,clock.alpha)}
 const afterKit=performance.now()
 const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(devicePixelRatio,2)
 if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);camera.aspect=w/h}
 // The host applies the camera layer: the kit only says how much.
 const c=fx.camera
 camera.position.copy(eye);camera.lookAt(aim)
 right.setFromMatrixColumn(camera.matrixWorld,0);up.setFromMatrixColumn(camera.matrixWorld,1)
 camera.position.addScaledVector(right,c.x*.45).addScaledVector(up,c.y*.45);camera.rotateZ(c.roll*.012)
 camera.fov=(w/h<.9?46:39)*(1-c.zoom);camera.updateProjectionMatrix();camera.updateMatrixWorld()
 const s=fx.screen
 el('flash').style.opacity=String(s.flash);el('vignette').style.opacity=String(s.vignette);el('lines').style.opacity=String(s.speedLines);el('fringe').style.opacity=String(s.fringe)
 if(s.flash>peakFlash)peakFlash=s.flash
 if(s.flash>=FLASH.largeFrom&&lastFlash<FLASH.largeFrom)flashStarts.push(clock.tick)
 lastFlash=s.flash
 renderer.render(scene,camera);rendered++
 if(recording&&lastFrame){frames.push(ms-lastFrame);work.push(performance.now()-began);kitWork.push(afterKit-began)}
 lastFrame=ms
 if(rendered%20===0&&!query.get('capture')){
  const st=fx.stats(),m=renderer.info.memory
  el('caption').textContent=backend+' · '+st.tier+(st.reducedMotion?' · reduced motion':'')+'\nparticles '+st.particles+'/'+st.capacity.sprites+'  debris '+st.meshes+'  ribbons '+st.ribbons+
   '  beams '+st.beams+'  ground '+st.flats+'  lights '+st.lights+'\ndraw calls added '+st.drawCalls+'/'+st.drawCallsMax+'  geometries '+m.geometries+'  textures '+m.textures+'  flash '+s.flash.toFixed(2)
 }
}
const settle=(n=2)=>new Promise<void>(done=>{const target=rendered+n;const wait=()=>rendered>=target?done():requestAnimationFrame(wait);wait()})
const memory=()=>({geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,calls:renderer.info.render.drawCalls??(renderer.info.render as any).calls,
 triangles:renderer.info.render.triangles,programs:(renderer.info as any).programs?.length??null})

await build()
renderer.setAnimationLoop(draw)

// ---------- controls ----------
const panel=el('panel')
const select=document.createElement('select')
for(const name of TIER_NAMES){const o=document.createElement('option');o.value=o.textContent=name;o.selected=name===tierName;select.append(o)}
select.onchange=async()=>{tierName=select.value;await build()}
const calm=document.createElement('label'),box=document.createElement('input');box.type='checkbox';box.checked=reduced
calm.append(box,' reduced motion');box.onchange=()=>{reduced=box.checked;fx.setReducedMotion(reduced)}
const all=document.createElement('button');all.textContent='Fire everything in sequence';all.onclick=()=>sequence()
panel.append(select,calm,all)
for(const name of FIRST_EFFECTS){const b=document.createElement('button');b.textContent=name;b.onclick=()=>{clock.frozen=false;fire(name)};panel.append(b)}
async function sequence(gap=45){
 clock.frozen=false
 for(const name of FIRST_EFFECTS){
  const start=clock.tick;fire(name)
  await new Promise<void>(done=>{const wait=()=>clock.tick-start>=gap?done():requestAnimationFrame(wait);wait()})
 }
}
if(query.get('auto'))sequence()

Object.assign(window,{__fxdemo:{
 backend,names:FIRST_EFFECTS,tiers:TIER_NAMES,fire,sequence,memory,
 stats:()=>({...fx.stats()}),
 screen:()=>({...fx.screen}),camera:()=>({...fx.camera}),
 dropped:(name:string)=>fx.droppedOf(name),cost:(name:string)=>cost((EFFECTS as any)[name]),budget:()=>budget(tierName),
 peaks:()=>({peakFlash,flashStarts:[...flashStarts]}),
 async setTier(name:string,calmer=false){tierName=name;reduced=calmer;await build();await settle(4)},
 /** Hold one effect at a tick of its timeline (default: its declared peak) and keep drawing it. */
 async still(name:string,offset?:number){
  clock.frozen=true;fx.reset();followers.length=0
  const base=20000,peak=offset??(EFFECTS as any)[name].peak
  fx.update(base-1,0);fire(name,base)
  for(let t=base;t<=base+peak;t++)advance(t,0)
  clock.tick=base+peak
  await settle(3)
  return {...fx.stats(),flash:fx.screen.flash,vignette:fx.screen.vignette,speedLines:fx.screen.speedLines,fringe:fx.screen.fringe,trauma:fx.camera.trauma,zoom:fx.camera.zoom}
 },
 resume(){clock.frozen=false;clock.origin=performance.now()-clock.tick/.06},
 /** Fire a set of effects together, again and again, and time the frames. */
 async measure(names:string[],seconds=4,every=50){
  clock.frozen=false;await settle(5)
  frames.length=work.length=kitWork.length=0;recording=true
  const end=performance.now()+seconds*1000;let next=0,peakParticles=0,peakCalls=0
  while(performance.now()<end){
   if(clock.tick>=next){for(const n of names)fire(n);next=clock.tick+every}
   await settle(1)
   const st=fx.stats();peakParticles=Math.max(peakParticles,st.particles);peakCalls=Math.max(peakCalls,st.drawCalls)
  }
  recording=false
  const digest=(list:number[])=>{
   const sorted=[...list].sort((a,b)=>a-b),q=(k:number)=>+(sorted[Math.min(sorted.length-1,Math.floor(sorted.length*k))]||0).toFixed(3)
   return {mean:+(sorted.reduce((a,b)=>a+b,0)/Math.max(1,sorted.length)).toFixed(3),p50:q(.5),p95:q(.95),p99:q(.99),worst:+(sorted.at(-1)||0).toFixed(3)}
  }
  // frame: time between animation frames. work: script time of one frame (kit update, host camera, render call). kit: fx.update alone.
  return {frames:frames.length,frame:digest(frames),work:digest(work),kit:digest(kitWork),peakParticles,peakCalls}
 }
}})
document.body.dataset.ready=backend
