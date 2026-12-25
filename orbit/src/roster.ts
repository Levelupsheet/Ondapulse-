// Bodies for the wider roster (docs/abyss/GROUND_RULES_V2.md, `ROSTER` in the rules). Each is sculpted
// from the forge's primitives, in metres, facing +z, with a body plan, an accent colour and a way of
// moving of its own, so that it reads from the top-down camera at phone size:
//  shieldbearer  broad and low behind a tower shield, ice blue; braces and shoves the slab
//  lobber        a squat tripod carrying a tall slanted tube, acid green; squats and kicks as it fires
//  stalker       long and low with two forward blades, violet; fades to a shimmer, rears before the pounce
//  swarmling     a knee-high six-legged crab, yellow; scuttles, rears and snaps
//  sapper        a flying mine inside a gyroscope ring, red core; the ring spins up as it arms
//  warder        a thin totem with a floating diamond and halo, magenta; the diamond aims and punches
// Every body is a handful of rigid parts (legs, tube, blades, ring, diamond) built here, before play.
// pose() only moves, turns, scales, shows, hides and changes opacity. The length of every wind-up is
// the rule's own lead (roster-pose.js); none is copied here.
import * as T from 'three/webgpu'
import {Forge} from './forge'
import {ROSTER} from '../../server/expedition-sim.js'
import {poseClock,poseMemo} from './roster-pose.js'

type Coating=Pick<T.MeshStandardMaterial,'normalMap'|'roughnessMap'>
type Unit={id:number,x:number,z:number,hit:number,shield?:number,cloak?:number,stun?:number,open?:number,tether?:number,warn:{kind?:string,at:number}|null}
type V3=[number,number,number]
export const ROSTER_ACCENT:Record<string,number>={shieldbearer:0x66c8ff,lobber:0x9dff3a,stalker:0xb46bff,swarmling:0xffd43a,sapper:0xff4a2a,warder:0xff7ae0}
/** Height of the health bar, metres. */
export const ROSTER_HEIGHT:Record<string,number>={shieldbearer:2.5,lobber:2.85,stalker:1.75,swarmling:1.05,sapper:2.3,warder:3.45}
export const isRoster=(kind:string)=>Object.hasOwn(ROSTER_ACCENT,kind)
const pi=Math.PI
const ease=(k:number)=>{k=Math.max(0,Math.min(1,k));return k*k*(3-2*k)}
// Slow in, then a snap: an anticipation that holds its breath before the release.
const coil=(k:number)=>{k=Math.max(0,Math.min(1,k));return 1-(1-k)*(1-k)}

