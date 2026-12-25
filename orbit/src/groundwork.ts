// Things that stay on the floor or on a body for as long as the state says so
// (docs/abyss/GROUND_RULES_V2.md): `state.zones` (frag, meteor, burn, lance, nova, firewall, trail,
// bastion), `state.pools`, `state.orbs`, a hostile's burning / slowed / marked / guarded status, a
// warder's tether, and what a suit has switched on (Siege, Veil, a grab's hold, the recon drone).
//
// Every picture is a pooled mesh made here, before play, and shown once in the hidden ground pass
// (prepare). update() reads the frame and only moves, scales, colours, shows and hides: a zone
// that is in the state is on the floor, whether or not this page saw the event that made it.
// A pilot's own ground is in that pilot's colours with a pale rim; hostile ground is the warning
// amber with a red rim. Sizes and times are the state's; none is decided here.
import * as T from 'three/webgpu'
import {KITS,ROSTER} from '../../server/expedition-sim.js'
import {PILOT_COLOURS} from './ground-kit.js'
import {groundBosses} from './ground-bosses'
import {groundLooks} from './ground-looks'

type P={x:number,z:number}
type Zone=P&{id:number,kind:string,owner?:number,r?:number,at?:number,until?:number,ux?:number,uz?:number,length?:number,width?:number,
 reach?:number,start?:number,spread?:number,x2?:number,z2?:number,w?:number}
type Suit=P&{kit?:string,yaw:number,hp:number,siege?:number,veil?:number,root?:number,drone?:number|{until:number}}
type Hostile=P&{id:number,type:string,hp:number,burn?:number,slow?:number,marked?:number,mark?:number,guarded?:number,tether?:number,cloak?:number}
export type Floor={tick:number,player:Suit,ally?:Suit,enemies:Hostile[],zones?:Zone[],pools?:(P&{id:number,r:number,until:number})[],orbs?:(P&{id:number,until:number})[]}

const AMBER=0xffa53c,RED=0xff2a44,MEND=0x6fffa0
const FAMILY=PILOT_COLOURS as Record<string,readonly number[]>
const HEIGHT:Record<string,number>={keeper:3.2,elite:2.4,swarmling:.7,sapper:1.5,stalker:.9,warder:1.6}
const WIDE:Record<string,number>={keeper:3.4,elite:1.5,swarmling:.6,sapper:.6}
const pi=Math.PI

