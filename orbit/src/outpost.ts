import {spray} from './spray'
import strataURL from '../assets/planet-strata.webp'
import {casting} from './foundry'
import iris from './foundry/iris.bin?url&inline'
import {radiance,finishMaps} from './optics'
import {keeperField} from './keeper-field'
import {strikeTracker} from './keeper-pose.js'
import {loadKeeper} from './keeper'
import {caldera} from './caldera'
import {weather} from './weather'
import {map} from './destination.js'
import {serviceDeck} from './apron'
import * as T from 'three/webgpu'
import {uv as lensUV,uniform,vec2,vec3,float,smoothstep,mix} from 'three/tsl'
import {followPilot,type View,type Framing} from './chase'
import {groundReticle,type AimView} from './ground-reticle'
import {sunShadow} from './ground-desk.js'
import {relaySky} from './relay-sky'
import {selectedHull} from './selected-hull'
import {undercarriage} from './downwash'
import {descent as createDescent,drives} from './descent'
import {padMarkings,polish} from './airframe'
import {createFx,paintAtlasAside} from './fx/kit'
import {tierFor} from './fx/defs.js'
import {groundFx,GROUND_EFFECTS} from './ground-fx'
import {createSuit,createKeeper,Forge,type Livery} from './forge'
import {skirmish} from './skirmish'
import {groundwork} from './groundwork'
import {createHostile,isRoster,ROSTER_ACCENT,ROSTER_HEIGHT} from './roster'
import {environment as skyArt} from './environment'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {hull,disposeTree,ion} from './renderer'
import {slicer,CPU_CANVAS,type Pause} from './slices'
import {walkingRoute,wavesFor} from '../../server/expedition-sim.js'

type Point={x:number,z:number}
type Body=Point&{id:number,type:string,hp:number,max:number,hit:number,phase:number,open?:number,stun?:number,dash?:unknown,
 // The wider roster (GROUND_RULES_V2): a shieldbearer's shield and facing, a stalker's cloak, a warder's tether, and what a pilot did to it.
 shield?:number,yaw?:number,cloak?:number,guarded?:number,tether?:number,burn?:number,slow?:number,marked?:number,mark?:number,spent?:boolean,
 warn:{at:number,areas:(Point&{r:number})[],kind?:string,from?:Point,to?:Point,yaw?:number,reach?:number,half?:number}|null}
type Zone=Point&{id:number,kind:string,owner?:number,r?:number,at?:number,until?:number,ux?:number,uz?:number,length?:number,width?:number,
 reach?:number,start?:number,spread?:number,x2?:number,z2?:number,w?:number}
/** What a kit adds to a pilot (GROUND_RULES_V2, "Pilot state"). */
type Kit={kit?:string,ult?:number,guard?:number,siege?:number,veil?:number,ambush?:number,charges?:number,chargeAt?:number,flame?:number,flameAt?:number,overheat?:number,
 root?:number,drone?:number|{until:number},wind?:{at:number}|null,flurry?:unknown}
export type Frame={zones?:Zone[],pools?:(Point&{id:number,r:number,until:number})[],orbs?:(Point&{id:number,until:number})[],
 fatalHit?:{source:string,damage:number},ally?:Point&Kit&{yaw:number,move:number,hp:number},defeat?:Point&{tick:number,id:number},pad?:Point,shard?:Point|null,shardTaken?:boolean,phase:string,tick:number,wave:number,spawnAt:number,progress:number,cache:boolean,loot:number[],
 player:Point&Kit&{hp:number,max:number,regenAt?:number,heavy:boolean,yaw:number,move:number,ready:number[],inv:number,hurt:number,chain?:number,chainAt?:number,heat?:number,heatAt?:number},enemies:Body[],
 shots?:(Point&{id:number,vx:number,vz:number,end?:number,r?:number})[],
 events:(Point&{id?:number,kind:string,radius:number,start:number,end:number,from:number[]|null,step?:number,yaw?:number,half?:number,hit?:boolean})[]}

const pi=Math.PI,cyan=0x48eaff,amber=0xff9249,pink=0xff3d74
const colors:Record<string,number>={blue:0x258aff,orange:0xfe692d,purple:0xa559ff,red:0xef3550,green:0x12d898}
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const smooth=(a:number)=>{a=Math.max(0,Math.min(1,a));return a*a*(3-2*a)}
/** What the page that hosts the outpost knows: its renderer (the effect kit is made for it), the
 *  stored graphics preset, whether a wingmate lands too, and how to give way to whatever else is
 *  on this thread (slices.ts). */
export type Host={renderer:T.WebGPURenderer,quality?:string,wing?:boolean,pause?:Pause,
 /** A desktop-class window when the world is built (ground-desk.js): the sun's shadow map is sized for its longer view. */
 desk?:boolean}