export function createHostile(root:T.Group,kind:string,compact=false,coat?:Coating,glowTex?:T.Texture){
 const accent=ROSTER_ACCENT[kind]
 const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.46})
 if(coat){Object.assign(metal,coat);metal.roughness*=1.3;metal.normalScale.setScalar(.22)}
 let pane:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>|null=null,shimmer:T.Sprite|null=null,core:T.Sprite|null=null
 const glow=(parent:T.Object3D,x:number,y:number,z:number,r:number,opacity=.6)=>{
  const o=new T.Sprite(new T.SpriteMaterial({color:accent,map:glowTex,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending}))
  o.position.set(x,y,z);o.scale.set(r,r,1);parent.add(o);return o
 }
 // A rigid part: sculpted in the body's own coordinates, turning about `pivot`.
 const pivots=new Map<T.Object3D,V3>([[root,[0,0,0]]])
 const rests:[T.Group,number,number,number][]=[]
 let first:T.Mesh|null=null
 function part(pivot:V3,draw:(f:Forge)=>void,parent:T.Object3D=root){
  const g=new T.Group(),from=pivots.get(parent)!
  g.position.set(pivot[0]-from[0],pivot[1]-from[1],pivot[2]-from[2]);parent.add(g);pivots.set(g,pivot)
  rests.push([g,g.position.x,g.position.y,g.position.z])
  const f=new Forge(compact);draw(f)
  const m=f.build(g,metal);m.position.set(-pivot[0],-pivot[1],-pivot[2])
  first??=m
  return g
 }
 const P:Record<string,T.Group>={}
 const legs:T.Group[]=[]
 if(kind==='shieldbearer'){
  const hull=0x36424f,dark=0x1c232c
  P.torso=part([0,.7,0],f=>{
   f.oval(hull,[0,.66,0],[.52,.32,.44])
   f.oval(hull,[0,1.2,0],[.66,.56,.5])
   f.oval(dark,[0,1.78,.06],[.25,.21,.27])
   f.link(accent,[-.16,1.8,.3],[.16,1.8,.3],.045,1,1,true)
   for(const s of [-1,1]){
    f.oval(0x4b5a6a,[s*.78,1.5,0],[.34,.27,.36])
    f.link(hull,[s*.8,1.4,.05],[s*.62,.95,.55],.17,.8)
   }
   // A power pack with three vanes: the bearer's back is its own shape from above.
   for(let j=0;j<3;j++)f.link(0x55667a,[(j-1)*.26,1.5,-.38],[(j-1)*.3,2.05-.1*Math.abs(j-1),-.72],.09,.2)
   f.oval(dark,[0,1.25,-.42],[.4,.34,.2])
   f.oval(accent,[0,1.3,-.6],[.1,.16,.05],0,0,true)
  })
  for(const s of [-1,1])legs.push(part([s*.3,.66,0],f=>{
   f.link(dark,[s*.3,.62,0],[s*.38,.04,.06],.22,.8)
   f.oval(dark,[s*.4,.08,.14],[.2,.09,.3])
  }))
  // The shield: a slab a head taller than the bearer, hinged at its foot so that it can fall.
  P.shield=part([0,.02,.86],f=>{
   f.oval(0x27313d,[0,1.12,.82],[.86,1.12,.1])
   f.oval(0x41505f,[0,1.12,.87],[.7,.95,.07])
   // A raised boss and two thin chevrons of light: a slab with a face, not a glowing pane.
   f.oval(0x55667a,[0,1.2,.94],[.26,.3,.06])
   f.oval(accent,[0,1.2,.99],[.07,.1,.03],0,0,true)
   for(const y of [.62,1.78])for(const s of [-1,1])f.link(accent,[s*.56,y+(y<1?.14:-.14),.95],[0,y,.95],.022,1,1,true)
   for(const s of [-1,1])f.link(0x55667a,[s*.8,.3,.84],[s*.8,1.95,.84],.07,.9)
  })
  // The charge the slab still holds: a lit rim around its edge, bright while whole, gone when broken.
  pane=new T.Mesh(new T.RingGeometry(.93,1,28),new T.MeshBasicMaterial({color:accent,transparent:true,opacity:.5,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false}))
  pane.position.set(0,1.1,.15);pane.scale.set(.9,1.16,1);P.shield.add(pane)
 }else if(kind==='lobber'){
  const hull=0x3b4230,dark=0x1b2016
  P.torso=part([0,.86,0],f=>{
   f.oval(hull,[0,.86,0],[.56,.56,.62])
   f.hoop(dark,[0,1.0,-.42],.36,.05,pi/2)
   f.oval(accent,[0,.98,.6],[.14,.1,.06],0,0,true)
   for(const s of [-1,1])f.link(dark,[s*.4,1.1,-.3],[s*.3,1.25,.25],.07,.8)
  })
  // The canister sac on its back swells as a shot is loaded.
  P.sac=part([0,1.0,-.42],f=>f.oval(accent,[0,1.0,-.42],[.33,.33,.33],0,0,true),P.torso)
  // The tube: taller than anything else in a wave, slanted forward, hinged where it meets the body.
  P.tube=part([0,1.05,-.1],f=>{
   f.link(dark,[0,1.05,-.1],[0,2.42,.46],.3,1)
   f.link(hull,[0,1.05,-.1],[0,1.7,.16],.36,.95)
   f.hoop(0x5a6648,[0,2.42,.46],.32,.06,pi/2-.39)
   f.hoop(accent,[0,2.2,.37],.33,.03,pi/2-.39,true)
   f.hoop(0x5a6648,[0,1.85,.23],.33,.04,pi/2-.39)
  },P.torso)
  for(const [x,z] of [[-.7,.42],[.7,.42],[0,-.82]] as [number,number][])legs.push(part([x*.5,.7,z*.5],f=>{
   f.link(dark,[x*.5,.7,z*.5],[x,.36,z],.15,.8)
   f.link(hull,[x,.36,z],[x*1.12,.03,z*1.12],.12,.6)
   f.oval(dark,[x*1.14,.06,z*1.14],[.19,.07,.19])
  }))
 }else if(kind==='stalker'){
  const hull=0x1f1b2e,dark=0x0f0d18
  P.torso=part([0,.72,0],f=>{
   f.oval(hull,[0,.72,-.05],[.27,.25,.86])
   f.oval(dark,[0,.8,.92],[.19,.15,.32])
   for(const s of [-1,1])f.oval(accent,[s*.1,.86,1.14],[.04,.03,.06],0,0,true)
   for(let j=0;j<4;j++)f.link(0x5a4a8a,[0,.92,.3-j*.36],[0,1.22+.07*j,-.02-j*.42],.06,.02)
  })
  P.tail=part([0,.72,-.8],f=>{
   f.link(hull,[0,.72,-.8],[0,1.05,-1.7],.09,.05)
   f.oval(accent,[0,1.05,-1.7],[.05,.05,.09],0,0,true)
  },P.torso)
  // Two blades carried ahead of the head, each on its own shoulder.
  for(const s of [-1,1])P[s<0?'bladeL':'bladeR']=part([s*.24,.84,.42],f=>{
   f.link(hull,[s*.24,.84,.42],[s*.5,1.0,1.0],.09,.7)
   f.link(0x8f86b8,[s*.5,1.0,1.0],[s*.42,.42,1.95],.085,.03,.35)
   f.link(accent,[s*.52,.98,1.02],[s*.43,.46,1.9],.022,.2,1,true)
  },P.torso)
  for(const s of [-1,1])for(const [z,reach] of [[.48,.78],[-.5,.72]])legs.push(part([s*.2,.7,z],f=>{
   f.link(dark,[s*.2,.7,z],[s*reach,.92,z+.1],.075,.8)
   f.link(hull,[s*reach,.92,z+.1],[s*(reach+.12),.02,z+.26],.06,.25)
  }))
  // Its own see-through finish from the start: cloaking changes opacity, never the pipeline.
  metal.transparent=true
  shimmer=glow(root,0,.8,.1,2.6,0)
 }else if(kind==='swarmling'){
  const hull=0x4a3320,dark=0x21160d
  P.torso=part([0,.34,0],f=>{
   f.oval(hull,[0,.34,0],[.3,.2,.36])
   f.oval(dark,[0,.36,.3],[.17,.13,.16])
   f.link(accent,[0,.55,.22],[0,.55,-.2],.1,1,1,true)
  })
  P.tail=part([0,.46,-.05],f=>f.link(accent,[0,.46,-.05],[0,.92,-.34],.07,.02,1,true),P.torso)
  for(const s of [-1,1])P[s<0?'jawL':'jawR']=part([s*.09,.34,.4],f=>f.link(accent,[s*.09,.34,.4],[s*.2,.24,.74],.045,.05,1,true),P.torso)
  // Two tripods of legs that step in turn.
  for(const set of [0,1])legs.push(part([0,.36,0],f=>{
   for(const s of [-1,1])for(let j=0;j<3;j++){
    if((j+(s>0?1:0))%2!==set)continue
    const z=.24-j*.24
    f.link(dark,[s*.22,.36,z],[s*.5,.5,z+.05],.05,.8)
    f.link(hull,[s*.5,.5,z+.05],[s*.62,.02,z+.1],.04,.2)
   }
  }))
 }else if(kind==='sapper'){
  const hull=0x2c2f36,dark=0x14161a,y=1.45
  P.torso=part([0,y,0],f=>{
   f.oval(hull,[0,y,0],[.36,.36,.36])
   f.oval(accent,[0,y,.3],[.17,.17,.1],0,0,true)
   f.link(dark,[0,y+.3,0],[0,y+.78,0],.035,.6)
   f.oval(accent,[0,y+.8,0],[.05,.05,.05],0,0,true)
  })
  // A gyroscope ring around the charge: slow while it hunts, a blur as it arms.
  P.ring=part([0,y,0],f=>{
   f.hoop(0x565c68,[0,y,0],.54,.05,pi/2)
   f.hoop(accent,[0,y,0],.44,.022,pi/2,true)
   for(let j=0;j<4;j++){const a=j*pi/2;f.oval(dark,[Math.sin(a)*.54,y,Math.cos(a)*.54],[.09,.07,.09])}
  })
  for(let j=0;j<3;j++){
   const a=j*2*pi/3
   legs.push(part([Math.sin(a)*.2,y-.26,Math.cos(a)*.2],f=>f.link(dark,[Math.sin(a)*.2,y-.26,Math.cos(a)*.2],[Math.sin(a)*.42,y-.72,Math.cos(a)*.42],.07,.1),P.torso))
  }
  core=glow(root,0,y,.2,1.5,.7)
 }else{
  const bone=0xb4aec6,dark=0x4a4560
  P.torso=part([0,0,0],f=>{
   f.oval(dark,[0,.14,0],[.46,.14,.46])
   f.link(bone,[0,.1,0],[0,2.2,0],.24,.45)
   for(let j=0;j<3;j++)f.hoop(dark,[0,.6+j*.55,0],.24-.035*j,.035,pi/2)
  })
  for(const s of [-1,1])P[s<0?'armL':'armR']=part([s*.12,1.75,0],f=>{
   f.link(bone,[s*.12,1.75,0],[s*.72,2.32,-.12],.07,.3)
   f.link(accent,[s*.72,2.32,-.12],[s*.86,2.86,-.16],.035,.1,1,true)
  },P.torso)
  // The diamond and its halo float clear of the column: two halves, so that it can break.
  P.gem=part([0,2.62,0],()=>{})
  P.gemUp=part([0,2.62,0],f=>f.link(accent,[0,2.62,0],[0,3.16,0],.26,0,1,true),P.gem)
  P.gemDown=part([0,2.62,0],f=>f.link(accent,[0,2.62,0],[0,2.3,0],.26,0,1,true),P.gem)
  P.halo=part([0,2.66,0],f=>{
   f.hoop(accent,[0,2.66,0],.56,.03,pi/2,true)
   f.hoop(bone,[0,2.66,0],.66,.022,pi/2)
   for(let j=0;j<3;j++){const a=j*2*pi/3;f.oval(bone,[Math.sin(a)*.66,2.66,Math.cos(a)*.66],[.06,.06,.06])}
  })
 }
 const mesh=first!
 const memo=poseMemo()
 let fade=1,lastX=0,lastZ=0,fwd=0,side=0,stride=0,wind=0,dazed=0,fallen=0,seen=-1,spin=0
 const R=ROSTER as any
 function rest(){
  for(const [g,x,y,z] of rests){g.position.set(x,y,z);g.rotation.set(0,0,0);g.scale.setScalar(1);g.visible=true}
 }
 /** Each frame for a unit that is on the field. `seconds` is the pose clock. */
 function pose(seconds:number,e:Unit,tick:number,motion:boolean,dt:number){
  rest()
  // A body is reused by whichever hostile of its type is on the field: a new one starts clean.
  if(seen!==e.id){seen=e.id;lastX=e.x;lastZ=e.z;fwd=side=stride=wind=dazed=fallen=0;fade=1}
  const clock=poseClock(kind,e,tick,memo)
  // Movement, in the body's own frame: forward speed leans it, sideways speed banks it.
  const step=Math.max(dt,1/240),yaw=root.rotation.y,dx=(e.x-lastX)/step,dz=(e.z-lastZ)/step
  lastX=e.x;lastZ=e.z
  const blend=motion?1-Math.exp(-dt*10):1
  const still=Math.hypot(dx,dz)>30
  fwd+=((still?0:dx*Math.sin(yaw)+dz*Math.cos(yaw))-fwd)*blend
  side+=((still?0:dx*Math.cos(yaw)-dz*Math.sin(yaw))-side)*blend
  const speed=Math.min(1,Math.hypot(fwd,side)/3)
  stride+=dt*Math.hypot(fwd,side)
  // The wind-up follows the rule's lead; between two ticks it is eased, never stepped.
  wind+=(clock.wind-wind)*(motion?1-Math.exp(-dt*26):1)
  const k=coil(wind),after=motion?clock.after:0
  const hit=motion?Math.max(0,Math.min(1,(e.hit-tick)/4)):0
  const down=(e.stun||0)>tick||(e.open||0)>tick
  dazed+=((down?1:0)-dazed)*(motion?1-Math.exp(-dt*9):1)
  const wob=motion?Math.sin(seconds*7+e.id):0,breath=motion?Math.sin(seconds*2.1+e.id*1.7):0
  const walk=Math.sin(stride*4.2),lean=motion?speed*Math.sign(fwd||1):0
  if(kind==='shieldbearer'){
   const up=(e.shield||0)>0
   // Broken: the slab tips forward off its hinge and lies down, then is gone.
   fallen=up?0:Math.min(1,fallen+dt*2.4)
   const torso=P.torso,shield=P.shield
   torso.rotation.x=.1*lean+.03*breath-.2*k+.34*after+.5*dazed-.16*hit
   torso.rotation.y=-.5*k+.4*after
   torso.rotation.z=.07*dazed*wob
   torso.position.y+=.02*breath-.1*k-.16*dazed
   legs[0].rotation.x=.5*walk*speed-.25*k;legs[1].rotation.x=-.5*walk*speed+.3*k
   shield.visible=up||fallen<1
   if(up){
    // Brace behind the slab and draw it back for the whole lead, then shove it through the arc.
    shield.position.z+=-.34*k+.8*after-.14*hit
    shield.position.x+=.16*k
    shield.rotation.y=-.28*k+.2*after
    shield.rotation.x=-.1*k+.2*after+.03*walk*speed
    pane!.material.opacity=.15+.45*Math.min(1,e.shield!/R.shieldbearer.shield)+(e.hit>tick?.4:0)
   }else{
    const f=ease(fallen*1.6)
    shield.rotation.x=f*1.5;shield.rotation.z=.25*f
    shield.scale.setScalar(1-ease((fallen-.7)/.3))
    pane!.material.opacity=0
   }
  }else if(kind==='lobber'){
   const torso=P.torso
   // Squat, rock back and swell the sac as the canister is loaded; kick as it leaves.
   torso.position.y+=.04*breath-.2*k+.24*after-.2*dazed+.05*Math.abs(walk)*speed
   torso.rotation.x=.08*lean-.12*k+.18*after+.14*hit
   torso.rotation.z=.05*side+.06*dazed*wob
   P.tube.rotation.x=-.34*k+.5*after+.9*dazed+(motion?.04*Math.sin(seconds*1.3+e.id):0)
   P.sac.scale.setScalar(1+.07*breath+.42*k-.3*after)
   legs.forEach((leg,i)=>{
    const lift=Math.max(0,Math.sin(stride*4.2+i*2.094))*speed
    leg.position.y+=.12*lift;leg.rotation.x=(i===2?-1:1)*(.14*k-.1*after)
    leg.scale.y=1-.16*k-.14*dazed
   })
  }else if(kind==='stalker'){
   // Unseen by the auto-aim, never by the player: a faint body and a slow shimmer.
   const target=e.cloak?.2:1
   fade+=(target-fade)*(motion?1-Math.exp(-dt*9):1)
   metal.opacity=fade<.99?fade+(motion?.06*Math.sin(seconds*9+e.id):0):1
   shimmer!.visible=fade<.95
   shimmer!.material.opacity=(1-fade)*(.34+(motion?.14*Math.sin(seconds*6+e.id):0))
   const torso=P.torso,prowl=motion?Math.sin(seconds*2.6+e.id):0
   // Sinks on its haunches with the blades raised and drawn back, then throws them down and forward.
   torso.position.y+=-.2*k+.1*after-.3*dazed+.03*prowl
   torso.position.z+=-.3*k+.34*after
   torso.rotation.x=-.24*k+.3*after-.06*lean+.12*hit
   torso.rotation.y=.1*prowl*(1-k)+.12*walk*speed
   torso.rotation.z=.1*side+.5*dazed
   P.tail.rotation.y=.5*Math.sin(seconds*(3+5*k)+e.id)*(motion?1:0);P.tail.rotation.x=-.5*k+.3*dazed
   for(const s of [-1,1]){
    const blade=P[s<0?'bladeL':'bladeR']
    blade.rotation.x=-.85*k+1.05*after+.06*prowl*s+.5*dazed
    blade.rotation.y=s*(.34*k-.4*after+.55*dazed)
    blade.rotation.z=s*.08*hit
   }
   legs.forEach((leg,i)=>{
    leg.rotation.y=.4*Math.sin(stride*5+(i%2?0:pi)+(i>1?pi:0))*speed
    leg.scale.y=1-.2*k-.26*dazed
   })
  }else if(kind==='swarmling'){
   const torso=P.torso,hop=motion?Math.abs(Math.sin(seconds*11+e.id)):0
   // Rears back with the tail up, then snaps forward onto its jaws; on its back when staggered.
   torso.position.y+=.05*hop*(1-dazed)+.12*k+.16*dazed
   torso.position.z+=-.22*k+.5*after
   torso.rotation.x=-.6*k+.5*after-.1*lean+.3*hit
   torso.rotation.z=pi*ease(dazed)+.12*side
   P.tail.rotation.x=-.7*k+.4*after+(motion?.12*Math.sin(seconds*6+e.id):0)
   const bite=motion?.5+.5*Math.sin(seconds*(9+20*k)+e.id):0
   P.jawL.rotation.y=-.5*bite-.6*k+.7*after;P.jawR.rotation.y=.5*bite+.6*k-.7*after
   legs.forEach((leg,i)=>{
    const s=Math.sin(stride*9+i*pi+(dazed>.5?seconds*14:0))
    leg.position.y+=.07*Math.max(0,s)*Math.max(speed,dazed)+torso.position.y-rests[0][2]
    leg.position.z+=.07*s*speed+torso.position.z
    leg.rotation.z=torso.rotation.z;leg.rotation.x=torso.rotation.x*.5
   })
  }else if(kind==='sapper'){
   const arming=e.warn?.kind==='arm',torso=P.torso,ring=P.ring
   const hover=(motion?.12*Math.sin(seconds*4+e.id):0)-.55*k-.5*dazed
   torso.position.y+=hover;ring.position.y+=hover
   // Leans into its run like a thrown thing; the gyroscope ring spins up and flattens as it arms.
   torso.rotation.x=.35*lean+.3*hit+.5*dazed*wob;torso.rotation.z=-.3*side
   spin+=dt*(1.6+22*k*k)*(motion?1:0)
   ring.rotation.y=spin
   ring.rotation.x=(pi/2-.4)*(1-k)+.3*dazed*wob+.35*lean;ring.rotation.z=.25*(1-k)*Math.sin(spin*.5)
   ring.scale.setScalar(1+.22*k)
   legs.forEach((fin,i)=>{const a=i*2*pi/3;fin.rotation.x=Math.cos(a)*.8*k;fin.rotation.z=-Math.sin(a)*.8*k})
   // Blinks faster and swells until it goes off.
   const blink=arming&&motion?.5+.5*Math.sin(seconds*(14+26*k)):.35
   core!.position.y=1.45+hover
   core!.material.opacity=arming?.55+.45*blink:.5
   core!.scale.setScalar(arming?1.6+2.2*k+.5*blink:1.3)
  }else{
   const tether=!!e.tether,gem=P.gem,halo=P.halo
   P.torso.rotation.x=.05*hit+.04*lean;P.torso.rotation.z=.03*dazed*wob
   // The diamond turns over the column, leans at its mark as an orb is gathered, and punches it out.
   const bob=(motion?.09*Math.sin(seconds*2+e.id):0)-.62*dazed
   gem.position.y+=bob+.1*k;gem.position.z+=-.2*k+.5*after
   gem.rotation.y=motion?seconds*(1.4+6*k)*(1-dazed):0
   gem.rotation.x=.55*k-.4*after+.9*dazed
   gem.scale.setScalar(1-.22*k+.5*after+(tether?.08*breath:0))
   // Breaks open a little while it gathers, and when it is hit.
   P.gemUp.position.y+=.1*k+.08*hit;P.gemDown.position.y-=.1*k+.08*hit
   halo.position.y+=bob*.6-.3*dazed
   halo.rotation.y=motion?-seconds*(.9+3*k):0
   halo.rotation.x=.18*Math.sin(seconds*.9+e.id)*(motion?1:0)+.5*k+.7*dazed
   halo.scale.setScalar(1+.25*k-.2*after)
   for(const s of [-1,1]){
    const arm=P[s<0?'armL':'armR']
    arm.rotation.z=s*(-.5*k+(tether?-.3:0)+.9*dazed)+s*.05*breath
    arm.rotation.y=s*(-.7*k+.5*after)
   }
  }
 }
 /** A body that has just died, for the pooled remains (ground-looks.ts): `k` runs 0 to 1. The
  *  parts come apart in the way the type was built; the whole shrinks away at the end. */
 function collapse(k:number,seconds:number,motion:boolean){
  rest()
  const f=motion?ease(k*1.7):1,drop=f*f,gone=1-ease((k-.72)/.28)
  root.scale.setScalar(Math.max(.001,gone))
  if(shimmer)shimmer.visible=false
  if(core){core.visible=k<.25;core.material.opacity=.8*(1-k*4);core.scale.setScalar(1.5+3*k)}
  if(pane)pane.material.opacity=0
  metal.opacity=1
  if(kind==='shieldbearer'){
   P.torso.rotation.x=-1.2*f;P.torso.position.y-=.5*drop;P.torso.position.z-=.3*f
   P.shield.rotation.x=1.5*f;P.shield.rotation.z=.2*f
   legs[0].rotation.x=-.9*f;legs[1].rotation.x=-.6*f;legs[0].rotation.z=.4*f;legs[1].rotation.z=-.4*f
  }else if(kind==='lobber'){
   P.torso.position.y-=.5*drop;P.torso.rotation.z=.5*f
   P.tube.rotation.z=1.3*f;P.tube.rotation.x=.4*f
   P.sac.scale.setScalar(Math.max(.05,1-1.2*f))
   legs.forEach((leg,i)=>{leg.rotation.z=(i===1?-1:1)*.9*f;leg.position.y-=.2*drop})
  }else if(kind==='stalker'){
   P.torso.rotation.z=1.5*f;P.torso.position.y-=.45*drop
   P.bladeL.rotation.y=-1.6*f;P.bladeR.rotation.y=1.6*f;P.bladeL.rotation.x=P.bladeR.rotation.x=.7*f
   P.tail.rotation.x=.8*f
   legs.forEach((leg,i)=>{leg.rotation.z=(i<2?-1:1)*1.1*f;leg.scale.y=1-.5*f})
  }else if(kind==='swarmling'){
   P.torso.rotation.z=pi*f;P.torso.position.y+=.5*Math.sin(pi*Math.min(1,k*2.2))-.1*drop
   P.torso.scale.set(1+.4*drop,1-.5*drop,1+.4*drop)
   P.jawL.rotation.y=-1.2*f;P.jawR.rotation.y=1.2*f
   legs.forEach((leg,i)=>{leg.rotation.z=pi*f;leg.position.y+=.3*Math.sin(pi*Math.min(1,k*2.2));leg.scale.setScalar(1+.5*f);leg.rotation.y=(i?1:-1)*.6*f})
  }else if(kind==='sapper'){
   // Shot down before it went off: the ring flies free and the dead charge drops.
   P.ring.position.y+=1.1*Math.sin(pi*Math.min(1,k*1.4))-1.3*drop;P.ring.position.x+=1.3*f
   P.ring.rotation.x=pi/2-.4+5*k;P.ring.rotation.z=3*k
   P.torso.position.y-=1.2*drop;P.torso.rotation.x=3*f;P.torso.rotation.z=1.2*f
   legs.forEach((fin,i)=>{const a=i*2*pi/3;fin.rotation.x=Math.cos(a)*1.4*f;fin.rotation.z=-Math.sin(a)*1.4*f})
  }else{
   // The diamond splits and its halves fly apart; the halo drops onto the column.
   P.gem.rotation.y=seconds*3
   P.gemUp.position.y+=1.5*f;P.gemUp.position.x+=.7*f;P.gemUp.rotation.z=-2.4*f
   P.gemDown.position.y-=1.2*drop;P.gemDown.position.x-=.8*f;P.gemDown.rotation.z=2*f
   P.halo.position.y-=2.3*drop;P.halo.rotation.x=.5*f;P.halo.scale.setScalar(1+.5*f)
   P.armL.rotation.z=1.5*f;P.armR.rotation.z=-1.5*f
   P.torso.rotation.x=.5*drop
  }
 }
 /** The hidden ground pass: show every part once. */
 function prepare(){
  rest();root.scale.setScalar(1)
  if(shimmer){shimmer.visible=true;shimmer.material.opacity=.3}
  if(core){core.visible=true;core.material.opacity=.5}
  if(pane)pane.material.opacity=.5
 }
 return {pose,prepare,collapse,mesh,metal,get cloaked(){return fade<.6}}
}
