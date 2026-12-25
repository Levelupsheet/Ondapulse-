// Things the ground fight shows that belong to no floor mark and to no body outpost.ts poses:
//  · what is left of a roster hostile for a moment after it dies (outpost hides a body the frame it
//    leaves the state): the same parts, coming apart in the way the type was built (roster.ts);
//  · the Vanguard's recon drone as a built craft, and the tracer of each shot it fires;
//  · the Wraith's veil: the suit itself cannot fade from here, so it is wrapped in a flickering
//    shroud with after-images, and while the doubled hit is still held a blade mark turns over it.
// Everything is made here, before play, and shown once in the hidden ground pass (prepare).
// update() only moves, turns, scales, colours, shows and hides.
import * as T from 'three/webgpu'
import {Forge} from './forge'
import {createHostile,isRoster,ROSTER_ACCENT} from './roster'
import {PILOT_COLOURS} from './ground-kit.js'
import {wavesFor} from '../../server/expedition-sim.js'

type P={x:number,z:number}
type Suit=P&{kit?:string,yaw:number,hp:number,veil?:number,ambush?:number,drone?:number|{until:number}}
type Hostile=P&{id:number,type:string,hp:number,warn?:{kind?:string,at:number}|null}
type Seen={type:string,x:number,z:number,frame:number,arm:number}
export type Looks={tick:number,phase?:string,player:Suit,ally?:Suit,enemies:Hostile[],events?:(P&{id?:number,kind:string,start:number,end:number,from:number[]|null})[]}
/** Ticks a body's remains are on the floor. */
export const REMAINS=26
const FAMILY=PILOT_COLOURS as Record<string,readonly number[]>
const pi=Math.PI

/** How many remains of each type a stage can need at once: the most of that type one wave fields,
 *  held to a few (a pack dies one at a time). @param {number} stage */
export function remainsFor(stage:number){
 const out:Record<string,number>={}
 for(const wave of wavesFor(stage) as [string,number,number][][]){
  const n:Record<string,number>={}
  for(const [type] of wave)if(isRoster(type)){n[type]=(n[type]||0)+1;out[type]=Math.max(out[type]||0,Math.min(type==='swarmling'?3:2,n[type]))}
 }
 return out
}