/** What only a desktop-class window passes to a frame: its camera framing, and the aim to draw the reticle for. */
export type Desk={framing:Framing|null,aim:AimView|null}
export type Outpost=Awaited<ReturnType<typeof buildOutpost>>
// Built a piece at a time: a host warms this world while its own game is still on screen, and the
// whole of it in one task was a 300 ms frame there. What is built, and in which order (the seeded
// placement depends on it), is the same as when it was built in one go.
export async function buildOutpost(shadows:boolean,compact:boolean,ultra:boolean,hdr:boolean,livery:Livery|null|undefined,host:Host){
 const pause=host.pause??slicer()
 // The effect kit's sheet is painted off this thread while the terrain is built on it.
 const touch=matchMedia('(hover: none) and (pointer: coarse)').matches
 const fxTier=tierFor(compact?'saver':ultra?'ultra':shadows?'high':host.quality==='auto'?'auto':'balanced',touch),fxSaver=tierFor('saver',touch)
 const fxSheet=paintAtlasAside(fxTier)
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.1,140)
 if(hdr&&!compact){scene.environment=radiance(skyArt.sun);scene.environmentIntensity=.46}
 const terrain=new T.Group(),sky=new T.Group(),pilot=new T.Group(),ship=new T.Group()
 scene.add(terrain,sky,pilot,ship,camera)
 await pause('scene',true)
 const follow=followPilot(),backdrop=await relaySky(scene,pause)
 await pause('relay sky')
 const mist=new T.Color(skyArt.mist)
 const fog=new T.FogExp2(skyArt.fog,skyArt.density)
 scene.background=new T.Color(skyArt.sky);scene.fog=fog
 scene.add(new T.HemisphereLight(skyArt.ambient,skyArt.ground,.87))
 const sun=new T.DirectionalLight(skyArt.sun,3.25),rim=new T.DirectionalLight(skyArt.rim,1.65)
 sun.position.set(-9,10,-8);rim.position.set(4,3,8);scene.add(sun,rim)
 if(shadows){
  sun.castShadow=true
  const reach=sunShadow(!!host.desk,ultra)
  sun.shadow.mapSize.setScalar(reach.size)
  Object.assign(sun.shadow.camera,{near:.5,far:65,left:-reach.across,right:reach.across,bottom:-reach.along,top:reach.along})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=.035;sun.shadow.bias=-.00025
  scene.add(sun.target)
 }
 let seed=map.seed
 const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const box=new T.BoxGeometry(),rounded=new RoundedBoxGeometry(1,1,1,1,.18),ball=new T.SphereGeometry(1,16,12)
 const drum=new T.CylinderGeometry(.5,.5,1,12),rock=new T.DodecahedronGeometry(1,0)
 // One unit quad for every contact shadow, health bar and ground mark.
 const flat=new T.PlaneGeometry()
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
 const pen=glowCanvas.getContext('2d',CPU_CANVAS)!,fade=pen.createRadialGradient(64,64,1,64,64,64)
 fade.addColorStop(0,'white');fade.addColorStop(.45,'#ffffff48');fade.addColorStop(1,'#ffffff00');pen.fillStyle=fade;pen.fillRect(0,0,128,128)
 const glowTex=new T.CanvasTexture(glowCanvas)
 function glow(parent:T.Object3D,x:number,y:number,z:number,r:number,c:number){
  const o=new T.Sprite(new T.SpriteMaterial({color:c,map:glowTex,transparent:true,opacity:.55,depthWrite:false,blending:T.AdditiveBlending}))
  o.position.set(x,y,z);o.scale.set(r,r,1);parent.add(o);return o
 }
 const shadow=new T.MeshBasicMaterial({color:0x010412,transparent:true,opacity:.98,map:glowTex,depthWrite:false})
 function shade(parent:T.Object3D,x:number,z:number,w:number,h:number){
  const o=part(parent,flat,shadow,x,.063,z,w,h,1);o.rotation.x=-pi/2;return o
 }
 // The north end of one continuous UV layout lines up with the buried relay.
 const deckTint=map.id==='rime-3'?0x8acffe:map.id==='cinder-7'?0xff9461:0xd5d4cb
 const floor=compact?new T.MeshBasicMaterial({color:deckTint}):new T.MeshStandardMaterial({color:map.id==='kestrel-9'?0xffffff:deckTint,metalness:.17,roughness:.68})
 // Extend the apron toward the tracking camera without changing the seeded
 // arena, its UV scale or the sequence used to place the surrounding rocks.
 const bed=new T.PlaneGeometry(40,74,compact?30:60,compact?74:148).translate(0,-12,0)
 const ground=bed.getAttribute('position')
 for(let i=0;i<ground.count;i++){
  const x=ground.getX(i),z=ground.getY(i)
  bed.attributes.uv.setY(i,(z+25)/50)
  if(z< -25){
   const spread=x*(1+(-25-z)*.052)
   ground.setX(i,spread)
   bed.attributes.uv.setX(i,.5+spread/40)
  }
  const ridge=Math.max(0,Math.abs(x)-17.5)
  ground.setZ(i,-.043+.035*Math.sin(x*2.9+z)*Math.cos(z*2.5)+ridge*ridge*(.031+(z< -25?.5:rnd())*.06))
 }
 bed.computeVertexNormals()
 const surface=new T.Mesh(bed,floor)
 surface.rotation.x=-pi/2;surface.receiveShadow=shadows
 // A second, deeply recessed shelf keeps the horizon continuous in the
 // banking shot, including ultrawide layouts and the north end of the arena.
 const shelf=part(terrain,new T.PlaneGeometry(176,164),new T.MeshStandardMaterial({color:0x4f555d,roughness:1}),0,-3,-19)
 shelf.rotation.x=-pi/2
 terrain.add(surface)
 await pause('deck')
 const basalt=compact?new T.MeshBasicMaterial({vertexColors:true}):new T.MeshStandardMaterial({vertexColors:true,roughness:.79,metalness:.16})
 const sectors=new Map<number,T.Group>()
 const pool=new Map<string,{geo:T.BufferGeometry,m:T.Material,matrices:T.Matrix4[]}>()
 function instance(geo:T.BufferGeometry,m:T.Material|number,x:number,y:number,z:number,a:number,b:number,c:number,ry=0,rz=0){
  m=typeof m==='number'?mat(m):m
  const k=geo.uuid+m.uuid
  if(!pool.has(k))pool.set(k,{geo,m,matrices:[]})
  pool.get(k)!.matrices.push(new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(0,ry,rz)),V(a,b,c)))
 }
 const dark=0x26252a,steel=0x494849,oxide=0x73422d
 function batch(container:T.Group){
  for(const {geo,m,matrices} of pool.values()){
   const o=new T.InstancedMesh(geo,m,matrices.length);matrices.forEach((matrix,i)=>o.setMatrixAt(i,matrix));o.computeBoundingSphere();container.add(o)
  }
  pool.clear()
 }
 for(const z of map.chunks){
  const chunk=new T.Group();sectors.set(z,chunk);terrain.add(chunk)
  const rockfall=new Forge(compact)
  for(const side of [-1,1]){
   for(let j=0;j<28;j++){
    const x=side*(18.7+rnd()*4),r=.22+rnd()*1.12
    rockfall.shard(j%2?0x343335:0x20252a,[x,.06,z+rnd()*10-5],[r,r*(.36+rnd()*.65),r*.78],rnd()*2)
   }
   for(let j=0;j<20;j++){
    const x=side*(16.7+rnd()*3),v=z+rnd()*10-5
    for(let k=0;k<6;k++){
     rockfall.link(k%2?0x9a7443:0x665232,[x,.02,v],[x+rnd()*.48-.24,.06+rnd()*.54,v+rnd()*.36-.18],.023,0)
    }
   }
  }
  for(let j=0;j<34;j++){
   const x=(rnd()-.5)*26,r=.03+rnd()**4*.113
   rockfall.oval(j%2?0x48403a:0x222529,[x,.008,z+rnd()*10-5],[r,r*.61,r*.93],rnd()*pi,rnd())
  }
  rockfall.build(chunk,basalt)
  await pause('rockfall')
 }
 // Broken basalt shelf around the refinery. Keep the central lane open.
 const ridge=new Forge(compact)
 for(let j=0;j<84;j++){
  const side=j%2?1:-1,wall=j<52
  const x=wall?side*(20.35+rnd()):rnd()*32-16
  const z=wall?rnd()*48-24:-23-rnd()
  const h=.95+rnd()**2*3.8
  ridge.shard(j%3?0xb59887:0x9a9fac,[x,.14,z],[1.4+rnd(),h,1.45+rnd()],rnd()*pi)
  if(j%4===0){
   const top=h+1.15,ice=map.id==='rime-3'
   ridge.link(0x485265,[x,0,z],[x,top,z],.46,.75)
   for(const y of [.61,.86,1]){
    ridge.hoop(0x66737d,[x,top*y,z],.397,.059,pi/2)
   }
   ridge.link(ice?0x7dedff:0xff7613,[x,top,z],[x,top+.23,z],.35,1,1,true)
   ridge.link(0x343b46,[x,top+.23,z],[x,top+.37,z],.44,.73)
   ridge.link(0x7488a3,[x,top+.36,z],[x,top+.81,z],.076,.22)
   glow(terrain,x,top+.09,z,2.2,ice?0x55baff:0xff6323)
  }
 }
 const stone=compact?new T.MeshBasicMaterial({vertexColors:true}):new T.MeshStandardMaterial({vertexColors:true,roughness:.92})
 await pause('ridge')
 const crags=ridge.build(terrain,stone)
 crags.castShadow=shadows
 await pause('crags')
 const skyline=caldera(terrain,map.id,compact)
 await pause('caldera')
 const cliffs=crags.geometry.getAttribute('position')
 const uv=[]
 for(let i=0;i<cliffs.count;i++){
  const x=cliffs.getX(i),y=cliffs.getY(i),z=cliffs.getZ(i)
  uv.push((x+z*.61+y*.1)*.121,(y+.46*z-.18*x)*.079)
 }
 crags.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 await pause('crag coordinates')
 // Vents and broken steam lines share the authoritative collision footprints.
 const refinery=new Forge(compact)
 const turbine=casting(iris,map.id==='rime-3'?0x2478af:0xb64822,map.id==='rime-3'?0x54deff:0xff833d)
 for(const [index,[x,z,r]] of map.obstacles.entries()){
  shade(terrain,x+.49,z+.56,5*r,4.8*r)
  shade(terrain,x,z,3.3*r,3.5*r)
  const height=.78+.155*(index%4)
  const stack=index%3!==1
  const tilt=(index%2?1:-1)*.21
  const outer=stack?r*.75:r*.42
  for(let j=0;j<9;j++){
   const angle=rnd()*pi*2
   const size=r*(.21+.3*rnd())
   refinery.shard(j%3?0x353439:0x574938,[x+Math.cos(angle)*r*.72,.15,z+Math.sin(angle)*r*.72],[size,.83*size,.89*size],angle)
  }
  for(let i=0;i<(stack?1:3);i++){
   const u=x+(stack?0:(i-1)*r*.55),v=z+(stack?0:Math.sin(i*3)*.3)
   const h=height+(stack?0:rnd()*.89)
   const end=u+tilt*h
   refinery.link(0x332e30,[u,0,v],[end,h,v],outer,1)
   for(let j=0;j<6;j++){
    const y=h*(.16+j*.154),radius=outer*(j===5?1.09:1.02)
    refinery.hoop(j%3?0x383b3e:0x926037,[u+tilt*y,y,v],radius,.059,pi/2)
   }
   refinery.mount(turbine,end,h,v,outer)
   for(let j=0;j<9;j++){
    const a=j*2*pi/9,dx=Math.cos(a)*outer,dz=Math.sin(a)*outer
    refinery.link(j%3?0x4f4a43:0x78634b,[u+dx,.1,v+dz],[end+dx,h,v+dz],.075,1)
   }
  }
  glow(terrain,x,height+.27,z,r*1.5,map.id==='rime-3'?0x50eaff:0xff6121).material.opacity=.26
  await pause('refinery')
 }
 turbine.dispose()
 const machined=compact?basalt:new T.MeshStandardMaterial({vertexColors:true,metalness:.52,roughness:.48,...finishMaps(2)})
 if(machined instanceof T.MeshStandardMaterial)machined.normalScale.setScalar(.3)
 const towers=refinery.build(terrain,machined);towers.castShadow=shadows;towers.receiveShadow=shadows
 batch(terrain)
 await pause('towers')
 const pad=map.extraction
 part(terrain,new T.CylinderGeometry(3.5,3.5,.09,96),dark,0,.004,17)
 terrain.add(padMarkings())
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
 for(const side of [-1,1])for(let i=0;i<3;i++)
  part(terrain,box,strip,side*1.78,.057,12.35+i*.35,.44,.021,.043)
 // The vents share one rim material: its colour is set each frame, so the change from warning
 // to flare never swaps in a material the renderer has not seen.
 const hazardRim=new T.MeshBasicMaterial({color:amber,toneMapped:false})
 const hazards=map.hazards.map(([x,z])=>{
  const m=ring(terrain,x,.082,z,1.6,.064,amber)
  m.material=hazardRim
  // A camera-facing flare intersects the deck and cuts off at a hard
  // horizontal seam. Project the heat onto the vent footprint instead.
  const heat=shade(terrain,x,z,4.4,4.4)
  const glow=shadow.clone()
  glow.color.setHex(0xff6531)
  heat.material=glow
  heat.material.blending=T.AdditiveBlending
  heat.material.opacity=.7
  return {rim:m,heat}
 })
 // Vent sparks share a single effect draw. Rise from the actual vents,
 // with a hotter burst as their warning changes to the active flare.
 const sparks=new T.InstancedBufferAttribute(new Float32Array(2*56*3),3).setUsage(T.DynamicDrawUsage)
 const embers=spray(sparks,glowTex,0xffa354,.117,.7)
 terrain.add(embers)
 const cache=new T.Group()
 cache.position.set(map.cache[0],.54,map.cache[1]);terrain.add(cache)
 const prism=new Forge()
 for(const side of [1,-1]){
  prism.link(0x8452bc,[0,0,0],[0,side*.57,0],.36,0)
  prism.hoop(0xba85ff,[0,side*.08,0],.35,.031,pi/2,true)
  for(let j=0;j<6;j++){
   const a=j*pi/3
   prism.link(0xe6d2ad,[Math.sin(a)*.39,0,Math.cos(a)*.39],[0,.62*side,0],.038)
  }
 }
 prism.build(cache,new T.MeshStandardMaterial({vertexColors:true,roughness:.38,metalness:.56}))
 const beacon=glow(terrain,map.cache[0],.75,map.cache[1],3,0x964bff)
 await pause('pad and vents')
 const fray=skirmish(terrain)
 await pause('skirmish marks')
 const floorArt=groundwork(terrain,glowTex)
 await pause('ground marks')
 const atmosphere=weather(terrain,map.id,compact)
 await pause('weather',true)
 // The effect kit (docs/abyss/EFFECT_KIT.md): every pool, its sheet and its lights are made here,
 // linked in the hidden ground pass (prepareGround) and only written to during play.
 const fx=createFx(T,host.renderer,terrain,{tier:fxTier,camera,plane:'xz',unit:1,effects:GROUND_EFFECTS,atlas:await fxSheet})
 // The cursor reticle and the landing shapes of every kit (ground-reticle.ts), made now and only moved in play.
 const reticle=groundReticle(terrain)
 // The kit keeps its lights in the scene and dark when idle, "so the light count never changes".
 // Inside the terrain they left the scene with it: the film hides the terrain for its orbit shots,
 // and every lit material in view (the hull, its engines) was then a different program, which the
 // renderer dropped and linked again at each crossing. That was the long frame in the middle of
 // the ascent. They hang from the scene itself; the terrain has no transform, so they stay put.
 for(const light of fx.group.children.filter(o=>(o as T.PointLight).isPointLight))scene.add(light)
 await pause('effect kit')
 const effects=groundFx(fx)
 await pause('ground effects')
 // Distortion reads the picture behind it and soft particles read its depth: both are built by
 // the hidden draw that follows the compile, not by the compile (see optics.ts, prepare).
 for(const name of fx.stats().soft?['fx distort','fx sprite']:['fx distort']){
  const batch=fx.group.getObjectByName(name)
  if(batch)batch.userData.drawOnly=true
 }
 // The kit's full-screen flash and vignette, drawn in the scene on one quad in front of the lens.
 // A page layer was tried first: the browser paints such a layer the first time it shows, and
 // that paint was a 60 to 80 ms stall in the middle of the fight.
 const uVeil=uniform(0),uFlash=uniform(0)
 const glareFinish=new T.MeshBasicNodeMaterial({transparent:true,depthTest:false,depthWrite:false,fog:false,toneMapped:false})
 const rimShade=smoothstep(.54,1.41,lensUV().sub(vec2(.5,.52)).mul(2).length()).mul(.85).mul(uVeil)
 const cover=float(1).sub(float(1).sub(rimShade).mul(float(1).sub(uFlash)))
 glareFinish.colorNode=mix(vec3(.008,.016,.047),vec3(1),uFlash.div(cover.max(.0001)).clamp())
 glareFinish.opacityNode=cover
 const glare=new T.Mesh(flat,glareFinish)
 glare.visible=false;glare.position.z=-.2;glare.renderOrder=1990;glare.frustumCulled=false;glare.name='fx screen'
 camera.add(glare)
 let fxLow=false,poseTime=0,shakeGain=1
 const armour=shadows?finishMaps(.84):undefined
 let wingmate:T.Group|undefined,wingStride:ReturnType<typeof createSuit>|undefined
 const stride=createSuit(pilot,'pilot',false,armour,livery||undefined)
 const cast=(root:T.Object3D)=>{
  if(shadows)root.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=true})
 }
 cast(pilot)
 await pause('pilot suit')
 const aura=ring(pilot,0,.12,0,.83,.041,cyan)
 const lamp=glow(pilot,0,1.53,-.64,.91,cyan)
 lamp.material.opacity=.47
 const flash=glow(pilot,.15,1.53,1.31,1.42,0x90fbff)
 const trail=glow(pilot,0,.19,-.25,2.05,0x55dfff)
 const recovery=new T.Group(),crystal=new T.Group()
 terrain.add(recovery,crystal)
 ring(recovery,0,.12,0,3,.056,cyan)
 const charge=ring(recovery,0,.13,0,2.82,.085,amber)
 const shardGem=part(crystal,new T.OctahedronGeometry(.48),neon(0xffd27c),0,0,0,.8,1.74,.8)
 glow(crystal,0,0,0,3.3,0xff9f30)
 ring(crystal,0,-.93,0,1.06,.062,amber)
 const marker=ring(terrain,0,.08,0,1,.035,amber)
 // Two chevrons in one draw. Their points turn at the next walkable corner.
 const arrows=new T.BufferGeometry()
 const chevrons:number[]=[]
 for(const d of [0,.54])for(const side of [-1,1]){
  const x=side*.46
  chevrons.push(0,0,d, x,0,d-.34, x,0,d-.57, 0,0,d, x,0,d-.57, 0,0,d-.23)
 }
 arrows.setAttribute('position',new T.Float32BufferAttribute(chevrons,3))
 arrows.computeVertexNormals()
 const guidance=part(terrain,arrows,new T.MeshBasicMaterial({side:T.DoubleSide,toneMapped:false}),0,.18,0)
 // Soft contact plus a projected silhouette under the same directional key.
 function grounding(parent:T.Group,radius:number) {
  shade(parent,0,0,3.1*radius,2.35*radius)
  if(!compact)for(const side of [-1,1])shade(parent,side*.19*radius,.02,.69*radius,1.05*radius)
  const cast=shade(parent,.67*radius,.6*radius,3.65*radius,1.55*radius)
  cast.rotation.order='YXZ'
  cast.rotation.y=-.73
 }
 const underfoot=new T.Group()
 terrain.add(underfoot)
 grounding(underfoot,1)
 let keeper:Awaited<ReturnType<typeof loadKeeper>>|null=null
 let closed=false
 const units=new Map<string,ReturnType<typeof enemy>>()
 const barBacking=new T.MeshBasicMaterial({color:0x160d22,transparent:true,opacity:.88,depthWrite:false})
 function enemy(kind:string){
  const group=new T.Group();terrain.add(group)
  const body=new T.Group();group.add(body)
  const boss=kind==='keeper',elite=kind==='elite'
  const walk=kind==='guard'||elite||boss&&map.id==='rime-3'?createSuit(body,boss?'marshal':elite?'elite':'guard',compact,armour):null
  const rig=boss?keeper:null
  if(rig)body.add(rig.root)
  // The wider roster has bodies of its own, in metres.
  const hostile=isRoster(kind)?createHostile(body,kind,compact,armour,glowTex):null
  const creature=walk||rig||hostile?null:createKeeper(body,boss,compact&&!boss,armour,map.id==='cinder-7')
  body.scale.setScalar(hostile?1:boss?1.01:elite?1.34:walk?.94:.5)
  if(map.id!=='kestrel-9'&&!hostile){
   const ice=map.id==='rime-3',tint=ice?0x53eeff:0xff972f
   const crest=new Forge(compact)
   for(const side of [-1,1]){
    if(boss&&ice){
     const root:[number,number,number]=[side*.36,1.61,-.11]
     crest.oval(0x435599,root,[.31,.26,.31])
     for(let j=0;j<3;j++){
      const x=side*(.75+j*.39),y=2.94-j*.33
      crest.link(0x608cc9,root,[x,y,-.32],.18,.06,.78)
      crest.link(tint,[root[0],1.7,.02],[x,y,-.32],.028,.1,1,true)
     }
     crest.hoop(tint,[side*.55,1.87,-.12],.24,.025,.5,true)
     continue
    }
    const h=boss?1.6:walk?1.54:1.24
    // Recessed luminous channels follow the edge of each layered vane.
    for(let j=0;j<3;j++){
     const x=side*((boss?1.64:.61)-j*.063),y=h+(ice?.38:.15)-j*.147
     const slope=side*(ice?.6:.97)
     crest.plate(0x112335,[x,y,-.07],[.124,.348,.23],-slope,.23)
     crest.plate(ice?0x538db6:0xb44128,[x,y,.127],[.111,.318,.105],-slope,.23)
     crest.plate(tint,[x,y,.23],[.021,.22,.028],-slope,.23,true)
    }
   }
   crest.build(body,basalt)
   if(boss)body.scale.set(ice?1.7:1.13,ice?1.8:.85,1)
  }
  cast(body)
  grounding(group,boss?2.75:elite?1.33:kind==='swarmling'||kind==='sapper'?.5:1)
  // The roster's eye is its accent colour, small and at its own head.
  const eye:Record<string,[number,number,number]>={shieldbearer:[1.8,.3,.7],lobber:[2.3,.4,1],stalker:[.86,1.15,.6],swarmling:[.4,.4,.5],sapper:[1.45,.3,.01],warder:[2.7,0,1.5]}
  const lens=hostile?glow(body,0,eye[kind][0],eye[kind][1],eye[kind][2],ROSTER_ACCENT[kind]):glow(body,0,walk?1.94:1.8,walk?.28:1.45,walk?.86:2.34,0xff5925)
  const bar=new T.Group()
  group.add(bar);bar.position.set(0,hostile?ROSTER_HEIGHT[kind]:elite?3.42:2.57,0)
  part(bar,flat,barBacking,0,0,0,1.06,.106,1)
  // Its own material: the bar changes colour in the second phase without a material swap.
  const fill=part(bar,flat,new T.MeshBasicMaterial({color:pink,toneMapped:false}),0,0,.012,1,.049,1) as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>
  bar.visible=!boss
  const attack=rig?{field:keeperField(group),track:strikeTracker()}:null
  return {group,body,bar,fill,walk,creature,lens,rig,attack,boss,hostile}
 }
 // Every hostile this world can field at once is built before the landing and kept hidden: a wave
 // that spawns, and the two guards the Keeper calls in its second phase, only become visible.
 const roster:Record<string,number>={guard:2}
 for(const wave of wavesFor(Number(new URLSearchParams(location.search).get('stage'))||1) as [string,number,number][][]){
  const n:Record<string,number>={}
  for(const [type] of wave){n[type]=(n[type]||0)+1;roster[type]=Math.max(roster[type]||0,n[type])}
 }
 async function muster(wait:boolean){
  for(const [type,count] of Object.entries(roster))for(let i=1;i<=count;i++){
   // The refinery's Keeper is the streamed relay; it joins when its file arrives (preload).
   if(closed||units.has(type+i)||(type==='keeper'&&map.id==='kestrel-9'&&!keeperMissing))continue
   const unit=enemy(type)
   unit.group.visible=false
   units.set(type+i,unit)
   // Each one is a few milliseconds of mesh building: let the page on screen draw between them.
   if(wait)await pause('hostile '+type,true)
  }
 }
 let keeperMissing=false
 const xyz=[]
 for(let i=0;i<300;i++)xyz.push(rnd()*38-19,rnd()*6,rnd()*48-24)
 const haze=spray(new T.InstancedBufferAttribute(new Float32Array(xyz),3),glowTex,0xffdeb1,.084,.43)
 terrain.add(haze)
 const dock=new T.Group()
 ship.add(dock)
 let gear:ReturnType<typeof undercarriage>|undefined,burn:ReturnType<typeof drives>|undefined
 let closeModel:T.Group|undefined
 const contacts=new T.Group()
 terrain.add(contacts)
 const shadowShip=shade(terrain,0,17,10,9)
 shadowShip.material=shadow.clone()
 const detail=new T.Group()
 detail.visible=sky.visible=false
 ship.add(detail)
 let shot:Awaited<ReturnType<typeof createDescent>>|undefined
 let model:T.Group|undefined,showing=false,obscured=false,keeperBlend=0,previousTime=0,settled=1
 // The hull has two finishes, solid and see-through, both linked in the hidden ground pass.
 // Changing one material in place (transparent, depth write) rebuilt every hull pipeline in
 // the frame the pilot first stood under the ship: the frame play begins in.
 const hullSkins:[T.Mesh,T.Material,T.Material][]=[]
 const skinHull=(root:T.Object3D)=>{
  const made=new Map<T.Material,T.Material>()
  root.traverse(o=>{
   if(!(o instanceof T.Mesh)||Array.isArray(o.material))return
   const solid=o.material as T.Material
   let faded=made.get(solid)
   if(!faded){
    // The cutout hull discards alpha below .45. Scale its mask with
    // opacity so an obstructing hull becomes translucent, never invisible.
    faded=solid.clone()
    faded.transparent=true;faded.opacity=.21;faded.alphaTest=solid.alphaTest*.21;faded.depthWrite=false
    made.set(solid,faded)
   }
   hullSkins.push([o,solid,faded])
  })
 }
 const fadeHull=(value:boolean)=>{
  if(obscured===value||!model)return
  obscured=value
  for(const [mesh,solid,faded] of hullSkins)mesh.material=value?faded:solid
 }
 // Auto can cross into the compact tier AFTER the desktop world loads.
 // Retain the authored meshes, colour maps, vertex lighting and actors.
 // Swap only the static landscape shaders at the budget boundary.
 const variants:{mesh:T.Mesh,lit:T.Material,baked:T.Material}[]=[]
 let reduced=false
 function terrainTier(low:boolean){
  if(low===reduced)return
  reduced=low
  for(const v of variants)v.mesh.material=low?v.baked:v.lit
 }
 function prepareTerrain(){
  if(compact)return
  const baked=new Map<T.Material,T.MeshBasicMaterial>()
  for(const material of [floor,stone,basalt,machined,shelf.material]){
   if(!(material instanceof T.MeshStandardMaterial))continue
   const flat=new T.MeshBasicMaterial({color:material===floor?deckTint:material.color,
    map:material.map,vertexColors:material.vertexColors})
   baked.set(material,flat)
  }
  terrain.traverse(o=>{
   if(o instanceof T.Mesh&&baked.has(o.material))
    variants.push({mesh:o,lit:o.material,baked:baked.get(o.material)!})
  })
 }
 async function preload(n:number,tint:string,low:boolean,cinematic=true){
  // Stream concurrently with the deck. A late transfer must never stall
  // the first wave or replace a visible boss during an attack.
  let pending:Promise<void>|undefined
  if(map.id==='kestrel-9'){
   pending=loadKeeper(low||matchMedia('(pointer:coarse)').matches).then(asset=>{
    if(closed||units.has('keeper1')){
     asset.dispose();disposeTree(asset.root)
     return
    }
    keeper=asset
    const unit=enemy('keeper')
    unit.group.visible=false
    units.set('keeper1',unit)
   }).catch(error=>{
    console.warn('Relay unavailable, retaining legacy Keeper',error)
    keeperMissing=true
    return muster(false)
   })
  }
  const loader=new T.TextureLoader()
  // The deck's picture a second time, as a bitmap, for the canvas the deck art is painted in
  // (apron.ts): decoded from the cached file, off this thread.
  const [texture,rockMap,deckArt]=await Promise.all([
   loader.loadAsync(skyArt.deck),
   low?null:loader.loadAsync(strataURL).catch(()=>null),
   typeof createImageBitmap==='function'?fetch(skyArt.deck).then(file=>file.blob()).then(blob=>createImageBitmap(blob)).catch(()=>null):null
  ])
  await pause('textures')
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=low?1:4
  const grain=rockMap??texture.clone()
  grain.colorSpace=T.SRGBColorSpace
  grain.wrapS=grain.wrapT=T.MirroredRepeatWrapping
  grain.anisotropy=1
  grain.needsUpdate=true
  const bedrock=texture.clone()
  bedrock.wrapS=bedrock.wrapT=T.RepeatWrapping
  bedrock.repeat.set(6,4);bedrock.needsUpdate=true
  ;(shelf.material as T.MeshStandardMaterial).map=bedrock
  skyline.material.map=grain
  skyline.material.needsUpdate=true
  stone.map=grain
  if(stone instanceof T.MeshStandardMaterial){stone.bumpMap=low?null:grain;stone.bumpScale=.15}
  stone.needsUpdate=true
  texture.wrapS=texture.wrapT=T.MirroredRepeatWrapping
  floor.map=serviceDeck(texture,deckArt)
  deckArt?.close()
  if(floor instanceof T.MeshStandardMaterial){Object.assign(floor,finishMaps(6));floor.normalScale.setScalar(.28)
   floor.roughness=map.id==='rime-3'?.54:.81;floor.metalness=.24}
  texture.dispose()
  floor.needsUpdate=true
  await pause('deck art',true)
  prepareTerrain()
  await pause('terrain variants')
  await muster(true)
  if(host.wing)wingman()
  await pause('wingmate')
  if(!Object.hasOwn(colors,tint))throw Error('Missing hull finish')
  const paint=colors[tint]
  // Never substitute a generic ship when one of the 15 flight meshes is missing.
  // A failed load uses the recoverable error path and keeps the pilot's checkpoint.
  const selected=await selectedHull(n,tint,low,pause)
  model=selected?.group??await hull(n,paint,low).catch(()=>hull(n,paint,!low))
  await pause('hull',true)
  model.name='Hull '+n+' / '+tint
  ship.add(model);cast(model)
  if(!selected)polish(model,n)
  skinHull(model)
  await pause('hull finishes')
  const axis=selected?.mounts.span??[1.14,1.95,2.48][n-1]
  gear=undercarriage(dock,axis)
  burn=drives(dock,n,glowTex,low,selected?.mounts)
  await pause('gear and drives')
  const spread=axis*.87*.72
  for(const side of [-1,1])shade(contacts,side*spread,1.44,1.2,1.44)
  shade(contacts,0,-1.06,1.12,1.36)
  // With no approach pass, even a local worker can lose the race against
  // the first prepare(). Never make a slow optional asset a loading gate.
  if(!cinematic&&pending&&!keeper){
   await Promise.race([pending,new Promise<void>(resolve=>setTimeout(resolve,350))])
  }
  if(cinematic){
   // A missing optional art asset must not strand an active expedition.
   const hero=low&&!selected?await hull(n,paint).catch(()=>null):model
   if(!hero)return
   if(hero!==model){closeModel=hero;detail.add(hero);polish(hero,n)}
   const rig=await createDescent(sky,detail,camera,axis,glowTex,pause).catch(()=>null)
   if(!rig)return
   shot=rig
  }
 }
 function draw(g:Frame,aspect:number,t:number,motion:boolean,cinema:number|null,outbound:boolean,tier:number,skip=false,view?:View,desk?:Desk|null){
  const p=g.player,film=cinema!==null&&!!shot
  // The desktop framing applies to the third-person view in a landscape window; everything else is the phone's.
  const lens=desk?.framing&&aspect>=.9?desk.framing:null
  terrainTier(tier===0&&!film)
  const k=film?(outbound?1-cinema!:cinema!):1
  const entry=smooth((k-.46)/.36),descent=smooth((k-.46)/.43)
  const chase=!!view&&!film
  const dt=Math.min(.15,Math.max(0,t-previousTime));previousTime=t
  // Effects first: they read the frame, and the camera below reads their shake and zoom.
  if((tier===0)!==fxLow){fxLow=tier===0;fx.setTier(fxLow?fxSaver:fxTier)}
  effects.update(g,dt,motion)
  // Hit-stop holds poses for a tick or two. The simulation, the camera and the effects run on.
  if(!(effects.hitStop>0))poseTime+=dt
  const pt=poseTime
  settled=film&&!outbound&&motion?0:Math.min(1,settled+dt*1.25)
  const fov=((aspect<.9?46:39)+(chase?smooth(settled)*(lens?lens.fov-39:aspect<.9?18:16):0))*(1-(motion?fx.camera.zoom:0))
  if(camera.aspect!==aspect||camera.fov!==fov||camera.far!==(film?900:140)){
   camera.far=film?900:140
   camera.aspect=aspect;camera.fov=fov
   camera.updateProjectionMatrix()
  }
  pilot.position.set(p.x,0,p.z);pilot.rotation.y=p.yaw
  const evadeTicks=p.ready[1]-g.tick-39
  const dodge=motion&&evadeTicks>0?Math.sin(pi*Math.min(1,evadeTicks/12)):0
  const hurt=motion?Math.min(1,Math.max(0,p.hurt-g.tick)/8):0
  stride(pt,p.move,Math.max(0,(p.ready[0]-g.tick-4)/5),p.heavy,dodge,hurt,motion)
  flash.material.opacity=motion?Math.max(0,(p.ready[0]-g.tick-5)/4):0
  flash.visible=flash.material.opacity>0
  trail.visible=p.ready[1]-g.tick>39&&motion
  if(trail.visible)trail.scale.set(1.1,2.7,1)
  underfoot.position.copy(pilot.position);underfoot.visible=!film
  aura.visible=g.tick<p.inv
  if(g.ally&&!wingmate)wingman()
  if(wingmate){
   wingmate.visible=!!g.ally&&!film
   if(g.ally){
    wingmate.position.set(g.ally.x,0,g.ally.z);wingmate.rotation.y=g.ally.yaw
    wingStride?.(pt,g.ally.move,0,false,0,0,motion)
   }
  }
  pilot.visible=k>.91&&(!film||!outbound);pilot.scale.setScalar(1.09)
  const dist=aspect<.9?Math.min(1.52,.86/aspect):1
  const keeper=g.enemies.find(o=>o.type==='keeper')
  keeperBlend+=((keeper?1:0)-keeperBlend)*(motion?1-Math.exp(-dt*3.4):1)
  // Keep the Keeper in the safe band under the title as it approaches.
  // When it is far north of the pilot, widen the view along the lane.
  const ahead=keeper?Math.min(1,Math.max(0,(p.z-keeper.z-3.5)/4)):0
  const aim=V(p.x*.92,0,p.z-1.85-keeperBlend*(1.04+.98*ahead))
  const pos=aim.clone().add(V(2.4*dist,13.68*dist,10.6*dist).multiplyScalar(1+keeperBlend*(.116+.09*ahead)))
  const d=g.defeat,age=d?g.tick-d.tick:Infinity,site=g.pad||pad
  if(view&&chase){
   const overhead=!d?1-smooth(settled):motion?smooth((age-41)/36):1
   const tacticalAim=aim.clone(),tacticalPos=pos.clone()
   follow(aim,pos,g,view,aspect,dt,keeperBlend,motion,lens)
   aim.lerp(tacticalAim,overhead);pos.lerp(tacticalPos,overhead)
  }
  const focus=d&&motion&&!skip&&!film?smooth(age/13)*(1-smooth((age-38)/22)):0
  const arrived=!film&&motion&&!skip?smooth((age-51)/45):1
  if(d&&focus){
   const center=V(d.x,1.1,d.z)
   pos.lerp(center.clone().add(V(4.4-age*.068,4.7,7.9).multiplyScalar(dist)),focus)
   aim.lerp(center,focus)
  }
  if(d&&age>51&&age<107&&!film&&motion&&!skip){
   const look=smooth((age-51)/21)*(1-smooth((age-76)/31))*.69
   const gaze=V(site.x,1.8,site.z)
   aim.lerp(gaze,look);pos.lerp(gaze.clone().add(V(-6,10,12).multiplyScalar(dist)),look)
  }
  if(g.phase==='return'&&!film&&age>=96){
   // Frame the boarding circle and the pilot together as the camera settles.
   const approach=smooth(1-Math.hypot(p.x-site.x,p.z-site.z)/9)
   aim.z+=approach*2.35;pos.z+=approach*2.35
  }
  // Freeze on the authoritative failure, clear of the shoulder camera,
  // hull and perimeter. Leave space for the recovery actions.
  if(g.phase==='failed'&&!film){
   const wide=aspect>=1.2
   const shift=wide?Math.min(3.4,aspect*1.75):0
   aim.set(p.x+shift,1.1,p.z-(wide?.3:3))
   pos.set(p.x+shift,6.5,p.z+6.4)
  }
  const compression=film&&!outbound?.045*Math.exp(-(((k-.89)*45)**2)):0
  const lift=1-descent,launch=outbound?lift*lift:0
  const altitude=1.2+lift*(outbound?10:8.6)-compression
  // Approach nose first, level off over the gear, then lift vertically
  // before accelerating away from the actual recovery pad.
  ship.position.set(site.x-.62*(1-entry)-1.3*(1-arrived),altitude+12*(1-arrived),
    site.z+(outbound?-14*launch:9*lift*lift)+6*(1-arrived)**2)
  ship.rotation.set(outbound?.38*launch:.09*Math.sin(pi*descent)-.12*lift,-.08*(1-entry),-.09*(1-entry)-.08*(1-arrived),'YXZ')
  ship.scale.setScalar(aspect<.9?.52:.72)
  ship.visible=film||(d?age>=51:!keeper&&(p.z>1||aspect<.9))
  recovery.visible=!film&&!!d&&age>=51
  if(recovery.visible){
   recovery.position.set(site.x,0,site.z)
   charge.scale.setScalar(g.progress?1-g.progress/105:1)
  }
  crystal.visible=!!g.shard&&age>=46&&!film
  if(crystal.visible){
   crystal.position.set(g.shard!.x,1.14,g.shard!.z)
   shardGem.rotation.y=motion?t*2.7:0
   shardGem.position.y=motion?.17*Math.sin(t*3.7):0
  }
  shadowShip.visible=ship.visible&&k>.6
  shadowShip.position.set(ship.position.x,.084,ship.position.z)
  const separation=Math.max(0,ship.position.y-.65)
  shadowShip.scale.set(10+separation*.45,9+separation*.38,1)
  ;(shadowShip.material as T.MeshBasicMaterial).opacity=.91/(1+.24*separation)
  const vx=pos.x-p.x,vz=pos.z-p.z
  const u=Math.max(0,Math.min(1,((site.x-p.x)*vx+(site.z-p.z)*vz)/Math.max(.1,vx*vx+vz*vz)))
  const behind=chase&&!d&&Math.hypot(site.x-p.x-u*vx,site.z-p.z-u*vz)<3.6
  const walkingUnder=!film&&Math.abs(p.x-site.x)<3.45&&p.z>site.z-3.75&&p.z<site.z+2.75
  fadeHull(!g.progress&&(behind||walkingUnder))
  detail.visible=(film||arrived<1&&age>=51)&&!!shot
  if(model)model.visible=!closeModel||!detail.visible
  dock.visible=!obscured
  const leg=film?k:.57+.43*arrived
  if(gear){gear.visible=leg>.54;gear.scale.y=T.MathUtils.smoothstep(leg,.54,.78)}
  contacts.visible=ship.visible&&altitude<1.6&&arrived>.96
  if(contacts.visible)contacts.position.set(ship.position.x,.035,ship.position.z)
  if(ship.visible&&dock.visible)burn?.(film?1-smooth((k-.38)/.39):.35*(1-arrived),t)
  sky.visible=false;terrain.visible=k>=.475
  fog.density=k<.475?0:.015+.041*(1-entry)
  fog.color.setHex(0x102324).lerp(mist,k<.475?0:1-entry)
  sun.color.setHex(k<.475?0xffcea0:0xffe3c5)
  sun.intensity=k<.475?5.4:3.25
  rim.intensity=k<.475?2.55:1.65
  skyline.visible=shelf.visible=chase||film||Math.abs(p.x)>5||p.z< -9||aspect>2.25
  if(shadows){
   // Move the sun and its target together. The lighting direction stays fixed.
   sun.target.position.set(0,0,Math.round(p.z*4)/4)
   sun.position.copy(sun.target.position).add(V(-18,20,-16))
  }
  if(film){
   const track=smooth((k-.48)/.45),settle=smooth((k-.78)/.22)
   const view=Math.max(1.12,Math.min(2.65,(.88+.11*(1-track))/aspect))
   const angle=.56-track*.48
   const close=ship.position.clone().add(V(Math.sin(angle)*11,6.4+track*2.6,Math.cos(angle)*11).multiplyScalar(view))
   pos.lerp(close,1-settle)
   aim.lerp(ship.position.clone().add(V(0,-1.2*(1-track),-.65)),1-settle)
  }
  backdrop(chase,pos)
  if(chase){
   fog.color.setHex(map.id==='kestrel-9'?0x716480:skyArt.fog);fog.density=(map.id==='rime-3'?.015:.013)*(lens?lens.fog:1)
   sun.color.setHex(map.id==='kestrel-9'?0xffcb98:skyArt.sun)
   // Warm glancing light separates metal from the cold ground.
   rim.color.setHex(map.id==='cinder-7'?0x71caff:0xffcd96)
   rim.intensity=2.56
  }else rim.color.setHex(skyArt.rim)
  camera.position.copy(pos);camera.lookAt(aim)
  // The kit's shake, in the camera's own frame: a hand's width at most, and none in calm mode
  // (the reduced variants ask for none).
  // `shakeGain` is the pilot's Screen shake setting (setShake, below): 1 is all of it.
  const jolt=fx.camera
  if(motion&&jolt.trauma>0&&!film&&shakeGain>0){camera.translateX(jolt.x*.14*shakeGain);camera.translateY(jolt.y*.1*shakeGain);camera.rotateZ(jolt.roll*.012*shakeGain)}
  uVeil.value=film?0:fx.screen.vignette;uFlash.value=film?0:fx.screen.flash
  glare.visible=uVeil.value>.004||uFlash.value>.004
  if(glare.visible){const h=.42*Math.tan(camera.fov*Math.PI/360);glare.scale.set(h*aspect,h,1)}
  if(shot&&(film||showing||d&&age>=51&&age<=100))shot(film?k:.57+.43*arrived,t,aspect,film&&outbound)
  showing=film
  for(const [z,group] of sectors)group.visible=chase||Math.abs(z-p.z)<(film?65:tier===0&&aspect>=.9?13:17)
  haze.visible=tier>0&&motion;haze.position.x=Math.sin(t*.31)*1.7
  cache.visible=beacon.visible=!g.cache;cache.rotation.y=t;cache.position.y=.86+.074*Math.sin(t*2)
  embers.visible=tier>0&&motion&&!film&&!d
  if(embers.visible){
   const heat=g.tick%135>96?1:.38
   embers.material.opacity=.45+.5*heat
   for(let i=0;i<sparks.count;i++){
    const [x,z]=map.hazards[i%map.hazards.length]
    const age=(i*.61803+t*(.64+.04*(i%10)))%1,angle=i*2.39996+t*.21
    const r=(i%14)*.09+.35*age
    sparks.setXYZ(i,x+Math.cos(angle)*r+age*.39,.12+age*heat*(1.45+.42*(i%6)),z+Math.sin(angle)*r)
   }
   sparks.needsUpdate=true
  }
  // Match the 1.6 m radius and 111–134 active ticks in expedition-sim.
  // Only the intensity changes. A vent never appears wider than its hit area.
  hazardRim.color.setHex(g.tick%135>=111?pink:amber)
  for(const {rim,heat} of hazards){
   const cycle=g.tick%135
   rim.visible=heat.visible=!d
   heat.material.opacity=cycle>=111?.93:cycle>96?.57:.32
  }
  const route=g.phase==='return'?walkingRoute(p,g.shard||site):null
  const target:Point=route?.next||g.enemies[0]||p
  const dx=target.x-p.x,dz=target.z-p.z,L=Math.max(.1,Math.hypot(dx,dz))
  marker.visible=!film&&!route&&L>5
  guidance.visible=!film&&age>=60&&!!route&&route.length>(g.shard?1.85:3)
  if(guidance.visible){
   const reach=Math.min(1,(2.35+(motion?.16*Math.sin(t*5):0))/L)
   guidance.position.set(p.x+dx*reach,.18,p.z+dz*reach)
   guidance.rotation.y=Math.atan2(dx,dz)
   ;(guidance.material as T.MeshBasicMaterial).color.setHex(g.shard?0xffce68:0x60ffff)
  }
  const reach=Math.min(1,2.25/L)
  marker.position.set(p.x+dx*reach,.15,p.z+dz*reach);marker.scale.setScalar(.32)
  for(const r of units.values())r.group.visible=false
  const counts:Record<string,number>={}
  for(const e of g.enemies){
   counts[e.type]=(counts[e.type]||0)+1;const key=e.type+counts[e.type];if(!units.has(key))units.set(key,enemy(e.type))
   const u=units.get(key)!;u.group.visible=true;u.group.position.set(e.x,0,e.z)
   // A shieldbearer turns at its own pace: its shield faces where the rules say, not at the pilot.
   u.body.rotation.y=e.type==='shieldbearer'&&e.yaw!==undefined?e.yaw:Math.atan2(p.x-e.x,p.z-e.z)
   u.body.position.y=u.rig?0:e.hit>g.tick?.04:u.walk||u.hostile?0:.16*Math.sin(pt*3+e.id)
   // A stalker leaves the deck for the six ticks of its pounce.
   if(e.warn?.kind==='pounce'&&e.warn.at-g.tick<=6)u.body.position.y+=1.1*Math.sin(Math.PI*Math.min(1,Math.max(0,1-(e.warn.at-g.tick)/6)))
   u.hostile?.pose(pt,e,g.tick,motion,dt)
   u.bar.visible=!u.boss&&!(u.hostile?.cloaked)
   // A leaping elite leaves the deck for the last eight ticks of its wind-up.
   if(e.warn?.kind==='leap'&&e.warn.at-g.tick<=8)u.body.position.y+=2.4*Math.sin(Math.PI*Math.min(1,Math.max(0,1-(e.warn.at-g.tick)/8)))
   else if(e.warn?.kind==='leap'||e.warn?.kind==='charge')u.body.position.y-=.12
   const impact=Math.max(0,(e.hit-g.tick)/4)
   u.body.rotation.z=motion?impact*.11:0;u.body.rotation.x=motion&&!u.rig?-impact*.14:0
   const strike=u.attack?.track(g.tick,e,g.events)
   if(u.rig){
    u.rig.animate(pt,g.tick,e,e.phase,e.warn?e.warn.at-g.tick:0,strike?g.tick-strike.at:-1,motion?impact:0,0,motion)
   }
   u.walk?.(pt+e.id*.42,e.warn?0:1,e.warn?1:0,false,0,0,motion)
   u.creature?.(pt,e.phase,e.warn?e.warn.at-g.tick:0,motion)
   u.lens.material.opacity=e.warn?1:.67
   const proximity=chase?Math.min(1,Math.hypot(e.x-p.x,e.z-p.z)/5):1
   u.bar.quaternion.copy(camera.quaternion)
   u.bar.scale.x=.92+.63*proximity
   u.fill.scale.x=e.hp/e.max;u.fill.position.x=(u.fill.scale.x-1)/2
   u.fill.material.color.setHex(e.phase===2?amber:pink)
   u.attack?.field(g.tick,strike,u.body,motion)
  }
  if(d&&age<46&&!skip){
   if(!units.has('keeper1'))units.set('keeper1',enemy('keeper'))
   const u=units.get('keeper1')!,fall=smooth((age-6)/36)
   u.group.visible=true;u.group.position.set(d.x,0,d.z)
   u.body.rotation.set(motion?fall*.75:0,Math.atan2(p.x-d.x,p.z-d.z),motion?-fall*1.07:0)
   u.body.position.y=.16-1.5*fall;u.body.scale.setScalar(1.01-.93*smooth((age-30)/16))
   u.attack?.field(g.tick,null,u.body,motion)
   u.rig?.animate(pt,g.tick,d,2,0,-1,0,fall,motion)
   u.creature?.(pt,2,0,motion);u.lens.material.opacity=1-fall
   u.bar.visible=false
  }
  atmosphere(t,!film,motion)
  fray.update(g,t,motion)
  floorArt.update(g,t,motion,camera)
  reticle.update(g,desk?.aim??null,!film&&!d&&g.phase!=='failed')
 }
 // Only called for the hidden ground pass, straight after a draw. Everything the fight can show
 // is made visible once, in front of the pilot, so the compile and the draw that follow create
 // its buffers and link its pipelines: hostiles, bars, markers, the pad and shard, the status
 // rings and the effect kit's batches. The next draw() puts every flag back.
 function prepareGround(other=false){
  // A second hidden pass links the hull's other finish.
  if(other){fadeHull(!obscured);return}
  let i=0
  for(const unit of units.values()){
   unit.group.position.set(pilot.position.x+(i%4-1.5)*2.4,0,pilot.position.z-4-2.5*Math.floor(i/4));i++
   unit.group.traverse(o=>{o.visible=true})
   unit.bar.visible=!unit.boss
  }
  for(const group of sectors.values())group.visible=true
  for(const {rim,heat} of hazards)rim.visible=heat.visible=true
  skyline.visible=shelf.visible=true
  marker.visible=guidance.visible=aura.visible=flash.visible=trail.visible=underfoot.visible=true
  recovery.visible=crystal.visible=contacts.visible=embers.visible=haze.visible=true
  recovery.position.copy(pilot.position);crystal.position.set(pilot.position.x,1.14,pilot.position.z-2)
  if(wingmate){wingmate.visible=true;wingmate.position.copy(pilot.position).x+=1.5}
  fray.prepare(pilot.position)
  floorArt.prepare(pilot.position)
  reticle.prepare(pilot.position)
  glare.visible=true
  // The engines light at take-off, and reduced motion has no film to have shown them first.
  dock.visible=true;burn?.(.5,0)
  if(gear)gear.visible=true
  fx.stage(3)
 }
 function wingman(){
  if(wingmate)return
  wingmate=new T.Group();terrain.add(wingmate)
  wingStride=createSuit(wingmate,'pilot',compact,armour)
  const marker=shade(wingmate,0,0,2.4,2.4)
  marker.material=new T.MeshBasicMaterial({color:0x31ff9c,map:glowTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  wingmate.visible=false
 }
 return {scene,camera,draw,preload,prepareGround,
  /** Full-screen values from the effect kit (flash, vignette), for the page's overlay. */
  screen:fx.screen,
  /** The effect kit's camera shake (`trauma` 0 to 1, 0 under reduced motion): the page's cue for controller rumble. */
  shake:fx.camera as {trauma:number},
  /** How much of that shake the camera takes, 0 to 1: the pilot's Screen shake setting (Off 0, Reduced .4, Full 1). */
  setShake(scale:number){shakeGain=Number.isFinite(scale)?Math.min(1,Math.max(0,scale)):1},
  /** Which reticle pieces are on, for tests. */
  get reticle(){return reticle.report},
  /** Live effect counts, for tests. */
  get effects(){return fx.stats()},get identity(){
  return {keeper:keeper?.detail,name:model?.name,visible:!!model?.visible&&ship.visible,gear:!!gear?.visible,
   flightMesh:!!model?.getObjectByName('Flight plating')}
 },get hasFilm(){return !!shot},dispose:()=>{
  closed=true;keeper?.dispose()
  terrainTier(false)
  for(const m of new Set(variants.map(v=>v.baked)))m.dispose()
  variants.length=0
  for(const skin of hullSkins)skin[2].dispose()
  fx.dispose();scene.environment?.dispose();disposeTree(scene);sun.shadow.dispose();fray.dispose();floorArt.dispose();paints.forEach(m=>m.dispose())
 }}
}