export function groundwork(scene:T.Group,glowTex:T.Texture){
 const root=new T.Group();root.name='groundwork';scene.add(root)
 const disc=new T.CircleGeometry(1,48).rotateX(-pi/2),rim=new T.RingGeometry(.92,1,64).rotateX(-pi/2),hair=new T.RingGeometry(.955,1,64).rotateX(-pi/2)
 // A strip on the floor from its origin along +z, one unit wide and long.
 const strip=new T.PlaneGeometry(1,1).rotateX(-pi/2).translate(0,0,.5)
 // A tongue of flame in profile: a belly near the floor, a waist, a tip that leans with the group.
 const tongue=new T.LatheGeometry([[.16,0],[.44,.1],[.5,.24],[.4,.46],[.24,.68],[.1,.86],[0,1]].map(([r,y])=>new T.Vector2(r,y)),10)
 const box=new T.BoxGeometry(),ball=new T.SphereGeometry(1,14,10),bracket=new T.RingGeometry(.78,1,4)
 const made:T.Material[]=[]
 const paint=(opacity:number,additive=true)=>{
  const m=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity,depthWrite:false,toneMapped:false,side:T.DoubleSide,blending:additive?T.AdditiveBlending:T.NormalBlending})
  made.push(m);return m
 }
 const mesh=(parent:T.Object3D,geo:T.BufferGeometry,m:T.Material,order=3)=>{
  const o=new T.Mesh(geo,m) as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>
  o.frustumCulled=false;o.renderOrder=order;parent.add(o);return o
 }
 const sprite=(parent:T.Object3D)=>{
  const m=new T.SpriteMaterial({color:0xffffff,map:glowTex,transparent:true,opacity:.6,depthWrite:false,blending:T.AdditiveBlending});made.push(m)
  const o=new T.Sprite(m);o.renderOrder=5;parent.add(o);return o
 }
 function pool<I extends {group:T.Object3D}>(count:number,make:()=>I){
  const items=Array.from({length:count},make)
  for(const item of items){item.group.visible=false;root.add(item.group)}
  let used=0
  return {items,begin(){for(const item of items)item.group.visible=false;used=0},
   next():I|null{const item=items[used];if(!item)return null;used++;item.group.visible=true;item.group.scale.setScalar(1);return item}}
 }
 const discs=pool(28,()=>{const group=new T.Group();return {group,fill:mesh(group,disc,paint(.2)),rim:mesh(group,rim,paint(.9),4),inner:mesh(group,hair,paint(.8),4)}})
 const lanes=pool(8,()=>{const group=new T.Group();return {group,fill:mesh(group,strip,paint(.2)),left:mesh(group,strip,paint(.9),4),right:mesh(group,strip,paint(.9),4),line:mesh(group,strip,paint(.8),4)}})
 const walls=pool(3,()=>{
  const group=new T.Group()
  const panel=mesh(group,box,paint(.62,false),2),glow=mesh(group,box,paint(.3),3),cap=mesh(group,box,paint(1),4),foot=mesh(group,box,paint(.9),4)
  const posts=[mesh(group,box,paint(.96,false),2),mesh(group,box,paint(.96,false),2)]
  // Three lit slats across the plate: a barricade with a face, read from behind and from the front.
  const slats=[0,1,2].map(()=>mesh(group,box,paint(.8),4))
  panel.material.color.setHex(0x16222e);for(const p of posts)p.material.color.setHex(0x2a3948)
  return {group,panel,glow,cap,foot,posts,slats}
 })
 // A tongue of flame: a coloured cone with a paler one inside it.
 const flames=pool(30,()=>{const group=new T.Group();return {group,outer:mesh(group,tongue,paint(.34),5),inner:mesh(group,tongue,paint(.6),6)}})
 const orbs=pool(4,()=>{const group=new T.Group();return {group,ball:mesh(group,ball,paint(.95,false),4),glow:sprite(group),ring:mesh(group,rim,paint(.7),3)}})
 const meteors=pool(3,()=>{const group=new T.Group();return {group,rock:mesh(group,ball,paint(1,false),4),glow:sprite(group),tail:sprite(group)}})
 const tethers=pool(4,()=>{const group=new T.Group();return {group,beam:mesh(group,box,paint(.85),5),halo:mesh(group,box,paint(.25),5)}})
 const marks=pool(10,()=>({group:mesh(root,bracket,paint(.95),6) as T.Object3D,m:null as unknown as T.MeshBasicMaterial}))
 for(const item of marks.items)item.m=(item.group as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>).material
 const burns=pool(10,()=>({group:sprite(root) as T.Sprite}))
 // Remains of the roster, the recon drone and the veil (ground-looks.ts).
 const looks=groundLooks(root,glowTex)
 // boss hook: the Frost Marshal and the Pyre Matriarch (ground-bosses.ts) are drawn and posed from here.
 const bosses=groundBosses(scene,glowTex)
 let lastTick=-1,since=0,previous=0
 const aimPoint=new T.Vector3()
 const family=(g:Floor,owner=0)=>FAMILY[(owner?g.ally?.kit:g.player.kit)||'']||FAMILY.vanguard
 function ring(x:number,z:number,r:number,fill:number,edge:number,opacity:number,inner=-1,y=.09){
  const d=discs.next();if(!d)return null
  d.group.position.set(x,y,z);d.group.scale.set(r,1,r)
  d.fill.material.color.setHex(fill);d.fill.material.opacity=opacity;d.fill.visible=opacity>0
  d.rim.material.color.setHex(edge);d.rim.material.opacity=.95
  d.inner.visible=inner>0
  if(inner>0){const k=Math.max(.06,Math.min(1,inner));d.inner.scale.set(k,1,k);d.inner.material.color.setHex(edge)}
  return d
 }
 function lane(x:number,z:number,x2:number,z2:number,width:number,fill:number,edge:number,opacity:number,line=0){
  const l=lanes.next();if(!l)return
  const length=Math.max(.01,Math.hypot(x2-x,z2-z)),e=Math.min(.09,width*.12)
  l.group.position.set(x,.095,z);l.group.rotation.y=Math.atan2(x2-x,z2-z)
  l.fill.scale.set(width,1,length);l.fill.material.color.setHex(fill);l.fill.material.opacity=opacity
  l.left.scale.set(e,1,length);l.left.position.x=-width/2;l.right.scale.set(e,1,length);l.right.position.x=width/2
  l.left.material.color.setHex(edge);l.right.material.color.setHex(edge)
  l.line.visible=line>0
  if(line>0){l.line.scale.set(.08+.5*width*line,1,length);l.line.material.color.setHex(edge);l.line.material.opacity=.35+.6*line}
 }
 function flame(x:number,y:number,z:number,size:number,tall:number,colour:number,phase:number,t:number,motion:boolean,core=0xfff0b0){
  const f=flames.next();if(!f)return
  const flick=motion?.8+.2*Math.sin(t*13+phase*2.4)+.12*Math.sin(t*23+phase):.9,w=size*.42
  f.group.position.set(x,y,z);f.group.rotation.set(motion?.1*Math.sin(t*9+phase):0,phase,motion?.1*Math.sin(t*7+phase*3):0)
  f.outer.scale.set(w,size*tall*.62*flick,w);f.outer.material.color.setHex(colour)
  f.inner.scale.set(w*.5,size*tall*.4*flick,w*.5);f.inner.material.color.setHex(core)
 }
 /** Each frame. `t` is seconds on the presentation clock. */
 function update(g:Floor,t:number,motion:boolean,camera:T.Camera){
  const tick=g.tick,dt=Math.max(0,t-previous);previous=t
  // Between two 30 Hz ticks, how far into the next one the picture is.
  if(tick!==lastTick){lastTick=tick;since=0}else since=Math.min(1,since+dt*30)
  const now=tick+since
  for(const p of [discs,lanes,walls,flames,orbs,meteors,tethers,marks,burns])p.begin()
  looks.update(g,t,motion,now,dt)
  const pulse=motion?.5+.5*Math.sin(t*5):.5
  bosses.update(g,t,motion,camera,now) // boss hook
  // ---------- zones ----------
  for(const z of g.zones||[]){
   const [fill,edge]=family(g,z.owner||0)
   if(z.kind==='frag'){
    // Where the grenade lands; the inner ring closes on the tick it bursts.
    const left=Math.max(0,(z.at||0)-now)/KITS.vanguard.frag.flight
    ring(z.x,z.z,z.r||1,fill,edge,.14,left)
   }else if(z.kind==='meteor'){
    const fall=KITS.ember.meteor.fall,left=Math.max(0,Math.min(1,((z.at||0)-now)/fall))
    ring(z.x,z.z,z.r||1,fill,edge,.12+.2*(1-left),left)
    const m=meteors.next()
    if(m){
     // It comes in on a slant from behind the camera's left and lands on the mark.
     m.group.position.set(z.x-5*left,.4+17*left,z.z-3*left)
     m.rock.scale.setScalar(.55);m.rock.material.color.setHex(0x2a1208)
     m.glow.scale.set(3.4,3.4,1);m.glow.material.color.setHex(edge);m.glow.material.opacity=.95
     m.tail.position.set(-.9,3,-.55);m.tail.scale.set(1.6,6,1);m.tail.material.color.setHex(fill);m.tail.material.opacity=.7
    }
   }else if(z.kind==='burn'){
    const r=z.r||1,fade=Math.min(1,Math.max(0,((z.until||0)-now)/20))
    ring(z.x,z.z,r,fill,edge,(.22+.1*pulse)*fade)
    for(let i=0;i<4;i++){
     const a=i*2.4+z.id,d=r*(i?.55:0)
     flame(z.x+Math.cos(a)*d,.1,z.z+Math.sin(a)*d,1.5*fade,1.5,i%2?fill:edge,z.id+i,t,motion)
    }
   }else if(z.kind==='lance'){
    // Painted, then fired: the line fills and its centre brightens until `at`.
    const L=z.length||1,k=1-Math.max(0,Math.min(1,((z.at||0)-now)/KITS.vanguard.lance.paint))
    lane(z.x,z.z,z.x+(z.ux||0)*L,z.z+(z.uz||0)*L,z.width||1,fill,edge,.1+.32*k,.15+.85*k)
   }else if(z.kind==='nova'){
    const r=(z.reach||1)*Math.min(1,Math.max(.04,(now-(z.start||0))/(z.spread||1)))
    const d=ring(z.x,z.z,r,fill,edge,.2)
    if(d){d.inner.visible=true;d.inner.scale.set(.9,1,.9);d.inner.material.color.setHex(fill)}
    for(let i=0;i<8;i++){const a=i*pi/4+z.id;flame(z.x+Math.cos(a)*r,.1,z.z+Math.sin(a)*r,1.5,1.7,i%2?fill:edge,i,t,motion)}
   }else if(z.kind==='firewall'||z.kind==='trail'){
    const wall=z.kind==='firewall',x2=z.x2??z.x,z2=z.z2??z.z,length=Math.hypot(x2-z.x,z2-z.z),w=z.w||.8
    const fade=Math.min(1,Math.max(0,((z.until||0)-now)/20))
    lane(z.x,z.z,x2,z2,w*2,fill,edge,(.24+.1*pulse)*fade)
    const n=Math.max(2,Math.min(wall?8:5,Math.round(length/(wall?.95:1.1))+1))
    for(let i=0;i<n;i++){
     const k=n>1?i/(n-1):.5
     flame(z.x+(x2-z.x)*k,.1,z.z+(z2-z.z)*k,(wall?1.9:1.25)*fade,wall?2.1:1.25,i%2?edge:fill,z.id+i*1.7,t,motion)
    }
   }else if(z.kind==='bastion'){
    const w=walls.next();if(!w)continue
    const x2=z.x2??z.x,z2=z.z2??z.z,length=Math.max(.2,Math.hypot(x2-z.x,z2-z.z)),left=(z.until||0)-now
    // Solid until its last second, then it flickers out.
    const solid=left>30||!motion?1:.45+.55*Math.abs(Math.sin(left*.7))
    w.group.position.set((z.x+x2)/2,0,(z.z+z2)/2);w.group.rotation.y=Math.atan2(x2-z.x,z2-z.z)
    w.panel.scale.set(.22,1.7,length);w.panel.position.y=.85;w.panel.material.opacity=.8*solid
    w.glow.scale.set(.26,1.7,length);w.glow.position.y=.85;w.glow.material.color.setHex(fill);w.glow.material.opacity=(.02+.012*pulse)*solid
    w.slats.forEach((slat,i)=>{slat.scale.set(.27,.035,length*(i===1?.62:.86));slat.position.y=.45+i*.42;slat.material.color.setHex(i===1?edge:fill);slat.material.opacity=(i===1?.8:.5)*solid})
    w.cap.scale.set(.3,.06,length+.1);w.cap.position.y=1.74;w.cap.material.color.setHex(fill);w.cap.material.opacity=.7*solid
    w.foot.scale.set(.5,.03,length+.3);w.foot.position.y=.09;w.foot.material.color.setHex(fill);w.foot.material.opacity=.8*solid
    w.posts.forEach((post,i)=>{post.scale.set(.38,1.95,.38);post.position.set(0,.975,(i?.5:-.5)*length);post.material.opacity=.96*solid})
   }
  }
  // ---------- acid pools: hostile ground ----------
  for(const o of g.pools||[]){
   const fade=Math.min(1,Math.max(0,(o.until-now)/20))
   const d=ring(o.x,o.z,o.r,AMBER,RED,(.24+.1*pulse)*fade,.35+.3*((t*.7+o.id*.37)%1))
   if(d)d.rim.material.opacity=.95*fade
  }
  // ---------- health orbs ----------
  for(const o of g.orbs||[]){
   const item=orbs.next();if(!item)continue
   const left=o.until-now,show=left>60||!motion||Math.sin(left*.45)>-.3
   item.group.position.set(o.x,0,o.z)
   item.ball.visible=item.glow.visible=show
   const y=.85+(motion?.14*Math.sin(t*3+o.id):0)
   item.ball.position.y=y;item.ball.scale.setScalar(.27);item.ball.material.color.setHex(0xd8ffe6)
   item.glow.position.y=y;item.glow.scale.set(2.3,2.3,1);item.glow.material.color.setHex(MEND);item.glow.material.opacity=.85
   item.ring.position.y=.09;item.ring.scale.setScalar(ROSTER.orb.r);item.ring.material.color.setHex(MEND);item.ring.material.opacity=.45+.3*pulse
  }
  // ---------- what hostiles are suffering, and who a warder guards ----------
  for(const e of g.enemies){
   if(e.hp<=0)continue
   const h=HEIGHT[e.type]||1.25,r=WIDE[e.type]||1.05
   if((e.burn||0)>tick){
    const b=burns.next()
    if(b){
     const flick=motion?.8+.2*Math.sin(t*17+e.id):.9
     b.group.position.set(e.x,h*.75,e.z);b.group.scale.set(1.5*r*flick,2.3*flick*Math.max(.6,h/1.25),1)
     b.group.material.color.setHex(0xff7a2a);b.group.material.opacity=.75
    }
   }
   if((e.slow||0)>tick){
    const d=ring(e.x,e.z,r*.95,0x7ab8ff,0x9fd0ff,.16,.6,.1)
    if(d)d.rim.material.opacity=.8
   }
   if(((e.marked??e.mark)||0)>tick){
    const m=marks.next()
    if(m){
     m.group.position.set(e.x,h,e.z);m.group.quaternion.copy(camera.quaternion);m.group.rotateZ(pi/4+(motion?t*1.2:0))
     m.group.scale.setScalar(Math.max(.55,Math.min(1.3,r*.8)));m.m.color.setHex(FAMILY.vanguard[0])
    }
   }
   if(e.type==='warder'&&e.tether){
    const mate=g.enemies.find(o=>o.id===e.tether&&o.hp>0&&(o.guarded||0)>tick)
    const link=mate&&tethers.next()
    if(mate&&link){
     const ay=2.66,by=(HEIGHT[mate.type]||1.25)*.9,dx=mate.x-e.x,dz=mate.z-e.z,dy=by-ay,length=Math.hypot(dx,dy,dz)
     link.group.position.set(e.x+dx/2,ay+dy/2,e.z+dz/2);link.group.lookAt(root.localToWorld(aimPoint.set(mate.x,by,mate.z)))
     const w=.07+(motion?.03*Math.sin(t*14):0)
     link.beam.scale.set(w,w,length);link.beam.material.color.setHex(0xffb8f0)
     link.halo.scale.set(.3,.3,length);link.halo.material.color.setHex(0xff7ae0)
     const d=ring(mate.x,mate.z,(WIDE[mate.type]||1.05)*1.12,0xff7ae0,0xffb8f0,.1,-1,.11)
     if(d)d.rim.material.opacity=.9
    }
   }
  }
  // ---------- what each suit has switched on ----------
  for(const [index,q] of [g.player,g.ally].entries()){
   if(!q||q.hp<=0)continue
   const [fill,edge]=family(g,index)
   if((q.siege||0)>tick){
    // Planted: a braced ring with four anchors, for as long as Siege lasts.
    ring(q.x,q.z,1.55,fill,edge,.16,.72+.06*pulse,.1)
    for(let i=0;i<4;i++){const a=q.yaw+pi/4+i*pi/2;flame(q.x+Math.sin(a)*1.55,.05,q.z+Math.cos(a)*1.55,.7,1.2,fill,i,t,false,edge)}
   }
   if((q.veil||0)>tick){
    const d=ring(q.x,q.z,.95,FAMILY.wraith[0],FAMILY.wraith[1],.26,.5+.3*pulse,.1)
    if(d)d.rim.material.opacity=.6
   }
   if((q.root||0)>tick){
    const d=ring(q.x,q.z,.8,RED,RED,.3,.55,.11)
    if(d)d.rim.material.opacity=1
   }
  }
 }
 /** The hidden ground pass: every pooled picture is shown once in front of the pilot. */
 function prepare(position:T.Vector3){
  bosses.prepare(position) // boss hook
  looks.prepare(position)
  for(const p of [discs,lanes,walls,flames,orbs,meteors,tethers,marks,burns])for(const item of p.items){
   item.group.visible=true;item.group.traverse(o=>{o.visible=true})
   item.group.position.set(position.x,item.group instanceof T.Sprite?1:.1,position.z-2)
   if(item.group instanceof T.Sprite)item.group.scale.set(.2,.2,1)
   else item.group.scale.setScalar(.05)
  }
 }
 return {update,prepare,dispose(){bosses.dispose();looks.dispose();for(const g of [disc,rim,hair,strip,tongue,box,ball,bracket])g.dispose();for(const m of made)m.dispose()}}
}
