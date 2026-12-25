// The Frost Marshal of Rime III and the Pyre Matriarch of Cinder VII (docs/abyss/GROUND_RULES_V2.md,
// `MARSHAL` and `MATRIARCH` in the rules). Bodies, poses and the pictures only these two fights
// need. Everything is first-party geometry sculpted here with the forge's primitives, in metres,
// facing +z, built before play: update() only moves, turns, scales, shows, hides and recolours.
//
//  Marshal    a four-legged gun carriage: long rail barrel, two shell racks, an emitter mast, and
//             an aegis of five plates that hovers on the side the rules say it faces. Ice blue.
//  Matriarch  a long, low six-limbed hunter: two scythes, four running legs, a raised brood sac
//             and a barbed tail arched over her back. Obsidian with molten seams.
//
// Every wind-up runs from the frame its warning first appears to `warn.at`, so the anticipation is
// exactly as long as the rules' lead. What the rules leave on the floor is drawn from the state:
// `waves` (the spreading ring and its notch), `storm`, `chasers` (embers), and the warning's own
// `safe` circles for the flood. Lines, cones and circles are the effect kit's (ground-fx.ts).
//
// The world still builds its older stand-in for these two bosses (outpost.ts, not ours to edit).
// It is found once, by standing exactly where the boss stands, and kept hidden.
import * as T from 'three/webgpu'
import {Forge} from './forge'
import {map} from './destination.js'
import {MARSHAL,MATRIARCH,stormRadius} from '../../server/expedition-sim.js'

type P={x:number,z:number}
type Line=P&{x2:number,z2:number}
type Warn={kind?:string,at:number,shape?:string,areas?:(P&{r:number})[],lines?:Line[],yaw?:number,sign?:number,from?:P,to?:P,safe?:(P&{r:number})[],
 gap?:{yaw:number,half:number},reach?:number,count?:number}
type Boss=P&{id:number,type:string,variant?:number,hp:number,max:number,phase:number,hit:number,yaw?:number,shield?:number,stun?:number,open?:number,
 enraged?:number,dash?:{ux:number,uz:number}|null,warn:Warn|null}
type Wave=P&{id:number,from:number,speed:number,width:number,reach:number,gap?:{yaw:number,half:number}}
type Storm=P&{from:number,r0:number,r1:number,over:number}
type Scene={tick:number,player:P&{hp:number},ally?:P&{hp:number},enemies:Boss[],defeat?:P&{tick:number,id:number},
 waves?:Wave[],storm?:Storm|null,chasers?:(P&{id:number,from:number,until:number})[]}
type V3=[number,number,number]

const pi=Math.PI
const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v))
const ease=(k:number)=>{k=clamp(k);return k*k*(3-2*k)}
// Slow in, then held: an anticipation that gathers before the release.
const coil=(k:number)=>{k=clamp(k);return 1-(1-k)*(1-k)}
const turn=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const ICE=0x53eeff,FROST=0xbfe9ff,MOLTEN=0xff6a1e,WHITE_HOT=0xffe08a,RED=0xff2a44,AMBER=0xffa53c,SAFE=0x6fffa0,GOLD=0xffd25a
const SEGMENTS=56,WAVES=3

