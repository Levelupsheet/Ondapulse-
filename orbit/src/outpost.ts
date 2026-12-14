import * as T from 'three/webgpu'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {hull,disposeTree,ion} from './renderer'
import {OUTPOST as map} from '../../server/expedition-sim.js'

type Point={x:number,z:number}
type Body=Point&{id:number,type:string,hp:number,max:number,hit:number,phase:number,warn:{at:number,areas:(Point&{r:number})[]}|null}
export type Frame={phase:string,tick:number,wave:number,spawnAt:number,progress:number,cache:boolean,loot:number[],
 player:Point&{hp:number,max:number,heavy:boolean,yaw:number,move:number,ready:number[],inv:number,hurt:number},enemies:Body[],
 events:(Point&{kind:string,radius:number,start:number,end:number,from:number[]|null})[]}

const pi=Math.PI,cyan=0x48eaff,amber=0xff9249,pink=0xff3d74
const colors:Record<string,number>={blue:0x258aff,orange:0xfe692d,purple:0xa559ff,red:0xef3550,green:0x12d898}
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const smooth=(a:number)=>{a=Math.max(0,Math.min(1,a));return a*a*(3-2*a)}
export function buildOutpost(){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.1,140)
 const terrain=new T.Group(),sky=new T.Group(),pilot=new T.Group(),ship=new T.Group()
 scene.add(terrain,sky,pilot,ship)
 const fog=new T.FogExp2(0x304363,.026)
 scene.background=new T.Color(0x122443);scene.fog=fog
 scene.add(new T.HemisphereLight(0xcadfff,0x765876,1.38))
 const sun=new T.DirectionalLight(0xffdfbc,3.4),rim=new T.DirectionalLight(0x619cff,2.8)
 sun.position.set(-7,10,-4);rim.position.set(4,3,8);scene.add(sun,rim)
 let seed=map.seed
 const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const box=new T.BoxGeometry(),rounded=new RoundedBoxGeometry(1,1,1,1,.18),ball=new T.SphereGeometry(1,16,12)
 const drum=new T.CylinderGeometry(.5,.5,1,12),rock=new T.DodecahedronGeometry(1,0)
 const paints=new Map<number,T.Material>()
 function mat(c:number){
  if(!paints.has(c))paints.set(c,new T.MeshStandardMaterial({color:c,roughness:.58,metalness:.36}))
  return paints.get(c)!
 }
 function neon(c:number){const k=c+0x1000000;if(!paints.has(k))paints.set(k,new T.MeshBasicMaterial({color:c,toneMapped:false}));return paints.get(k)!}
 function part(parent:T.Object3D,geo:T.BufferGeometry,m:T.Material|number,x:number,y:number,z:number,a=1,b=1,c=1){
  const o=new T.Mesh(geo,typeof m==='number'?mat(m):m);o.position.set(x,y,z);o.scale.set(a,b,c);parent.add(o);return o
 }
 function ring(parent:T.Object3D,x:number,y:number,z:number,r:number,w:number,c:number){
  const o=part(parent,new T.RingGeometry(1-w/r,1,64),neon(c),x,y,z,r,r,1);o.rotation.x=-pi/2;return o
 }
 const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=128
 const pen=glowCanvas.getContext('2d')!,fade=pen.createRadialGradient(64,64,1,64,64,64)
 fade.addColorStop(0,'white');fade.addColorStop(.45,'#ffffff48');fade.addColorStop(1,'#ffffff00');pen.fillStyle=fade;pen.fillRect(0,0,128,128)
 const glowTex=new T.CanvasTexture(glowCanvas)
 function glow(parent:T.Object3D,x:number,y:number,z:number,r:number,c:number){
  const o=new T.Sprite(new T.SpriteMaterial({color:c,map:glowTex,transparent:true,opacity:.55,depthWrite:false,blending:T.AdditiveBlending}))
  o.position.set(x,y,z);o.scale.set(r,r,1);parent.add(o);return o
 }
 const shadow=new T.MeshBasicMaterial({color:0x020614,transparent:true,opacity:.9,map:glowTex,depthWrite:false})
 function shade(parent:T.Object3D,x:number,z:number,w:number,h:number){
  const o=part(parent,new T.PlaneGeometry(),shadow,x,.063,z,w,h,1);o.rotation.x=-pi/2;return o
 }
 // Hand-laid refinery decking. A repeatable relief atlas covers the modular sectors.
 const sheet=document.createElement('canvas');sheet.width=sheet.height=1024
 const d=sheet.getContext('2d')!
 d.fillStyle='#101727';d.fillRect(0,0,1024,1024)
 for(let j=0;j<4;j++)for(let i=0;i<4;i++){
  const x=i*256,z=j*256,l=rnd()*7+28
  d.fillStyle='hsl(214,18%,'+l+'%)';d.fillRect(x+2,z+2,252,252)
  d.strokeStyle='#8490a1';d.lineWidth=2;d.strokeRect(x+5,z+5,246,246)
  d.fillStyle='#243147'
  for(const a of [14,231])for(const b of [14,231])d.fillRect(x+a,z+b,9,9)
  for(let k=0;k<8;k++)d.fillRect(x+60+16*k,z+19,9,5)
  if((i+j)%3===0){for(let k=0;k<12;k++)d.fillRect(x+47,z+77+k*10,162,6)}
  d.save();d.translate(x+206,z+201);d.rotate(-.7);d.fillStyle='#d5965b';d.fillRect(0,0,5,35);d.fillRect(-10,0,4,29);d.restore()
 }
 for(let i=0;i<35000;i++){d.fillStyle=rnd()<.5?'#eaeaf313':'#080c1a28';d.fillRect(rnd()*1024,rnd()*1024,rnd()*6+1,rnd()*3+1)}
 const atlas=new T.CanvasTexture(sheet);atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4
 atlas.wrapS=atlas.wrapT=T.RepeatWrapping;atlas.repeat.set(3,1)
 const floor=new T.MeshStandardMaterial({map:atlas,metalness:.22,roughness:.79,bumpMap:atlas,bumpScale:.14})
 const sectors=new Map<number,T.Group>()
 const pool=new Map<string,{geo:T.BufferGeometry,m:T.Material,matrices:T.Matrix4[]}>()
 function instance(geo:T.BufferGeometry,m:T.Material|number,x:number,y:number,z:number,a:number,b:number,c:number,ry=0,rz=0){
  m=typeof m==='number'?mat(m):m
  const k=geo.uuid+m.uuid
  if(!pool.has(k))pool.set(k,{geo,m,matrices:[]})
  pool.get(k)!.matrices.push(new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(0,ry,rz)),V(a,b,c)))
 }
 const dark=0x19243a,steel=0x586989,oxide=0xbb592d
 function batch(container:T.Group){
  for(const {geo,m,matrices} of pool.values()){
   const o=new T.InstancedMesh(geo,m,matrices.length);matrices.forEach((matrix,i)=>o.setMatrixAt(i,matrix));o.computeBoundingSphere();container.add(o)
  }
  pool.clear()
 }
 for(const z of map.chunks){
  const chunk=new T.Group();sectors.set(z,chunk);terrain.add(chunk)
  part(chunk,box,floor,0,-.28,z,30,.55,10.02)
  for(const side of [-1,1]){
   for(const x of [3.6,12.85]){
    instance(box,dark,x*side,.005,z,.41,.04,10)
    for(let j=-4;j<=4;j++)instance(box,j%4===0?neon(cyan):steel,x*side,.032,z+j,.12,.016,.71)
   }
   for(let j=0;j<36;j++){
    const x=side*(13.9+rnd()*5),r=.15+rnd()*1.65
    instance(rock,j%2?0x364664:dark,x,r*.41,z+rnd()*10-5,r,r*.8,r,rnd()*pi,rnd())
   }
   for(let i=0;i<5;i++){
    const x=side*(18+rnd()*10),y=5+rnd()*11
    instance(drum,dark,x,1,z+i*2,3,y,3)
    for(let k=0;k<4;k++)instance(drum,k===2?neon(amber):steel,x,y/2-k*.35,z+i*2,3.24,.15,3.24)
   }
  }
  for(let j=0;j<90;j++){
   const x=(rnd()-.5)*26,r=.026+rnd()**4*.17
   instance(rock,j%2?steel:dark,x,.02,z+rnd()*10-5,r,r*.49,r*.84,rnd()*pi,rnd())
  }
  batch(chunk)
 }
 // Pipework and ribbed cooling stacks mark the playable edges. Central
 // obstacles stay short so the overhead camera retains the player's silhouette.
 for(const side of [-1,1])for(let i=-3;i<=3;i++){
  const x=side*14.8,z=i*7
  instance(box,dark,x,1.5,z,2,3,6.8)
  for(const offset of [-2,0,2]){
   instance(box,steel,x-side,1.6,z+offset,.45,3.7,.38,0,side*.23)
   instance(box,neon(amber),x-side*1.23,2.68,z+offset,.24,.58,.19)
  }
  for(let j=0;j<3;j++)instance(box,j===1?oxide:steel,x+.48*j,3.25,z,.42,.38,7)
 }
 // The far end of the relay sits inside an industrial retaining wall.
 // Seal the floor against the horizon, including when the camera widens in portrait.
 for(let col=-6;col<=6;col++){
  const x=col*3,high=5+2.1*Math.cos(col*1.8)
  instance(box,dark,x,1.6,-23.7,3.03,3.3,2)
  instance(box,steel,x,2.1,-22.55,.3,4.5,.4)
  instance(box,oxide,x,1.75,-22.43,2.86,.4,.15)
  instance(box,neon(amber),x,3.1,-22.39,1.64,.13,.16)
  instance(drum,steel,x,high/2,-27,2.65,high,2.65)
  for(let k=0;k<4;k++)instance(drum,k===2?neon(cyan):dark,x,high+k*.19,-27,2.83,.15,2.83)
  instance(box,dark,x,high*.5,-31,3.1,high+5,3)
  for(let k=0;k<5;k++)instance(box,k===2?neon(amber):steel,x,high-1+k*.77,-29.2,2,.24,.35)
 }
 for(const [x,z,r] of map.obstacles){
  shade(terrain,x+.45,z+.26,5*r,4*r)
  instance(drum,dark,x,.64,z,r*1.95,1.32,r*1.95)
  for(let i=0;i<12;i++){
   const a=i*pi/6
   instance(box,i%3?steel:oxide,x+Math.sin(a)*r,.77,z+Math.cos(a)*r,.39,1.59,.32,a)
  }
  for(let i=0;i<4;i++)instance(drum,[dark,steel,dark,neon(amber)][i],x,1.36+i*.092,z,r*(1.8-i*.27),.09,r*(1.8-i*.27))
  instance(drum,dark,x,1.72,z,r*.82,.12,r*.82)
  glow(terrain,x,1.82,z,3,amber)
 }
 batch(terrain)
 const pad=map.extraction
 part(terrain,drum,dark,0,.004,17,7,.09,7)
 for(const r of [3.4,3.05,2.9,1.8])ring(terrain,0,.064,17,r,.046,r===3.05?cyan:0x6e8da1)
 for(let i=0;i<20;i++){
  const a=i*pi/10
  instance(box,neon(i%5===0?amber:cyan),Math.sin(a)*3.22,.072,17+Math.cos(a)*3.22,.46,.035,.12,a)
 }
 for(let i=0;i<4;i++){
  const x=i%2?4:-4,z=i<2?14:20
  instance(drum,steel,x,.55,z,.43,1.1,.43)
  instance(drum,neon(cyan),x,1.18,z,.38,.22,.38);glow(terrain,x,1.25,z,1.7,cyan)
 }
 batch(terrain)
 const strip=ion(0x62eaff)
 for(let i=0;i<3;i++)part(terrain,box,strip,0,.057,12.35+i*.35,2-i*.48,.021,.09)
 ring(terrain,0,.074,-14,6,.085,0xd5536d)
 ring(terrain,0,.074,-14,5.75,.055,0xd5874e)
 const hazards=map.hazards.map(([x,z])=>{const m=ring(terrain,x,.082,z,1.6,.16,amber);glow(terrain,x,.23,z,3.4,0xff6531);return m})
 const cache=part(terrain,rounded,neon(0xe19cff),map.cache[0],.72,map.cache[1],.68,.68,.68);cache.rotation.z=.78
 const beacon=glow(terrain,map.cache[0],.75,map.cache[1],3,0x964bff)
 // Ground units. Swappable armor shells share a spine, boot and arm rig.
 function rig(group:T.Group,foe=false){
  const white=foe?0xb53a43:0xc4dae9,glint=neon(foe?0xffaa5b:cyan)
  const spine=new T.Group();group.add(spine)
  const limbs:T.Group[]=[]
  part(spine,rounded,dark,0,1.03,0,.63,.88,.43)
  part(spine,rounded,white,0,1.28,.03,.74,.47,.56)
  part(spine,rounded,0x394e72,0,1.18,-.38,.55,.69,.28)
  part(spine,box,glint,0,1.35,-.531,.4,.11,.04)
  part(spine,ball,white,0,1.78,0,.344,.372,.34)
  part(spine,rounded,0x091628,0,1.8,.188,.66,.28,.38)
  part(spine,rounded,glint,0,1.82,.378,.49,.066,.035)
  for(const side of [-1,1]){
   const leg=new T.Group();leg.position.set(side*.22,.9,0);spine.add(leg);limbs.push(leg)
   part(leg,rounded,dark,0,-.4,0,.31,.8,.325);part(leg,rounded,white,0,-.54,.08,.32,.36,.29)
   part(leg,rounded,dark,0,-.8,.08,.34,.23,.48)
   const arm=new T.Group();spine.add(arm);arm.position.set(side*.44,1.4,0)
   part(arm,rounded,white,0,0,0,.37,.39,.5)
   part(arm,box,glint,side*.16,.05,0,.1,.13,.34)
   part(arm,rounded,dark,0,-.26,.115,.25,.46,.32)
   part(arm,rounded,steel,0,-.38,.4,.26,.29,.52)
   if(side===1){part(arm,rounded,dark,0,-.26,.75,.34,.33,.72);part(arm,box,glint,0,-.24,1.12,.22,.15,.04)}
  }
  shade(group,0,0,2.45,1.62)
  let blend=0
  return (t:number,walk:number)=>{blend+=(walk-blend)*.21;spine.position.y=.06*Math.abs(Math.sin(t*10))*blend;limbs.forEach((m,i)=>m.rotation.x=Math.sin(t*10+pi*i)*.58*blend)}
 }
 const stride=rig(pilot),aura=ring(pilot,0,.12,0,.94,.067,cyan)
 const marker=ring(terrain,0,.08,0,1,.035,amber)
 const units=new Map<string,ReturnType<typeof enemy>>()
 function enemy(kind:string){
  const group=new T.Group();terrain.add(group)
  const body=new T.Group();group.add(body)
  const boss=kind==='keeper',elite=kind==='elite'
  const walk=kind==='guard'||elite?rig(body,true):null
  if(walk)body.scale.setScalar(elite?1.32:.88)
  else{
   shade(group,0,0,3,2)
   body.scale.setScalar(boss?1.65:.76)
   part(body,rock,dark,0,1.45,0,.89,1.02,.9)
   part(body,ball,neon(pink),0,1.51,.69,.49,.49,.49);glow(body,0,1.55,.9,2,pink)
   for(const side of [-1,1]){
    part(body,rounded,0x95384d,side*.86,1.67,0,.62,.94,1.05).rotation.z=-side*.5
    for(let j=0;j<3;j++){
     part(body,rounded,steel,side*(1.24+j*.15),1.12,-j*.54,.34,1.7,.38).rotation.z=side*.63
     part(body,box,neon(pink),side*(1.5+j*.15),.48,-j*.54,.19,.35,.24)
    }
   }
   if(boss){
    const crown=part(body,new T.TorusGeometry(1.25,.055,6,48),neon(amber),0,2.12,-.74)
    crown.rotation.x=-.47
    for(const side of [-1,1]){
     for(let i=0;i<4;i++){
      const x=side*(1.09+i*.195),z=-.19-i*.2
      part(body,rounded,i%2?steel:oxide,x,2.1,z,.23,.51,1.24).rotation.x=.74+i*.08
      part(body,box,neon(amber),x,2.33,z-.37,.11,.17,.42).rotation.x=.86
     }
     part(body,box,neon(pink),side*.66,2.18,.38,.11,.22,.51).rotation.z=-side*.54
    }
    part(body,drum,dark,0,2.29,0,1.36,.36,1.36)
    part(body,drum,neon(pink),0,2.49,0,1.06,.08,1.06)
    part(body,drum,steel,0,2.56,0,.8,.13,.8)
   }
  }
  const bar=part(group,box,neon(pink),0,boss?5.5:elite?3.3:2.35,0,1.4,.096,.1)
  const marks=Array.from({length:3},()=>ring(group,0,.09,0,1,.083,0xff654b))
  return {group,body,bar,marks,walk}
 }
 const fx=Array.from({length:28},()=>({ring:ring(terrain,0,.15,0,1,.09,cyan),beam:part(terrain,box,neon(cyan),0,0,0)}))
 const dust=new T.BufferGeometry(),xyz=[]
 for(let i=0;i<300;i++)xyz.push(rnd()*38-19,rnd()*6,rnd()*48-24)
 dust.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 const haze=new T.Points(dust,new T.PointsMaterial({size:.06,color:0xbff5ff,transparent:true,opacity:.46}));terrain.add(haze)
 const plume=glow(ship,0,.12,3.8,6,cyan)
 const shadowShip=shade(terrain,0,17,10,9)
 const lift=Array.from({length:6},(_,i)=>ring(terrain,0,.16,17,1,.047,i%2?cyan:amber))
 const air=part(sky,new T.SphereGeometry(59,64,32),mat(0x185790),0,-49,-48)
 const limb=part(sky,new T.TorusGeometry(59,.37,6,96),neon(0x87faff),0,-49,-48)
 for(let i=0;i<44;i++)glow(sky,rnd()*50-25,rnd()*24-7,rnd()*-30-6,6+rnd()*14,i%3?0x4c79be:0x6660ae)
 const warp=new T.BufferGeometry(),streak=[]
 for(let i=0;i<210;i++){
  const a=rnd()*pi*2,r=4+rnd()*32,x=Math.cos(a)*r,y=Math.sin(a)*r,z=rnd()*55-40
  streak.push(x,y,z,x,y,z-1-rnd()*4)
 }
 warp.setAttribute('position',new T.Float32BufferAttribute(streak,3));sky.add(new T.LineSegments(warp,new T.LineBasicMaterial({color:0x7fcfff,transparent:true,opacity:.72})))
 let model:T.Group|undefined,obscured=false
 const fadeHull=(value:boolean)=>{
  if(obscured===value||!model)return
  obscured=value
  model.traverse(o=>{if(o instanceof T.Mesh){
   o.material.transparent=value;o.material.opacity=value?.21:1;o.material.depthWrite=!value;o.material.needsUpdate=true
  }})
 }
 async function preload(n:number,tint:string,low:boolean){
  model=await hull(n,colors[tint]??colors.blue,low);ship.add(model)
 }
 function draw(g:Frame,aspect:number,t:number,motion:boolean,cinema:number|null,outbound:boolean,tier:number){
  const p=g.player,film=cinema!==null
  const k=film?(outbound?1-cinema!:cinema!):1
  const entry=smooth((k-.13)/.56),descent=smooth((k-.52)/.48)
  camera.aspect=aspect
  camera.fov=aspect<.9?49:43
  camera.updateProjectionMatrix()
  pilot.position.set(p.x,0,p.z);pilot.rotation.y=p.yaw;stride(t,p.move)
  aura.visible=g.tick<p.inv||!motion
  pilot.visible=k>.91&&(!film||!outbound);pilot.scale.setScalar(g.tick<p.hurt?.9:1)
  const dist=aspect<.9?Math.min(1.52,.86/aspect):1
  const aim=V(p.x*.92,0,p.z-1.85)
  const pos=aim.clone().add(V(0,14.2*dist,11.7*dist))
  const altitude=1.2+Math.pow(1-descent,2)*12
  ship.position.set(-3*(1-entry),altitude,17+(1-descent)*8)
  ship.rotation.set(-.29*(1-descent),-.37*(1-entry),motion?Math.sin(k*pi*1.4)*(1-entry)*.7:0)
  ship.scale.setScalar(.72+.28*(1-entry))
  fadeHull(!film&&Math.abs(p.x)<3.45&&p.z>13.25&&p.z<19.75)
  plume.scale.setScalar(film?3+7*(1-descent):2)
  plume.visible=!obscured
  const skyMix=1-smooth((k-.31)/.24)
  sky.visible=skyMix>.01;sky.position.set(0,0,17);air.visible=limb.visible=sky.visible
  terrain.visible=k>.32;shadowShip.visible=terrain.visible
  fog.density=film?.014+.012*descent:.026
  if(film){
   const close=ship.position.clone().add(V(6.3*(1-entry),3.8+entry*8,11.9).multiplyScalar(aspect<.9?Math.min(1.95,.91/aspect):1))
   pos.lerp(close,1-smooth((k-.66)/.34))
   aim.lerp(ship.position.clone().add(V(0,0,-2)),1-smooth((k-.68)/.32))
  }
  camera.position.copy(pos);camera.lookAt(aim)
  for(const [z,group] of sectors)group.visible=Math.abs(z-p.z)<(film?65:24)
  haze.visible=tier>0&&motion;haze.position.x=Math.sin(t*.31)*1.7
  lift.forEach((m,i)=>{m.visible=film&&k>.58&&k<.995;const a=(t*.92+i/6)%1;m.scale.setScalar(.8+a*5);m.position.y=.13+a*.28})
  cache.visible=beacon.visible=!g.cache;cache.rotation.y=t
  hazards.forEach(m=>{m.material=neon(g.tick%135>96?pink:amber);m.scale.setScalar(1.55+Math.sin(t*4)*.06)})
  let target:Point=g.phase==='return'?pad:g.enemies[0]||p
  marker.visible=!film&&Math.hypot(target.x-p.x,target.z-p.z)>5
  const dx=target.x-p.x,dz=target.z-p.z,L=Math.max(.1,Math.hypot(dx,dz));marker.position.set(p.x+dx*2.25/L,.15,p.z+dz*2.25/L);marker.scale.setScalar(.32)
  for(const r of units.values())r.group.visible=false
  const counts:Record<string,number>={}
  for(const e of g.enemies){
   counts[e.type]=(counts[e.type]||0)+1;const key=e.type+counts[e.type];if(!units.has(key))units.set(key,enemy(e.type))
   const u=units.get(key)!;u.group.visible=true;u.group.position.set(e.x,0,e.z)
   u.body.rotation.y=Math.atan2(p.x-e.x,p.z-e.z)
   u.body.position.y=e.hit>g.tick?.21:u.walk?0:.16*Math.sin(t*3+e.id)
   u.body.rotation.z=e.hit>g.tick?.11:0;u.walk?.(t,e.warn?0:1)
   u.bar.scale.x=1.55*e.hp/e.max;u.bar.material=neon(e.phase===2?amber:pink)
   u.marks.forEach((m,i)=>{const a=e.warn?.areas[i];m.visible=!!a;if(a){m.position.set(a.x-e.x,.13,a.z-e.z);m.scale.setScalar(a.r);m.material=neon(e.warn!.at-g.tick<9?0xff223a:amber)}})
  }
  for(let i=0;i<fx.length;i++){
   const e=g.events[i],o=fx[i]
   o.ring.visible=!!e&&!e.from;o.beam.visible=!!e?.from
   if(!e)continue
   if(e.from){
    const [x,z]=e.from,dx=e.x-x,dz=e.z-z
    o.beam.position.set((e.x+x)/2,1.26,(e.z+z)/2);o.beam.rotation.y=Math.atan2(dx,dz);o.beam.scale.set(.084,.084,Math.hypot(dx,dz))
   }else{
    o.ring.position.set(e.x,.22,e.z);o.ring.scale.setScalar(e.radius*(.16+.84*(g.tick-e.start)/(e.end-e.start)))
    o.ring.material=neon(e.kind==='impact'?pink:e.kind==='surge'?0xe89bff:cyan)
   }
  }
 }
 return {scene,camera,draw,preload,dispose:()=>{disposeTree(scene);paints.forEach(m=>m.dispose())}}
}
