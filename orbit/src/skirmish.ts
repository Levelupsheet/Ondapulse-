import * as T from 'three/webgpu'
import type {Frame} from './outpost'

// First-version presentation for the regular hostiles' attacks and the pilot's strikes.
// Everything is pooled at construction; update() only moves, scales and recolours.
//  charge  amber lane from the guard, a brighter fill running down it as the charge nears
//  burst   thin red sight line from the sentry, then bolts in flight
//  sweep   red arc in front of the elite
//  leap    closing ring over the marked circle
//  open / stunned hostiles carry a ring overhead (gold: takes extra damage, cyan: staggered)
//  slash / rail / dash strike for the pilot
const amber=0xff9a3c,red=0xff2a44,cyan=0x58f0ff,gold=0xffd25a,violet=0xc58cff
const LEAD:Record<string,number>={charge:26,burst:24,sweep:24,leap:28,mortar:24}
export function skirmish(scene:T.Group){
 const glowing=(color:number)=>new T.MeshBasicMaterial({color,transparent:true,opacity:0,depthWrite:false,toneMapped:false,
  blending:T.AdditiveBlending,side:T.DoubleSide})
 // Unit strip lying on the floor from z=0 to z=1, one metre wide.
 const strip=new T.PlaneGeometry(1,1).translate(0,.5,0).rotateX(Math.PI/2)
 const sector=(half:number)=>new T.CircleGeometry(1,28,Math.PI/2-half,2*half).rotateX(Math.PI/2)
 const arc=sector(.95),blade=sector(.9),cleave=sector(1.2)
 const hoop=new T.RingGeometry(.9,1,40).rotateX(Math.PI/2)
 const halo=new T.TorusGeometry(.42,.035,6,20).rotateX(Math.PI/2)
 const orb=new T.SphereGeometry(1,10,8),beam=new T.BoxGeometry(1,1,1).translate(0,0,.5)
 const all:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>[]=[]
 function pool(n:number,geometry:T.BufferGeometry,color:number){
  return Array.from({length:n},()=>{
   const m=new T.Mesh(geometry,glowing(color));m.visible=false;m.frustumCulled=false;m.renderOrder=4
   scene.add(m);all.push(m);return m
  })
 }
 const lanes=pool(6,strip,amber),fills=pool(6,strip,amber),sights=pool(4,strip,red)
 const arcs=pool(3,arc,red),rings=pool(3,hoop,red),halos=pool(6,halo,gold)
 const bolts=pool(18,orb,0xffb060),tails=pool(18,beam,0xff6a2a)
 const slashes=pool(3,blade,cyan),cleaves=pool(2,cleave,gold),rails=pool(2,beam,violet),streaks=pool(2,beam,cyan)
 const shown=new Map<number,{x:number,z:number,seen:number}>()
 let last=0,frame=0
 function update(g:Frame,t:number,motion:boolean){
  const dt=Math.min(.05,Math.max(0,t-last));last=t;frame++
  for(const m of all)m.visible=false
  let lane=0,sight=0,cone=0,ring=0,ringHead=0
  const p=g.player
  for(const e of g.enemies){
   const w=e.warn,left=w?w.at-g.tick:0
   if((e.open??0)>g.tick||(e.stun??0)>g.tick){
    const h=halos[ringHead++]
    if(h&&e.type!=='keeper'){
     const stunned=(e.stun??0)>g.tick
     h.visible=true;h.position.set(e.x,e.type==='elite'?3.1:2.35,e.z)
     h.rotation.y=motion?t*4:0;h.scale.setScalar(e.type==='elite'?1.5:1.1)
     h.material.color.setHex(stunned?cyan:gold);h.material.opacity=.95
    }
   }
   if(!w||!w.kind||left<=0)continue
   const k=1-Math.min(1,left/(LEAD[w.kind]||24)),hot=left<9
   if(w.kind==='charge'&&w.from&&w.to&&lane<lanes.length){
    const a=lanes[lane],f=fills[lane++],dx=w.to.x-w.from.x,dz=w.to.z-w.from.z,L=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz)
    a.visible=f.visible=true
    a.position.set(w.from.x,.11,w.from.z);a.rotation.y=yaw;a.scale.set(2.1,1,L)
    a.material.color.setHex(hot?red:amber);a.material.opacity=.2+(motion?.06*Math.sin(t*14):0)
    f.position.set(w.from.x,.13,w.from.z);f.rotation.y=yaw;f.scale.set(2.1,1,Math.max(.05,L*k))
    f.material.color.setHex(hot?red:amber);f.material.opacity=.38
   }else if(w.kind==='burst'&&sight<sights.length){
    const a=sights[sight++],dx=p.x-e.x,dz=p.z-e.z
    a.visible=true;a.position.set(e.x,.95,e.z);a.rotation.y=Math.atan2(dx,dz)
    a.scale.set(.07+.2*k,1,Math.hypot(dx,dz))
    a.material.color.setHex(hot?red:amber);a.material.opacity=.35+.5*k
   }else if(w.kind==='sweep'&&cone<arcs.length){
    const a=arcs[cone++]
    a.visible=true;a.position.set(e.x,.12,e.z);a.rotation.y=w.yaw||0;a.scale.setScalar(w.reach||4.4)
    a.material.color.setHex(hot?red:amber);a.material.opacity=.22+.38*k
   }else if(w.kind==='leap'&&ring<rings.length){
    const a=rings[ring++],c=w.areas[0]
    if(c){
     a.visible=true;a.position.set(c.x,.15,c.z);a.scale.setScalar(c.r*(2.4-1.4*k))
     a.material.color.setHex(hot?red:amber);a.material.opacity=.9
    }
   }
  }
  const shots=g.shots
  if(shots)for(let i=0;i<shots.length&&i<bolts.length;i++){
   const b=shots[i]
   let d=shown.get(b.id)
   if(!d||Math.hypot(b.x-d.x,b.z-d.z)>3){d={x:b.x,z:b.z,seen:frame};shown.set(b.id,d)}
   else{
    const f=1-Math.exp(-dt*22)
    d.x+=b.vx*30*dt;d.z+=b.vz*30*dt;d.x+=(b.x-d.x)*f;d.z+=(b.z-d.z)*f;d.seen=frame
   }
   const m=bolts[i],tail=tails[i]
   m.visible=tail.visible=true
   m.position.set(d.x,1.25,d.z);m.scale.setScalar(.3);m.material.opacity=1
   tail.position.set(d.x,1.25,d.z);tail.rotation.y=Math.atan2(-b.vx,-b.vz);tail.scale.set(.16,.16,2.2);tail.material.opacity=.75
  }
  if(shown.size>40)for(const [id,d] of shown)if(d.seen!==frame)shown.delete(id)
  let cut=0,big=0,rail=0,streak=0,sweep=cone
  for(const e of g.events){
   const u=Math.min(1,Math.max(0,(g.tick-e.start)/(e.end-e.start))),fade=1-u*u
   if(e.kind==='slash'){
    const finisher=e.step===3,m=finisher?cleaves[big++]:slashes[cut++]
    if(!m)continue
    m.visible=true;m.position.set(e.x,1.05,e.z)
    // Alternate the swing so the first two cuts read as left then right.
    m.rotation.set(0,(e.yaw||0)+(finisher?0:(e.step===2?-1:1)*(.55-1.1*u)),finisher?0:(e.step===2?-1:1)*.5)
    m.scale.setScalar(e.radius*(.55+.45*u));m.material.opacity=(finisher?.85:.7)*fade
   }else if(e.kind==='sweep'){
    const m=arcs[sweep++]
    if(!m)continue
    m.visible=true;m.position.set(e.x,.5,e.z);m.rotation.y=e.yaw||0;m.scale.setScalar(e.radius*(.7+.3*u))
    m.material.color.setHex(red);m.material.opacity=.8*fade
   }else if((e.kind==='rail'||e.kind==='dashstrike')&&e.from){
    const m=e.kind==='rail'?rails[rail++]:streaks[streak++]
    if(!m)continue
    const dx=e.x-e.from[0],dz=e.z-e.from[1],wide=e.kind==='rail'?.34:.22
    m.visible=true;m.position.set(e.from[0],e.kind==='rail'?1.4:.9,e.from[1]);m.rotation.y=Math.atan2(dx,dz)
    m.scale.set(wide*(1-.6*u),wide*(1-.6*u),Math.hypot(dx,dz));m.material.opacity=.95*fade
   }
  }
 }
 // Link the pipelines during the hidden loading pass, like the impact pool.
 function prepare(position:T.Vector3){
  for(const m of all){m.visible=true;m.position.copy(position);m.scale.setScalar(.01);m.material.opacity=.01}
 }
 return {update,prepare,dispose(){for(const g of [strip,arc,blade,cleave,hoop,halo,orb,beam])g.dispose();for(const m of all)m.material.dispose()}}
}