export function groundBosses(scene:T.Group,glowTex:T.Texture){
 const which=map.id==='rime-3'?'marshal':map.id==='cinder-7'?'matriarch':''
 const none={update(_g:unknown,_t:number,_motion:boolean,_camera:T.Camera,_now:number){},prepare(_position:T.Vector3){},dispose(){}}
 if(!which)return none
 const root=new T.Group();root.name='ground-bosses';scene.add(root)
 const made:T.Material[]=[],shapes:T.BufferGeometry[]=[]
 const geo=<G extends T.BufferGeometry>(g:G)=>{shapes.push(g);return g}
 const paint=(color:number,opacity:number,additive=true)=>{
  const m=new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,toneMapped:false,side:T.DoubleSide,blending:additive?T.AdditiveBlending:T.NormalBlending})
  made.push(m);return m
 }
 const flat=(parent:T.Object3D,g:T.BufferGeometry,m:T.Material,order=3)=>{
  const o=new T.Mesh(g,m) as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>
  o.frustumCulled=false;o.renderOrder=order;parent.add(o);return o
 }
 const glow=(parent:T.Object3D,color:number,x=0,y=0,z=0,r=1,opacity=.6)=>{
  const m=new T.SpriteMaterial({color,map:glowTex,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending});made.push(m)
  const o=new T.Sprite(m);o.position.set(x,y,z);o.scale.set(r,r,1);o.renderOrder=5;parent.add(o);return o
 }
 const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:which==='marshal'?.38:.52,metalness:which==='marshal'?.55:.25});made.push(metal)
 // ---------- the body ----------
 const group=new T.Group();group.visible=false;root.add(group)
 const body=new T.Group();group.add(body)
 const shadowPaint=new T.MeshBasicMaterial({color:0x010412,transparent:true,opacity:.5,map:glowTex,depthWrite:false});made.push(shadowPaint)
 const shadow=flat(group,geo(new T.CircleGeometry(1,32).rotateX(-pi/2)),shadowPaint,1)
 shadow.position.y=.03
 const pivots=new Map<T.Object3D,V3>([[body,[0,0,0]]])
 const meshes:T.Mesh[]=[]
 function part(pivot:V3,draw:(f:Forge)=>void,parent:T.Object3D=body){
  const g=new T.Group(),from=pivots.get(parent)!
  g.position.set(pivot[0]-from[0],pivot[1]-from[1],pivot[2]-from[2]);parent.add(g);pivots.set(g,pivot)
  g.userData.rest=g.position.clone()
  const f=new Forge(false);draw(f)
  const m=f.build(g,metal);m.position.set(-pivot[0],-pivot[1],-pivot[2]);shapes.push(m.geometry);meshes.push(m)
  return g
 }
 const rest=(g:T.Group)=>{g.position.copy(g.userData.rest);g.rotation.set(0,0,0);g.scale.setScalar(1)}
 const P:Record<string,T.Group>={},legs:T.Group[]=[],shins:T.Group[]=[]
 const lights:Record<string,T.Sprite>={}
 if(which==='marshal'){
  const hull=0x3c5068,dark=0x141b26,trim=0xc4d6e6
  P.chassis=part([0,1.15,0],f=>{
   f.plate(hull,[0,1.15,0],[1.2,.3,1.45])
   f.oval(dark,[0,.92,0],[.95,.3,1.15])
   f.plate(trim,[0,1.34,-1.2],[.8,.26,.3])
   f.plate(dark,[0,1.3,1.25],[.7,.2,.26],0,.35)
   for(const side of [-1,1]){
    f.plate(hull,[side*1.2,1.2,0],[.2,.22,.9],side*.25)
    f.link(ICE,[side*1.36,1.28,-.7],[side*1.36,1.28,.7],.035,1,1,true)
   }
   f.link(ICE,[-.6,1.6,-1.2],[.6,1.6,-1.2],.05,1,1,true)
  })
  for(const [i,[sx,sz]] of ([[-1,1],[1,1],[-1,-1],[1,-1]] as [number,number][]).entries()){
   const hip:V3=[sx*1.05,1.1,sz*1.0],knee:V3=[sx*1.85,1.75,sz*1.55],foot:V3=[sx*2.1,.1,sz*1.9]
   const leg=part(hip,f=>{
    f.oval(dark,hip,[.3,.3,.3])
    f.link(hull,hip,knee,.24,.8)
    f.oval(trim,knee,[.24,.24,.24])
    f.oval(ICE,[knee[0]+sx*.2,knee[1],knee[2]],[.07,.1,.1],0,0,true)
   },P.chassis)
   const shin=part(knee,f=>{
    f.link(dark,knee,foot,.2,.55)
    f.plate(hull,[(knee[0]+foot[0])/2+sx*.08,(knee[1]+foot[1])/2,(knee[2]+foot[2])/2],[.1,.5,.16],-sx*.15)
    f.plate(trim,[foot[0],.09,foot[2]],[.3,.09,.36])
   },leg)
   legs[i]=leg;shins[i]=shin
  }
  P.turret=part([0,1.5,0],f=>{
   f.oval(hull,[0,1.85,-.05],[.82,.48,.9])
   f.plate(trim,[0,2.22,-.2],[.5,.12,.55],0,-.12)
   f.plate(dark,[0,1.9,.72],[.42,.3,.2])
   f.oval(ICE,[0,2.02,.92],[.2,.08,.06],0,0,true)
   for(const side of [-1,1])f.plate(hull,[side*.78,1.85,0],[.14,.36,.6],side*.2)
   f.link(dark,[0,2.2,-.55],[0,3.25,-.75],.09,.7)
  },P.chassis)
  P.barrel=part([0,1.85,.7],f=>{
   f.link(dark,[0,1.85,.6],[0,1.85,3.1],.2,.8)
   for(const side of [-1,1])f.plate(hull,[side*.24,1.85,1.9],[.06,.14,1.05])
   for(let i=0;i<3;i++)f.hoop(ICE,[0,1.85,1.3+i*.55],.27,.03,0,true)
   f.hoop(trim,[0,1.85,3.1],.2,.05)
  },P.turret)
  for(const side of [-1,1])P['rack'+side]=part([side*.95,1.6,-.45],f=>{
   f.plate(dark,[side*1.0,1.62,-.45],[.22,.16,.5])
   for(let j=0;j<3;j++){
    const z=-.8+j*.36
    f.link(hull,[side*1.0,1.62,z],[side*1.22,2.3,z-.22],.15,1)
    f.oval(ICE,[side*1.23,2.32,z-.23],[.1,.04,.1],side*.3,0,true)
   }
  },P.chassis)
  P.emitter=part([0,3.25,-.75],f=>{
   f.hoop(ICE,[0,3.25,-.75],.5,.045,pi/2,true)
   f.hoop(trim,[0,3.25,-.75],.3,.03,pi/2)
   f.oval(ICE,[0,3.25,-.75],[.12,.12,.12],0,0,true)
  },P.turret)
  lights.muzzle=glow(P.barrel,ICE,0,0,2.5,.1,0)
  lights.core=glow(P.turret,ICE,0,.45,.75,1.2,.5)
  lights.emit=glow(P.emitter,ICE,0,0,0,1.4,.4)
  lights.jets=glow(P.chassis,FROST,0,-.5,0,.1,0)
 }else{
  const shell=0x5a2a3c,deep=0x241018,bone=0xe6d6b8
  P.torso=part([0,.95,0],f=>{
   f.oval(shell,[0,.95,0],[.78,.5,1.0])
   f.plate(deep,[0,1.34,-.1],[.5,.14,.7],0,-.1)
   f.plate(shell,[0,1.3,.55],[.42,.12,.36],0,.18)
   for(const side of [-1,1]){
    f.link(MOLTEN,[side*.52,1.22,.6],[side*.56,1.16,-.7],.04,1,1,true)
    f.link(bone,[side*.2,1.42,-.3],[side*.34,1.95,-.6],.09,.15)
    f.link(bone,[side*.2,1.42,.2],[side*.3,1.82,0],.08,.15)
   }
  })
  P.head=part([0,.95,.95],f=>{
   f.oval(shell,[0,.92,1.4],[.48,.34,.56])
   f.plate(deep,[0,1.16,1.3],[.36,.1,.4],0,.2)
   for(const side of [-1,1]){
    f.link(bone,[side*.28,1.12,1.25],[side*.8,1.8,.8],.13,.15)
    f.oval(MOLTEN,[side*.26,1.0,1.82],[.07,.05,.05],0,0,true)
    f.oval(MOLTEN,[side*.4,.94,1.62],[.05,.04,.05],0,0,true)
   }
  },P.torso)
  for(const side of [-1,1])P['jaw'+side]=part([side*.24,.76,1.8],f=>{
   f.link(bone,[side*.24,.76,1.8],[side*.1,.5,2.5],.12,.12)
  },P.head)
  P.sac=part([0,1.05,-.85],f=>{
   f.oval(shell,[0,1.5,-1.6],[.92,.78,1.08],0,-.5)
   f.oval(deep,[0,1.1,-1.1],[.6,.45,.6])
   for(const side of [-1,1]){
    f.oval(MOLTEN,[side*.62,1.62,-1.5],[.16,.2,.28],0,-.5,true)
    f.oval(MOLTEN,[side*.44,2.04,-1.95],[.13,.15,.22],0,-.5,true)
    f.link(bone,[side*.5,1.95,-1.2],[side*.8,2.5,-1.5],.09,.12)
   }
   f.oval(MOLTEN,[0,2.2,-1.6],[.14,.12,.3],0,-.5,true)
  },P.torso)
  for(const side of [-1,1]){
   const shoulder:V3=[side*.68,1.1,.6],elbow:V3=[side*1.5,1.75,.95],tip:V3=[side*1.25,.22,2.55]
   P['arm'+side]=part(shoulder,f=>{
    f.oval(deep,shoulder,[.26,.26,.26])
    f.link(shell,shoulder,elbow,.2,.8)
    f.oval(bone,elbow,[.17,.17,.17])
    f.link(bone,elbow,tip,.24,.06,.32)
    f.link(MOLTEN,[elbow[0]+side*.09,elbow[1]-.1,elbow[2]+.1],[tip[0]+side*.03,tip[1]+.06,tip[2]-.1],.045,.2,1,true)
   },P.torso)
  }
  for(const [i,[sx,z]] of ([[-1,.1],[1,.1],[-1,-.6],[1,-.6]] as [number,number][]).entries()){
   const hip:V3=[sx*.62,.85,z],knee:V3=[sx*1.45,1.35,z-.15],foot:V3=[sx*1.9,.05,z-.45+(z>0?.5:0)]
   legs[i]=part(hip,f=>{
    f.link(shell,hip,knee,.16,.8)
    f.oval(deep,knee,[.14,.14,.14])
    f.link(bone,knee,foot,.13,.1)
   },P.torso)
  }
  // The tail arches over her back in three joints and ends in a barb.
  const t0:V3=[0,2.0,-2.3],t1:V3=[0,2.9,-2.75],t2:V3=[0,3.45,-2.1],t3:V3=[0,3.3,-1.15]
  P.tail1=part(t0,f=>{f.link(shell,[0,1.7,-2.2],t1,.2,.75);f.oval(deep,t1,[.17,.17,.17])},P.sac)
  P.tail2=part(t1,f=>{f.link(shell,t1,t2,.16,.75);f.oval(deep,t2,[.14,.14,.14])},P.tail1)
  P.tail3=part(t2,f=>{f.link(bone,t2,t3,.14,.1);f.oval(MOLTEN,[0,3.28,-1.2],[.07,.07,.12],0,0,true)},P.tail2)
  lights.core=glow(P.sac,MOLTEN,0,.75,-.75,1.9,.5)
  lights.maw=glow(P.head,MOLTEN,0,-.05,.75,.6,.35)
  lights.back0=glow(P.torso,WHITE_HOT,0,.75,.3,.1,0);lights.back1=glow(P.torso,WHITE_HOT,0,.8,-.3,.1,0);lights.back2=glow(P.sac,WHITE_HOT,0,1.35,-.9,.1,0)
 }
 // Told to the player on the body itself: gold when it is open to punish, red when enraged.
 const openGlow=glow(group,GOLD,0,which==='marshal'?2:1.3,0,.1,0),rage=glow(group,RED,0,1.4,0,.1,0)
 const rageRing=flat(group,geo(new T.RingGeometry(.9,1,48).rotateX(-pi/2)),paint(RED,.7),4)
 const stars=[0,1,2].map(()=>glow(group,GOLD,0,0,0,.1,0))
 // ---------- the Marshal's aegis: five plates on the side it guards ----------
 const aegis=new T.Group();aegis.visible=false;root.add(aegis)
 const plates:{g:T.Group,pane:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>,angle:number}[]=[]
 let arc:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>|null=null
 if(which==='marshal'){
  const A=MARSHAL.aegis.arc,pane=geo(new T.PlaneGeometry(1.05,1.9))
  const plateMetal=new T.MeshStandardMaterial({vertexColors:true,roughness:.3,metalness:.6});made.push(plateMetal)
  for(let i=0;i<5;i++){
   const g=new T.Group(),f=new Forge(false)
   f.plate(0x2a4666,[0,0,0],[.4,.8,.05])
   f.plate(0xc4d6e6,[0,.86,0],[.3,.07,.07])
   f.link(ICE,[-.3,-.7,.09],[.3,-.7,.09],.04,1,1,true)
   const m=f.build(g,plateMetal);shapes.push(m.geometry);meshes.push(m)
   aegis.add(g)
   const p=flat(g,pane,paint(ICE,.22),4);p.position.z=.12
   plates.push({g,pane:p,angle:(i-2)*A/2.5})
  }
  // The guarded side, drawn on the floor.
  arc=flat(aegis,geo(new T.RingGeometry(2.95,3.1,40,1,pi/2-A,2*A).rotateX(-pi/2)),paint(ICE,.6),4)
  arc.position.y=.1
 }
 // ---------- the ring: a band on the floor with a crest, in segments so its notch is a real gap ----------
 const band=new T.InstancedMesh(geo(new T.PlaneGeometry(1,1).rotateX(-pi/2)),paint(AMBER,.34),SEGMENTS*(WAVES+1))
 const crest=new T.InstancedMesh(geo(new T.BoxGeometry(1,1,1).translate(0,.5,0)),paint(RED,.5),SEGMENTS*(WAVES+1))
 for(const m of [band,crest]){m.frustumCulled=false;m.renderOrder=4;m.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(m)}
 const wedge=flat(root,geo(new T.CircleGeometry(1,16,pi/2-MARSHAL.ring.notch.half,2*MARSHAL.ring.notch.half).rotateX(-pi/2)),paint(SAFE,.2),3)
 const dummy=new T.Object3D()
 let slot=0
 function circle(x:number,z:number,r:number,width:number,height:number,gap:{yaw:number,half:number}|undefined){
  const length=2*pi*r/SEGMENTS*1.04
  for(let i=0;i<SEGMENTS;i++,slot++){
   const a=(i+.5)*2*pi/SEGMENTS,open=!!gap&&Math.abs(turn(a-gap.yaw))<=gap.half
   dummy.position.set(x+Math.sin(a)*r,.11,z+Math.cos(a)*r);dummy.rotation.set(0,a,0)
   dummy.scale.set(open?0:length,1,open?0:width);dummy.updateMatrix();band.setMatrixAt(slot,dummy.matrix)
   dummy.scale.set(open?0:length,open?0:height,open?0:.12);dummy.updateMatrix();crest.setMatrixAt(slot,dummy.matrix)
  }
 }
 // ---------- the flood: the floor whitens, two circles stay clear ----------
 const frost=flat(root,geo(new T.CircleGeometry(1,48).rotateX(-pi/2)),paint(FROST,0,false),2)
 const safeDisc=geo(new T.CircleGeometry(1,40).rotateX(-pi/2)),safeRim=geo(new T.RingGeometry(.9,1,48).rotateX(-pi/2))
 const safes=[0,1].map(()=>{const g=new T.Group();root.add(g);return {g,fill:flat(g,safeDisc,paint(0x06281a,.85,false),3),rim:flat(g,safeRim,paint(SAFE,1),5),beam:glow(g,SAFE,0,2.2,0,1,.5)}})
 // The way to the nearer clear circle, from the pilot's feet: on a phone it can be off the screen.
 const guide=flat(root,geo(new T.PlaneGeometry(1,1).rotateX(-pi/2).translate(0,0,.5)),paint(SAFE,.8),5)
 const guideTip=flat(root,geo(new T.CircleGeometry(1,3).rotateX(-pi/2)),paint(SAFE,.95),5)
 // ---------- the storm: everything outside its rim ----------
 const stormOut=flat(root,geo(new T.RingGeometry(1,4,72,1).rotateX(-pi/2)),paint(0x2a6cff,.22),2)
 const stormRim=flat(root,geo(new T.RingGeometry(.985,1,96).rotateX(-pi/2)),paint(FROST,.9),4)
 // ---------- embers ----------
 const spike=geo(new T.OctahedronGeometry(1,0))
 const embers=Array.from({length:6},()=>{
  const g=new T.Group();root.add(g)
  return {g,rock:flat(g,spike,paint(0x3a1408,1,false),4),heat:glow(g,MOLTEN,0,.9,0,1.6,.9),ring:flat(g,safeRim,paint(RED,.9),4),fill:flat(g,safeDisc,paint(AMBER,.16),3)}
 })
 const extras:T.Object3D[]=[frost,stormOut,stormRim,wedge,guide,guideTip,...safes.map(o=>o.g),...embers.map(o=>o.g)]
 for(const o of extras)o.visible=false
 band.count=0;crest.count=0
 // ---------- state the pose keeps between frames ----------
 let standIn:T.Object3D|null=null,castSet=false
 let facing=0,aim=0,gait=0,spin=0,px=0,pz=0,speed=0,previous=0,placed=false
 let windAt=-1,windKind='',windFrom=0,firedAt=-1e9,firedKind='',firedSign=1,lastWarn:Warn|null=null
 const hide=(x:number,z:number)=>{
  if(!standIn)for(const o of scene.children)if(o!==root&&o.visible&&o.position.x===x&&o.position.z===z&&o.position.y===0&&o instanceof T.Group&&o.children.length>1){standIn=o;break}
  if(standIn){
   if(!castSet){castSet=true;let cast=false;standIn.traverse(o=>{if(o instanceof T.Mesh&&o.castShadow)cast=true});for(const m of meshes)m.castShadow=cast}
   standIn.visible=false
  }
 }
 function update(g0:unknown,t:number,motion:boolean,_camera:T.Camera,now:number){
  const g=g0 as Scene,tick=g.tick,dt=clamp(t-previous,0,.1);previous=t
  const e=g.enemies.find(o=>o.type==='keeper'&&o.hp>0)||null,d=g.defeat,age=d?now-d.tick:Infinity
  for(const o of extras)o.visible=false
  slot=0
  group.visible=false;aegis.visible=false
  // ---- what is loose on the floor, whether or not the boss still stands ----
  for(const w of g.waves||[]){
   const r=w.speed*(now-w.from)
   if(r<=.3||r>w.reach||slot>=SEGMENTS*WAVES)continue
   circle(w.x,w.z,r,w.width,.55+(motion?.12*Math.sin(t*14+w.id):0),w.gap)
   if(w.gap&&!wedge.visible){wedge.visible=true;wedge.position.set(w.x,.1,w.z);wedge.rotation.y=w.gap.yaw;wedge.scale.setScalar(w.reach);wedge.material.opacity=.3}
  }
  const S=g.storm
  if(S){
   const live=now>=S.from,r=live?stormRadius(S,now):S.r0
   stormOut.visible=live;stormRim.visible=live||!motion||Math.sin(now*.6)>-.2
   stormOut.position.set(S.x,.08,S.z);stormOut.scale.set(r,1,r);stormOut.material.opacity=.2+(motion?.06*Math.sin(t*3):0)
   stormRim.position.set(S.x,.12,S.z);stormRim.scale.set(r,1,r)
  }
  let n=0
  for(const c of g.chasers||[]){
   const o=embers[n++];if(!o)break
   const waiting=now<c.from,k=waiting?clamp(1-(c.from-now)/MATRIARCH.brood.hatch):1,last=c.until-now
   o.g.visible=true;o.g.position.set(c.x,0,c.z);o.g.scale.setScalar(1)
   const flick=motion?.85+.15*Math.sin(t*19+c.id):1,size=(.2+.22*k)*flick
   o.rock.position.y=.55+.35*k+(motion?.08*Math.sin(t*7+c.id):0);o.rock.scale.set(size,size*1.5,size);o.rock.rotation.set(t*3+c.id,t*4.1,0)
   o.heat.position.y=o.rock.position.y;o.heat.scale.set(1.9*flick*(.5+.5*k),1.9*flick*(.5+.5*k),1);o.heat.material.opacity=last<20?.4+.5*Math.abs(Math.sin(last*.6)):.95
   o.ring.position.y=.1;o.ring.scale.setScalar(MATRIARCH.brood.r);o.ring.material.opacity=waiting?.35:.9
   o.fill.position.y=.09;o.fill.scale.setScalar(MATRIARCH.brood.r);o.fill.material.opacity=waiting?.05:.18
  }
  const w=e?.warn||null
  // ---- warnings only this file draws: the ring about to leave, the flood ----
  if(e&&w&&w.at>tick){
   if(w.at!==windAt||w.kind!==windKind){windAt=w.at;windKind=w.kind||'';windFrom=now}
   lastWarn=w
   const k=clamp((now-windFrom)/Math.max(1,w.at-windFrom))
   if(w.kind==='ring'){
    // It gathers at the body: a tight ring that brightens, its notch already open, and the
    // clear wedge the notch will leave.
    circle(e.x,e.z,MARSHAL.radius+.5+.5*Math.sin(k*pi),.5+.6*k,.25+.5*k,w.gap)
    if(w.gap){wedge.visible=true;wedge.position.set(e.x,.1,e.z);wedge.rotation.y=w.gap.yaw;wedge.scale.setScalar(w.reach||MARSHAL.ring.reach);wedge.material.opacity=.14+.22*k}
   }else if(w.kind==='flood'&&w.safe){
    frost.visible=true;frost.position.set(0,.075,0);frost.scale.set(18,1,20.5);frost.material.opacity=.05+.2*k*k+(motion&&k>.7?.05*Math.sin(t*22):0)
    w.safe.forEach((a,i)=>{
     const o=safes[i];if(!o)return
     o.g.visible=true;o.g.position.set(a.x,.085,a.z);o.g.scale.setScalar(1)
     o.fill.scale.setScalar(a.r);o.rim.scale.setScalar(a.r);o.rim.position.y=.03
     o.rim.material.opacity=.7+(motion?.3*Math.sin(t*9):0);o.beam.scale.set(1.6,5.5,1);o.beam.material.opacity=.35+.3*k
    })
    // An arrow on the floor from each pilot who is not yet in a circle to the nearest one.
    const q=g.player,near=w.safe.reduce((a,b)=>Math.hypot(a.x-q.x,a.z-q.z)<=Math.hypot(b.x-q.x,b.z-q.z)?a:b),far=Math.hypot(near.x-q.x,near.z-q.z)
    if(far>near.r-.4){
     const yaw=Math.atan2(near.x-q.x,near.z-q.z),length=Math.max(.2,Math.min(far-near.r+.3,2.6)),slide=motion?.25*((t*2.2)%1):0
     guide.visible=guideTip.visible=true
     guide.position.set(q.x+Math.sin(yaw)*(.8+slide),.13,q.z+Math.cos(yaw)*(.8+slide));guide.rotation.y=yaw;guide.scale.set(.22,1,length)
     guideTip.position.set(q.x+Math.sin(yaw)*(.8+slide+length+.25),.13,q.z+Math.cos(yaw)*(.8+slide+length+.25));guideTip.rotation.y=yaw-pi/2;guideTip.scale.setScalar(.5)
    }
   }
  }else if(windAt>=0){
   // The warning is gone. On its tick it was released; earlier, it was broken off.
   if(tick>=windAt){firedAt=windAt;firedKind=windKind;firedSign=lastWarn?.sign||1}
   windAt=-1;windKind=''
  }
  // The flood's own flash, for a moment after it lands.
  if(firedKind==='flood'&&now-firedAt<10){frost.visible=true;frost.position.set(0,.075,0);frost.scale.set(18,1,20.5);frost.material.opacity=.55*(1-(now-firedAt)/10)}
  band.count=crest.count=slot
  if(slot){band.instanceMatrix.needsUpdate=true;crest.instanceMatrix.needsUpdate=true}
  // ---- the body ----
  const falling=!e&&!!d&&age<46
  if(!e&&!falling){placed=false;return}
  const x=e?e.x:d!.x,z=e?e.z:d!.z
  hide(x,z)
  group.visible=true;group.position.set(x,0,z)
  if(!placed){placed=true;px=x;pz=z;speed=0;facing=aim=e?.yaw??Math.atan2(g.player.x-x,g.player.z-z)}
  const moved=Math.hypot(x-px,z-pz);px=x;pz=z
  speed+=((dt>0?Math.min(12,moved/dt):0)-speed)*Math.min(1,dt*10)
  const live=motion?1:0,k=e&&w&&w.at>tick?clamp((now-windFrom)/Math.max(1,w.at-windFrom)):0,kind=e&&w&&w.at>tick?w.kind||'':''
  const after=clamp(1-(now-firedAt)/12),did=after>0?firedKind:''
  const stunned=!!e&&(e.stun||0)>tick,open=!!e&&!stunned&&(e.open||0)>tick,wild=!!e&&!!e.enraged
  const impact=e?clamp((e.hit-now)/4):0,fall=falling?ease((age-6)/36):0
  // Which way it looks: down its warning if that has a heading, else at the nearest pilot.
  const q=g.ally&&g.ally.hp>0&&Math.hypot(g.ally.x-x,g.ally.z-z)<Math.hypot(g.player.x-x,g.player.z-z)?g.ally:g.player
  let want=Math.atan2(q.x-x,q.z-z)
  if(e?.dash)want=Math.atan2(e.dash.ux,e.dash.uz)
  else if(w&&w.at>tick){
   if(w.lines?.length){const l=w.lines[Math.floor(w.lines.length/2)];want=Math.atan2(l.x2-l.x,l.z2-l.z)}
   else if(w.yaw!==undefined&&w.kind!=='rake')want=w.yaw
   else if(w.to&&w.from&&Math.hypot(w.to.x-w.from.x,w.to.z-w.from.z)>.5)want=Math.atan2(w.to.x-w.from.x,w.to.z-w.from.z)
   else if(w.areas?.length===1&&w.kind!=='roar')want=Math.atan2(w.areas[0].x-x,w.areas[0].z-z)
  }
  if(!stunned&&!falling)aim+=turn(want-aim)*Math.min(1,dt*(which==='marshal'?7:12))
  for(const part of Object.values(P))rest(part)
  for(const l of legs)rest(l)
  for(const s of shins)rest(s)
  body.position.set(0,0,0);body.rotation.set(0,0,0);body.scale.setScalar(1)
  const idle=wild?2:1
  rage.visible=rageRing.visible=wild&&!falling
  if(wild){
   const beat=live?.5+.5*Math.sin(t*7):.5
   rage.scale.set(5.5+beat,5.5+beat,1);rage.material.opacity=.2+.14*beat
   rageRing.position.y=.1;rageRing.scale.setScalar((which==='marshal'?MARSHAL.radius:MATRIARCH.radius)+.5+.2*beat);rageRing.material.opacity=.5+.4*beat
  }
  openGlow.visible=open||stunned
  if(openGlow.visible){const beat=live?.5+.5*Math.sin(t*9):.5;openGlow.scale.set(3.2+beat,3.2+beat,1);openGlow.material.opacity=.4+.3*beat}
  for(const [i,s] of stars.entries()){
   s.visible=stunned&&!falling
   if(s.visible){const a=t*5+i*2*pi/3,h=which==='marshal'?3.5:2.4;s.position.set(Math.sin(a)*.8,h+.1*Math.sin(t*9+i),Math.cos(a)*.8);s.scale.set(.55,.55,1);s.material.opacity=.95}
  }
  shadow.scale.set(which==='marshal'?2.9:2.3,1,2.9);shadow.rotation.y=aim
  if(which==='marshal'){
   const M=MARSHAL,C=P.chassis
   // The chassis keeps the side its aegis guards; the turret looks where it will fire.
   facing=e?.yaw??facing
   body.rotation.y=facing
   const walk=clamp(speed/M.speed),stride=live*walk
   gait+=dt*(2.2+speed*2.4)
   let lift=0
   if(kind==='relocate'&&w){
    const air=clamp(1-(w.at-now)/M.relocate.air)
    lift=w.at-now<=M.relocate.air?2.4*Math.sin(pi*air):-.28*coil(k*1.6)
    lights.jets.scale.set(2.6+2*air,2.6+2*air,1);lights.jets.material.opacity=.35+.6*clamp(k*2)
   }else lights.jets.material.opacity=0
   C.position.y+=lift+live*.035*Math.sin(t*1.7*idle)
   legs.forEach((l,i)=>{
    const sx=i%2?1:-1,ph=gait+(i===0||i===3?0:pi)
    l.rotation.x=stride*.22*Math.sin(ph);l.rotation.z=-sx*stride*.12*Math.max(0,Math.cos(ph))
    shins[i].rotation.z=sx*stride*.14*Math.max(0,Math.cos(ph))
    // In the air the legs tuck.
    if(lift>0){l.rotation.z+=sx*.5;shins[i].rotation.z-=sx*.7}
   })
   const T2=P.turret
   T2.rotation.y=turn(aim-facing)+live*(kind?0:.07*Math.sin(t*.9*idle))
   lights.muzzle.material.opacity=0
   lights.core.material.color.setHex(wild?0xff5a3c:ICE);lights.emit.material.color.setHex(wild?0xff5a3c:ICE)
   lights.core.material.opacity=.45+live*.15*Math.sin(t*3*idle);lights.core.scale.set(1.2,1.2,1)
   lights.emit.scale.set(1.4,1.4,1);lights.emit.material.opacity=.4
   spin+=dt*(1.2+(kind==='ring'||kind==='flood'?22*k:0))
   P.emitter.rotation.y=spin
   if(kind==='rail'||kind==='fan'){
    // Draws the barrel back and lights the coils; the carriage sits down behind it.
    P.barrel.position.z-=.55*coil(k);C.position.y-=.12*k;T2.rotation.x=-.05*k
    lights.muzzle.material.opacity=.3+.7*k;const s=1+(kind==='fan'?4.6:3.2)*k;lights.muzzle.scale.set(s,s,1)
    for(const side of [-1,1])P['rack'+side].rotation.z=kind==='fan'?-side*.35*ease(k):0
   }else if(kind==='barrage'){
    for(const side of [-1,1]){P['rack'+side].rotation.x=-.75*ease(k);P['rack'+side].position.y+=.12*k}
    C.position.y-=.1*k
   }else if(kind==='ring'){
    P.emitter.position.y+=.7*ease(k);P.emitter.scale.setScalar(1+1.1*k)
    lights.emit.scale.set(1.4+4*k,1.4+4*k,1);lights.emit.material.opacity=.4+.6*k
    C.position.y-=.16*k
   }else if(kind==='repulse'){
    // Rears: the front legs come off the deck before they stamp.
    C.rotation.x=-.26*coil(k);legs[0].rotation.x-=.7*coil(k);legs[1].rotation.x-=.7*coil(k);C.position.y+=.15*k
   }else if(kind==='flood'){
    C.position.y-=.34*ease(k)
    legs.forEach((l,i)=>{const sx=i%2?1:-1;l.rotation.z-=sx*.22*ease(k)})
    P.emitter.position.y+=.5*ease(k);P.emitter.scale.setScalar(1+1.6*k)
    lights.emit.material.color.setHex(0xffffff);lights.emit.scale.set(2+7*k,2+7*k,1);lights.emit.material.opacity=.5+.5*k
    lights.core.material.color.setHex(0xffffff);lights.core.scale.set(1.2+2*k,1.2+2*k,1)
   }
   // Follow-through.
   if(did==='rail'||did==='fan'){P.barrel.position.z-=.95*after*after;C.rotation.x=-.09*after;C.position.z-=.25*after;lights.muzzle.material.opacity=after;lights.muzzle.scale.set(5*after+1,5*after+1,1)}
   else if(did==='barrage')for(const side of [-1,1]){P['rack'+side].rotation.x=-.75*after;P['rack'+side].position.y-=.22*after*after}
   else if(did==='ring'){P.emitter.scale.setScalar(1+2.2*after);C.position.y-=.22*after}
   else if(did==='repulse'){C.rotation.x=.14*after;C.position.y-=.2*after}
   else if(did==='relocate'||did==='flood')C.position.y-=.3*after*after
   if(stunned){
    C.rotation.z=.17;C.position.y-=.34;T2.rotation.x=.3;P.barrel.rotation.x=.25
    C.position.x+=live*.012*Math.sin(t*41);lights.core.material.opacity=.15+live*.3*Math.abs(Math.sin(t*23))
   }else if(open){
    // Recharging: it sits, the turret droops and the core is bare.
    C.position.y-=.2;T2.rotation.x=.14;lights.core.material.color.setHex(GOLD);lights.core.scale.set(2,2,1);lights.core.material.opacity=.8
   }
   C.rotation.z+=live*impact*.06;C.rotation.x-=live*impact*.05
   if(falling){
    C.rotation.x=.5*fall;C.rotation.z=-.6*fall;C.position.y-=.75*fall;T2.rotation.x=.6*fall;P.barrel.rotation.x=.5*fall
    legs.forEach((l,i)=>{const sx=i%2?1:-1;l.rotation.z=-sx*.5*fall;shins[i].rotation.z=sx*.4*fall})
    body.scale.setScalar(1-.9*ease((age-30)/16));lights.core.material.opacity=.5*(1-fall);lights.emit.material.opacity=.4*(1-fall)
   }
   // ---- aegis ----
   if(e&&!falling){
    const up=(e.shield||0)>0,share=clamp((e.shield||0)/M.aegis.hp),down=open||stunned
    aegis.visible=true;aegis.position.set(x,0,z);aegis.rotation.y=facing
    arc!.visible=up&&!down;arc!.material.opacity=.35+.4*share;arc!.material.color.setHex(wild?0xff7a5a:ICE)
    for(const [i,pl] of plates.entries()){
     const a=pl.angle,r=2.75,hover=live*.06*Math.sin(t*2.3+i)
     if(up&&!down){
      pl.g.position.set(Math.sin(a)*r,1.25+hover+Math.max(0,lift),Math.cos(a)*r);pl.g.rotation.set(0,a,0)
      pl.pane.visible=true;pl.pane.material.opacity=(.1+.2*share)*(1+live*impact)
      pl.pane.material.color.setHex(share<.34?0xff8a5a:ICE)
     }else if(up){
      // Folded down while it recharges.
      pl.g.position.set(Math.sin(a)*(r-.5),.5,Math.cos(a)*(r-.5));pl.g.rotation.set(-1.15,a,0);pl.pane.visible=false
     }else{
      // Broken: the plates lie where they fell.
      pl.g.position.set(Math.sin(a*1.25)*(r+.4+.2*(i%2)),.08,Math.cos(a*1.25)*(r+.4+.2*(i%2)));pl.g.rotation.set(-pi/2+.08*(i%3-1),a+.5*(i%2?1:-1),0);pl.pane.visible=false
     }
    }
   }
  }else{
   const X=MATRIARCH,B=P.torso
   facing=aim
   body.rotation.y=facing
   const run=clamp(speed/X.speed),dash=!!e?.dash
   gait+=dt*(3+speed*3.2+(dash?20:0))
   let y=live*.05*Math.sin(t*2.4*idle),pitch=.1*run+(dash?.3:0),roll=0
   const arms=[P['arm-1'],P['arm1']],jaws=[P['jaw-1'],P['jaw1']]
   const stride=live*Math.max(run,dash?1:0)
   legs.forEach((l,i)=>{
    const sx=i%2?1:-1,ph=gait+(i===0||i===3?0:pi)
    l.rotation.y=stride*.5*Math.sin(ph);l.rotation.z=-sx*(stride*.3*Math.max(0,Math.cos(ph))+live*.03*Math.sin(t*3+i))
   })
   // At rest the tail sways, the sac breathes and the jaws work.
   P.tail1.rotation.z=live*.12*Math.sin(t*1.3*idle);P.tail2.rotation.z=live*.16*Math.sin(t*1.3*idle+.6);P.tail3.rotation.x=live*.1*Math.sin(t*2.1)
   P.sac.scale.setScalar(1+live*.035*Math.sin(t*3*idle))
   jaws.forEach((j,i)=>{j.rotation.y=(i?1:-1)*(.08+live*.08*Math.sin(t*5+i))})
   arms.forEach((a,i)=>{a.rotation.x=live*.05*Math.sin(t*2+i*2)})
   const hot=wild?WHITE_HOT:MOLTEN
   lights.core.material.color.setHex(hot);lights.maw.material.color.setHex(hot)
   lights.core.scale.set(1.9,1.9,1);lights.core.material.opacity=.45+live*.15*Math.sin(t*3*idle);lights.maw.material.opacity=.35;lights.maw.scale.set(.6,.6,1)
   for(const [i,name] of ['back0','back1','back2'].entries()){
    const s=lights[name];s.visible=wild
    if(wild){const f=live?.8+.2*Math.sin(t*17+i*2):.9;s.scale.set(.9*f,2.1*f,1);s.material.opacity=.8}
   }
   if(kind==='rake'&&w){
    // The scythe on the side the sweep comes from goes up and back; the body twists to it.
    const sign=w.sign||1,i=sign>0?1:0,c=coil(k)
    arms[i].rotation.x=-1.25*c;arms[i].rotation.y=sign*.95*c;arms[1-i].rotation.x=.15*c
    B.rotation.y=sign*.3*c;pitch-=.08*c;roll=-sign*.1*c
   }else if(kind==='slam'){
    const c=coil(k);for(const [i,a] of arms.entries()){a.rotation.x=-1.55*c;a.rotation.y=(i?1:-1)*.25*c}
    pitch-=.34*c;y+=.25*c
   }else if(kind==='pounce'&&w){
    const air=clamp(1-(w.at-now)/X.pounce.air)
    if(w.at-now<=X.pounce.air){y+=1.9*Math.sin(pi*air);pitch=.1-.4*Math.cos(pi*air);for(const [i,a] of arms.entries()){a.rotation.x=-1.1;a.rotation.y=(i?1:-1)*.5}legs.forEach((l,i)=>{l.rotation.z=(i%2?1:-1)*.5})}
    else{const c=coil(k*1.5);y-=.36*c;pitch-=.12*c;legs.forEach((l,i)=>{l.rotation.z=-(i%2?1:-1)*.3*c});P.tail1.rotation.x=-.3*c}
   }else if(kind==='rush'){
    // Head down, scythes forward as a ram, the hind legs pawing the deck.
    const c=coil(k);pitch+=.26*c;y-=.15*c
    for(const a of arms)a.rotation.x=.55*c
    legs[2].rotation.y=live*.45*c*Math.sin(t*21);legs[3].rotation.y=live*.45*c*Math.sin(t*21+pi)
    P.tail1.rotation.x=-.5*c;P.tail2.rotation.x=-.5*c
    lights.maw.material.opacity=.35+.65*c;lights.maw.scale.set(.6+1.6*c,.6+1.6*c,1)
   }else if(kind==='snare'){
    // The tail draws back like a bowstring.
    const c=coil(k);P.tail1.rotation.x=-.55*c;P.tail2.rotation.x=-.7*c;P.tail3.rotation.x=-.5*c;pitch+=.12*c
   }else if(kind==='brood'){
    const c=ease(k);P.sac.scale.setScalar(1+.4*c+live*.06*Math.sin(t*26)*c);P.sac.rotation.x=.3*c;pitch+=.16*c
    lights.core.scale.set(1.9+3*c,1.9+3*c,1);lights.core.material.opacity=.5+.5*c
   }else if(kind==='roar'){
    const c=coil(k);pitch-=.5*c;y+=.3*c
    jaws.forEach((j,i)=>{j.rotation.y=(i?1:-1)*.75*c});arms.forEach((a,i)=>{a.rotation.y=(i?1:-1)*.95*c;a.rotation.x=-.5*c})
    P.tail1.rotation.x=.25*c;lights.maw.material.opacity=.4+.6*c;lights.maw.scale.set(.6+2.4*c,.6+2.4*c,1)
    lights.core.scale.set(1.9+2*c,1.9+2*c,1)
   }
   if(dash){for(const a of arms)a.rotation.x=.6;lights.maw.material.opacity=1;lights.maw.scale.set(2.2,2.2,1);P.tail1.rotation.x=-.5;P.tail2.rotation.x=-.5}
   // Follow-through.
   if(did==='rake'){const i=firedSign>0?1:0;arms[i].rotation.x=.35*after;arms[i].rotation.y=-firedSign*1.25*after;B.rotation.y=-firedSign*.35*after;roll=firedSign*.08*after}
   else if(did==='slam'){for(const a of arms)a.rotation.x=.6*after;pitch+=.22*after;y-=.2*after}
   else if(did==='pounce'){y-=.34*after*after;pitch+=.12*after;for(const a of arms)a.rotation.x=.5*after}
   else if(did==='snare'){P.tail1.rotation.x=.75*after;P.tail2.rotation.x=1.05*after;P.tail3.rotation.x=.9*after;pitch+=.1*after}
   else if(did==='brood'){P.sac.scale.setScalar(1-.14*after);P.sac.rotation.x=.3*after}
   else if(did==='roar'){pitch+=.2*after;y-=.2*after;jaws.forEach((j,i)=>{j.rotation.y=(i?1:-1)*.75*after})}
   if(stunned){
    // On her side, legs working at nothing.
    roll=1.05;y-=.2;pitch=0
    legs.forEach((l,i)=>{l.rotation.z=(i%2?1:-1)*.2+live*.22*Math.sin(t*24+i*1.7)})
    for(const a of arms)a.rotation.x=.4+live*.1*Math.sin(t*19)
    P.tail1.rotation.x=.4;P.tail2.rotation.x=.5;lights.core.material.opacity=.2
   }else if(open){
    // Winded: flat on the deck, the sac heaving.
    y-=.3;pitch=.12;P.sac.scale.setScalar(1+live*.13*Math.sin(t*7));P.head.rotation.x=.25
    legs.forEach((l,i)=>{l.rotation.z=(i%2?1:-1)*.22})
    lights.core.material.color.setHex(GOLD);lights.core.scale.set(2.8,2.8,1);lights.core.material.opacity=.85
   }
   roll+=live*impact*.1;pitch-=live*impact*.08
   if(falling){
    roll=2.7*fall;y+=.36*Math.sin(pi*fall)-.1*fall
    legs.forEach((l,i)=>{l.rotation.z=-(i%2?1:-1)*1.1*fall});for(const [i,a] of arms.entries()){a.rotation.x=-.9*fall;a.rotation.y=(i?-1:1)*.6*fall}
    P.tail1.rotation.x=.9*fall;P.tail2.rotation.x=.9*fall
    body.scale.setScalar(1-.9*ease((age-30)/16));lights.core.material.opacity=.5*(1-fall);lights.maw.material.opacity=.3*(1-fall)
   }
   B.position.y+=y;B.rotation.x=pitch;B.rotation.z=roll
  }
  shadowPaint.opacity=falling?.5*(1-fall):.5
 }
 /** The hidden ground pass: every picture is shown once in front of the pilot. */
 function prepare(position:T.Vector3){
  group.visible=true;group.traverse(o=>{o.visible=true});group.position.set(position.x+3,0,position.z-5)
  aegis.visible=true;aegis.traverse(o=>{o.visible=true});aegis.position.set(position.x+3,0,position.z-5)
  for(const [i,pl] of plates.entries())pl.g.position.set(i-2,1,2.7)
  for(const o of extras){o.visible=true;o.traverse(c=>{c.visible=true});o.position.set(position.x,.1,position.z-2);o.scale.setScalar(.05)}
  slot=0;circle(position.x,position.z-2,.3,.05,.05,undefined);band.count=crest.count=slot
  band.instanceMatrix.needsUpdate=true;crest.instanceMatrix.needsUpdate=true
  placed=false
 }
 return {update,prepare,dispose(){for(const g of shapes)g.dispose();for(const m of made)m.dispose();band.dispose();crest.dispose()}}
}