export function groundLooks(root:T.Group,glowTex:T.Texture){
 const group=new T.Group();group.name='ground looks';root.add(group)
 const made:(T.Material|T.BufferGeometry)[]=[]
 const basic=(color:number,opacity:number,additive=true)=>{
  const m=new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,toneMapped:false,side:T.DoubleSide,blending:additive?T.AdditiveBlending:T.NormalBlending})
  made.push(m);return m
 }
 const sprite=(parent:T.Object3D,color:number,opacity:number)=>{
  const m=new T.SpriteMaterial({color,map:glowTex,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending});made.push(m)
  const o=new T.Sprite(m);o.renderOrder=5;parent.add(o);return o
 }
 // ---------- remains ----------
 const stage=Number(new URLSearchParams(typeof location==='undefined'?'':location.search).get('stage'))||1
 type Rig={group:T.Group,body:ReturnType<typeof createHostile>,type:string,start:number}
 const rigs:Rig[]=[]
 for(const [type,count] of Object.entries(remainsFor(stage)))for(let i=0;i<count;i++){
  const g=new T.Group();g.visible=false;group.add(g)
  const body=createHostile(g,type,true,undefined,glowTex)
  made.push(body.metal)
  // Drawn with the see-through pass, as the stalker's body is: on the high tiers a new opaque body
  // under this group is not drawn at all (seen in the harness; outpost.ts owns that pass).
  body.metal.transparent=true
  rigs.push({group:g,body,type,start:-1e9})
 }
 const seen=new Map<number,Seen>()
 let frame=0,lastTick=-1,primed=false
 // ---------- the recon drone ----------
 const steel=new T.MeshStandardMaterial({vertexColors:true,roughness:.4,metalness:.5,transparent:true});made.push(steel)
 const beamGeo=new T.BoxGeometry(1,1,1).translate(0,0,.5);made.push(beamGeo)
 const drones=[0,1].map(()=>{
  const g=new T.Group();g.visible=false;group.add(g)
  const c=FAMILY.vanguard[0],hull=new Forge(true)
  // A flat wedge with a sensor under the nose, two rotor booms and a twin tail.
  hull.oval(0xc9d6de,[0,0,.02],[.2,.085,.34])
  hull.oval(0x39444d,[0,.05,-.12],[.13,.07,.16])
  hull.oval(c,[0,-.07,.24],[.07,.06,.07],0,0,true)
  for(const s of [-1,1]){
   hull.link(0x56646f,[s*.12,0,.02],[s*.46,.02,.08],.05,.8)
   hull.hoop(0x8a98a3,[s*.46,.03,.08],.2,.022,pi/2)
   hull.link(0x56646f,[s*.08,.02,-.3],[s*.2,.16,-.56],.035,.4)
   hull.oval(c,[s*.2,.17,-.57],[.025,.025,.04],0,0,true)
  }
  hull.build(g,steel)
  const rotors=[-1,1].map(s=>{
   const r=new T.Group();r.position.set(s*.46,.05,.08);g.add(r)
   const blades=new Forge(true)
   blades.link(0xdfe9ee,[-.19,0,0],[.19,0,0],.03,1,.3)
   blades.link(0xdfe9ee,[0,0,-.19],[0,0,.19],.03,1,.3)
   blades.build(r,steel)
   return r
  })
  const lamp=sprite(g,c,.7);lamp.position.set(0,-.08,.24);lamp.scale.set(.7,.7,1)
  // The line it paints on its mark, and the shot down it.
  const beam=new T.Mesh(beamGeo,basic(c,.9)),halo=new T.Mesh(beamGeo,basic(c,.3))
  for(const o of [beam,halo]){o.frustumCulled=false;o.renderOrder=5;o.visible=false;group.add(o)}
  const flash=sprite(group,0xffffff,.9);flash.visible=false
  return {group:g,rotors,lamp,beam,halo,flash,shot:-1e9,tx:0,tz:0,x:0,z:0,angle:0,ready:false}
 })
 const fired=new Set<number>()
 // ---------- the veil ----------
 const shell=new T.SphereGeometry(1,12,8);made.push(shell)
 const mark=new T.OctahedronGeometry(1);made.push(mark)
 const veils=[0,1].map(()=>{
  const g=new T.Group();g.visible=false;group.add(g)
  const [fill,rim]=FAMILY.wraith
  // Three shells: the shroud on the suit and two after-images that lag behind it.
  const ghosts=[.13,.09,.05].map((opacity,i)=>{
   const o=new T.Group();g.add(o)
   const body=new T.Mesh(shell,basic(fill,opacity)),head=new T.Mesh(shell,basic(fill,opacity))
   body.scale.set(.72,1.05,.56);body.position.y=1.1;head.scale.setScalar(.34);head.position.y=2.3
   for(const m of [body,head]){m.renderOrder=5;m.frustumCulled=false;o.add(m)}
   return {o,body,head,x:0,z:0}
  })
  const wisp=sprite(g,fill,.5)
  // Held while the doubled hit is: a blade mark that turns over the pilot's head.
  const blade=new T.Mesh(mark,basic(rim,.95));blade.renderOrder=6;blade.frustumCulled=false;group.add(blade);blade.visible=false
  const edge=sprite(group,fill,.6);edge.visible=false
  return {group:g,ghosts,wisp,blade,edge,ready:false}
 })
 const aimPoint=new T.Vector3(),GHOST=[.13,.09,.05]
 const until=(q:Suit)=>typeof q.drone==='object'&&q.drone?q.drone.until:q.drone||0
 /** Each frame. `t` is seconds on the presentation clock; `now` the tick with the fraction since it. */
 function update(g:Looks,t:number,motion:boolean,now:number,dt:number){
  const tick=g.tick
  if(tick<lastTick||tick-lastTick>100){seen.clear();primed=false;fired.clear();for(const r of rigs)r.start=-1e9}
  lastTick=tick;frame++
  // ---------- remains: a body that was on the field a frame ago and is not now ----------
  for(const e of g.enemies){
   if(!isRoster(e.type))continue
   let s=seen.get(e.id)
   if(!s){s={type:e.type,x:e.x,z:e.z,frame,arm:-1};seen.set(e.id,s)}
   s.x=e.x;s.z=e.z;s.frame=frame
   s.arm=e.warn?.kind==='arm'?e.warn.at:-1
  }
  for(const [id,s] of seen){
   if(s.frame===frame)continue
   seen.delete(id)
   // A sapper that went off left nothing but its blast.
   if(!primed||g.phase==='failed'||(s.arm>=0&&tick>=s.arm))continue
   let rig:Rig|null=null
   for(const r of rigs)if(r.type===s.type&&(!rig||r.start<rig.start))rig=r
   if(!rig)continue
   rig.start=now
   rig.group.position.set(s.x,0,s.z);rig.group.rotation.y=Math.atan2(g.player.x-s.x,g.player.z-s.z)
  }
  primed=true
  for(const r of rigs){
   const k=(now-r.start)/REMAINS
   r.group.visible=k>=0&&k<1
   if(r.group.visible)r.body.collapse(k,t,motion)
  }
  // ---------- drones ----------
  for(const [index,q] of [g.player,g.ally].entries()){
   const d=drones[index],v=veils[index]
   const out=!!q&&q.hp>0&&until(q)>tick
   d.group.visible=out
   if(!out||!q){d.ready=false;d.beam.visible=d.halo.visible=d.flash.visible=false}
   else{
    // It circles the pilot's shoulder and noses round to whatever it last fired on.
    const a=motion?t*1.6+index*pi:.8,x=q.x+Math.cos(a)*1.25,z=q.z+Math.sin(a)*1.25,y=2.5+(motion?.12*Math.sin(t*3):0)
    if(g.events)for(const e of g.events){
     if(e.kind!=='drone'||!e.from||e.id===undefined||fired.has(e.id)||tick-e.start>6)continue
     if(g.ally&&index!==(Math.hypot(e.from[0]-g.ally.x,e.from[1]-g.ally.z)<Math.hypot(e.from[0]-g.player.x,e.from[1]-g.player.z)?1:0))continue
     if(fired.size>64)fired.clear()
     fired.add(e.id);d.shot=e.start;d.tx=e.x;d.tz=e.z
    }
    const since=now-d.shot,aim=since<45
    const want=aim?Math.atan2(d.tx-x,d.tz-z):Math.atan2(-Math.sin(a),Math.cos(a))
    if(!d.ready){d.ready=true;d.angle=want}
    d.angle+=Math.atan2(Math.sin(want-d.angle),Math.cos(want-d.angle))*(motion?1-Math.exp(-dt*9):1)
    d.group.position.set(x,y,z)
    d.group.rotation.set(motion?.16+(since<4?-.3*(1-since/4):0):0,d.angle,motion?.22*Math.sin(t*1.6):0,'YXZ')
    for(const [i,r] of d.rotors.entries())r.rotation.y=motion?t*38*(i?1:-1):i*.6
    d.lamp.material.opacity=.5+(since<5?.5:0)
    const firing=since>=0&&since<5
    d.beam.visible=d.halo.visible=d.flash.visible=firing
    if(firing){
     const k=1-since/5,ox=x+Math.sin(d.angle)*.3,oz=z+Math.cos(d.angle)*.3,oy=y-.08,ty=1.1
     const length=Math.hypot(d.tx-ox,ty-oy,d.tz-oz)
     for(const [o,w] of [[d.beam,.05*k+.015],[d.halo,.2*k+.03]] as [T.Mesh,number][]){
      o.position.set(ox,oy,oz);o.lookAt(group.localToWorld(aimPoint.set(d.tx,ty,d.tz)));o.scale.set(w,w,length)
     }
     d.flash.position.set(d.tx,ty,d.tz);d.flash.scale.setScalar(.5+1.1*k);d.flash.material.opacity=.9*k
    }
   }
   // ---------- the veil ----------
   const hidden=!!q&&q.hp>0&&(q.veil||0)>tick,held=!!q&&q.hp>0&&(q.ambush||0)>tick
   v.group.visible=hidden
   v.blade.visible=v.edge.visible=held
   if(q&&hidden){
    const left=(q.veil||0)-now,thin=Math.min(1,Math.max(0,left/8))
    if(!v.ready){v.ready=true;for(const s of v.ghosts){s.x=q.x;s.z=q.z}}
    v.ghosts.forEach((s,i)=>{
     // The first sits on the suit; the others catch up late, so a moving pilot smears.
     const f=i&&motion?1-Math.exp(-dt*(i===1?9:4.5)):1
     s.x+=(q.x-s.x)*f;s.z+=(q.z-s.z)*f
     s.o.position.set(s.x,0,s.z);s.o.rotation.y=q.yaw
     const flick=motion?.75+.25*Math.sin(t*(17+i*5)+i*2):.85,o=GHOST[i]*flick*thin
     s.body.material.opacity=o;s.head.material.opacity=o
     const breathe=motion?1+.05*Math.sin(t*6+i):1
     s.body.scale.set(.72*breathe,1.05,.56*breathe)
    })
    v.wisp.position.set(q.x,1.4,q.z);v.wisp.scale.set(3,4.2,1);v.wisp.material.opacity=(.14+(motion?.05*Math.sin(t*9):0))*thin
   }else v.ready=false
   if(q&&held){
    const pulse=motion?.5+.5*Math.sin(t*7):.6,y=2.8+(motion?.06*Math.sin(t*4):0)
    v.blade.position.set(q.x,y,q.z);v.blade.scale.set(.08,.36,.08);v.blade.rotation.set(0,motion?t*4:0,pi/5)
    v.edge.position.set(q.x,y,q.z);v.edge.scale.setScalar(.5+.2*pulse);v.edge.material.opacity=.35+.3*pulse
   }
  }
 }
 /** The hidden ground pass: every picture is shown once in front of the pilot. */
 function prepare(position:T.Vector3){
  let i=0
  const put=(o:T.Object3D,scale=.05)=>{o.visible=true;o.traverse(c=>{c.visible=true});o.position.set(position.x+(i++%5-2)*.5,.3,position.z-2.5);o.scale.setScalar(scale)}
  for(const r of rigs){r.body.prepare();put(r.group)}
  for(const d of drones){put(d.group);put(d.beam);put(d.halo);put(d.flash,.2)}
  for(const v of veils){put(v.group);put(v.blade);put(v.edge,.2);v.ready=false}
 }
 /** Put back what prepare() resized: called by the first update after it. */
 function restore(){
  for(const d of drones)d.group.scale.setScalar(1)
  for(const v of veils){v.group.scale.setScalar(1);v.group.position.set(0,0,0)}
  for(const r of rigs)r.group.scale.setScalar(1)
 }
 const api={update(g:Looks,t:number,motion:boolean,now:number,dt:number){restore();update(g,t,motion,now,dt)},prepare,
  /** Pictures on show, for tests. */
  get report(){return {remains:rigs.filter(r=>r.group.visible).length,rigs:rigs.length,types:rigs.map(r=>r.type).join(),drones:drones.filter(d=>d.group.visible).length,veils:veils.filter(v=>v.group.visible).length}},
  dispose(){for(const m of made)m.dispose()}}
 // A harness counts what is on show (test builds only).
 if(import.meta.env.MODE==='test')(globalThis as {__groundLooks?:unknown}).__groundLooks=api
 return api
}
