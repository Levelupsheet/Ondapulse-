// Bodies for the wider roster (docs/abyss/GROUND_RULES_V2.md, `ROSTER` in the rules). Each is sculpted
// from the forge's primitives into one vertex-painted mesh, in metres, facing +z, with a silhouette
// and an accent colour of its own:
//  shieldbearer  broad and low behind a tower shield, ice blue      (the shield is its own mesh)
//  lobber        a squat tripod carrying a tall slanted tube, acid green
//  stalker       long and low with two forward blades, violet         (fades to a shimmer when cloaked)
//  swarmling     a knee-high six-legged crab, yellow
//  sapper        a flying mine with a ring and a red core
//  warder        a thin totem with a floating diamond and halo, magenta
// Everything is built here, before play; pose() only moves, shows, hides and changes opacity.
import * as T from 'three/webgpu'
import {Forge} from './forge'
import {ROSTER} from '../../server/expedition-sim.js'

type Coating=Pick<T.MeshStandardMaterial,'normalMap'|'roughnessMap'>
type Unit={id:number,x:number,z:number,hit:number,shield?:number,cloak?:number,warn:{kind?:string,at:number}|null}
export const ROSTER_ACCENT:Record<string,number>={shieldbearer:0x66c8ff,lobber:0x9dff3a,stalker:0xb46bff,swarmling:0xffd43a,sapper:0xff4a2a,warder:0xff7ae0}
/** Height of the health bar, metres. */
export const ROSTER_HEIGHT:Record<string,number>={shieldbearer:2.5,lobber:2.85,stalker:1.75,swarmling:1.05,sapper:2.3,warder:3.45}
export const isRoster=(kind:string)=>Object.hasOwn(ROSTER_ACCENT,kind)
const pi=Math.PI

export function createHostile(root:T.Group,kind:string,compact=false,coat?:Coating,glowTex?:T.Texture){
 const accent=ROSTER_ACCENT[kind]
 const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.46})
 if(coat){Object.assign(metal,coat);metal.roughness*=1.3;metal.normalScale.setScalar(.22)}
 const f=new Forge(compact)
 let shield:T.Group|null=null,pane:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>|null=null,shimmer:T.Sprite|null=null,core:T.Sprite|null=null
 const glow=(x:number,y:number,z:number,r:number,opacity=.6)=>{
  const o=new T.Sprite(new T.SpriteMaterial({color:accent,map:glowTex,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending}))
  o.position.set(x,y,z);o.scale.set(r,r,1);root.add(o);return o
 }
 if(kind==='shieldbearer'){
  const hull=0x36424f,dark=0x1c232c
  f.oval(hull,[0,.66,0],[.52,.32,.44])
  f.oval(hull,[0,1.2,0],[.66,.56,.5])
  f.oval(dark,[0,1.78,.06],[.25,.21,.27])
  f.link(accent,[-.16,1.8,.3],[.16,1.8,.3],.045,1,1,true)
  for(const s of [-1,1]){
   f.oval(0x4b5a6a,[s*.78,1.5,0],[.34,.27,.36])
   f.link(dark,[s*.3,.62,0],[s*.38,.04,.06],.22,.8)
   f.oval(dark,[s*.4,.08,.14],[.2,.09,.3])
   f.link(hull,[s*.8,1.4,.05],[s*.62,.95,.55],.17,.8)
  }
  for(let j=0;j<3;j++)f.link(0x55667a,[(j-1)*.26,1.5,-.38],[(j-1)*.3,2.05-.1*Math.abs(j-1),-.72],.09,.2)
  // The shield: a slab a head taller than the bearer, hidden once it breaks.
  shield=new T.Group();root.add(shield)
  const slab=new Forge(compact)
  slab.oval(0x27313d,[0,1.12,.82],[.86,1.12,.1])
  slab.oval(0x41505f,[0,1.12,.87],[.7,.95,.07])
  slab.link(accent,[-.62,1.12,.96],[.62,1.12,.96],.04,1,1,true)
  slab.link(accent,[0,.35,.96],[0,1.92,.96],.04,1,1,true)
  slab.hoop(accent,[0,1.12,.93],.34,.03,0,true)
  slab.build(shield,metal)
  pane=new T.Mesh(new T.PlaneGeometry(1.9,2.4),new T.MeshBasicMaterial({color:accent,transparent:true,opacity:.3,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false}))
  pane.position.set(0,1.15,1.02);shield.add(pane)
 }else if(kind==='lobber'){
  const hull=0x3b4230,dark=0x1b2016
  f.oval(hull,[0,.86,0],[.56,.56,.62])
  f.oval(accent,[0,1.0,-.42],[.33,.33,.33],0,0,true)
  f.hoop(dark,[0,1.0,-.42],.36,.05,pi/2)
  // The tube: taller than anything else in a wave, slanted forward.
  f.link(dark,[0,1.05,-.1],[0,2.42,.46],.3,1)
  f.link(hull,[0,1.05,-.1],[0,1.7,.16],.36,.95)
  f.hoop(0x5a6648,[0,2.42,.46],.32,.06,pi/2-.39)
  f.hoop(accent,[0,2.2,.37],.33,.03,pi/2-.39,true)
  f.oval(accent,[0,.98,.6],[.14,.1,.06],0,0,true)
  for(const [x,z] of [[-.7,.42],[.7,.42],[0,-.82]] as [number,number][]){
   f.link(dark,[x*.5,.7,z*.5],[x,.36,z],.15,.8)
   f.link(hull,[x,.36,z],[x*1.12,.03,z*1.12],.12,.6)
   f.oval(dark,[x*1.14,.06,z*1.14],[.19,.07,.19])
  }
 }else if(kind==='stalker'){
  const hull=0x1f1b2e,dark=0x0f0d18
  f.oval(hull,[0,.72,-.05],[.27,.25,.86])
  f.oval(dark,[0,.8,.92],[.19,.15,.32])
  for(const s of [-1,1]){
   f.oval(accent,[s*.1,.86,1.14],[.04,.03,.06],0,0,true)
   // Two blades carried ahead of the head.
   f.link(hull,[s*.24,.84,.42],[s*.5,1.0,1.0],.09,.7)
   f.link(0x8f86b8,[s*.5,1.0,1.0],[s*.42,.42,1.95],.085,.03,.35)
   f.link(accent,[s*.52,.98,1.02],[s*.43,.46,1.9],.022,.2,1,true)
   for(const [z,reach] of [[.48,.78],[-.5,.72]]){
    f.link(dark,[s*.2,.7,z],[s*reach,.92,z+.1],.075,.8)
    f.link(hull,[s*reach,.92,z+.1],[s*(reach+.12),.02,z+.26],.06,.25)
   }
  }
  for(let j=0;j<4;j++)f.link(0x5a4a8a,[0,.92,.3-j*.36],[0,1.22+.07*j,-.02-j*.42],.06,.02)
  f.link(hull,[0,.72,-.8],[0,1.05,-1.7],.09,.05)
  // Its own see-through finish from the start: cloaking changes opacity, never the pipeline.
  metal.transparent=true
  shimmer=glow(0,.8,.1,2.6,0)
 }else if(kind==='swarmling'){
  const hull=0x4a3320,dark=0x21160d
  f.oval(hull,[0,.34,0],[.3,.2,.36])
  f.oval(dark,[0,.36,.3],[.17,.13,.16])
  f.link(accent,[0,.46,-.05],[0,.92,-.34],.07,.02,1,true)
  f.link(accent,[0,.55,.22],[0,.55,-.2],.1,1,1,true)
  for(const s of [-1,1]){
   f.link(accent,[s*.09,.34,.4],[s*.2,.24,.74],.045,.05,1,true)
   for(let j=0;j<3;j++){
    const z=.24-j*.24
    f.link(dark,[s*.22,.36,z],[s*.5,.5,z+.05],.05,.8)
    f.link(hull,[s*.5,.5,z+.05],[s*.62,.02,z+.1],.04,.2)
   }
  }
 }else if(kind==='sapper'){
  const hull=0x2c2f36,dark=0x14161a,y=1.45
  f.oval(hull,[0,y,0],[.36,.36,.36])
  f.hoop(0x565c68,[0,y,0],.54,.05,pi/2+.25)
  f.hoop(accent,[0,y,0],.44,.022,pi/2+.25,true)
  f.oval(accent,[0,y,.3],[.17,.17,.1],0,0,true)
  f.link(dark,[0,y+.3,0],[0,y+.78,0],.035,.6)
  f.oval(accent,[0,y+.8,0],[.05,.05,.05],0,0,true)
  for(let j=0;j<3;j++){
   const a=j*2*pi/3
   f.link(dark,[Math.sin(a)*.2,y-.26,Math.cos(a)*.2],[Math.sin(a)*.42,y-.72,Math.cos(a)*.42],.07,.1)
  }
  core=glow(0,y,.2,1.5,.7)
 }else{
  const bone=0xb4aec6,dark=0x4a4560
  f.oval(dark,[0,.14,0],[.46,.14,.46])
  f.link(bone,[0,.1,0],[0,2.2,0],.24,.45)
  for(let j=0;j<3;j++)f.hoop(dark,[0,.6+j*.55,0],.24-.035*j,.035,pi/2)
  for(const s of [-1,1]){
   f.link(bone,[s*.12,1.75,0],[s*.72,2.32,-.12],.07,.3)
   f.link(accent,[s*.72,2.32,-.12],[s*.86,2.86,-.16],.035,.1,1,true)
  }
  // The diamond and its halo float clear of the column.
  f.link(accent,[0,2.62,0],[0,3.16,0],.26,0,1,true)
  f.link(accent,[0,2.62,0],[0,2.3,0],.26,0,1,true)
  f.hoop(accent,[0,2.66,0],.56,.03,pi/2,true)
  f.hoop(bone,[0,2.66,0],.66,.022,pi/2)
 }
 const mesh=f.build(root,metal)
 let fade=1
 /** Each frame for a unit that is on the field. `seconds` is the pose clock. */
 function pose(seconds:number,e:Unit,tick:number,motion:boolean,dt:number){
  const left=e.warn?e.warn.at-tick:0
  mesh.position.y=0;mesh.rotation.set(0,0,0)
  if(kind==='shieldbearer'){
   const up=(e.shield||0)>0
   shield!.visible=up
   if(up)pane!.material.opacity=.12+.3*Math.min(1,e.shield!/ROSTER.shieldbearer.shield)+(e.hit>tick?.35:0)
   // Brace behind the shield, then shove it forward on the bash.
   shield!.position.z=e.warn?.kind==='bash'?(left>4?-.12:.45):0
  }else if(kind==='lobber'){
   // Rock back as the canister is loaded.
   mesh.rotation.x=e.warn?.kind==='lob'&&motion?-.28*Math.min(1,1-left/ROSTER.lobber.lob.lead):0
  }else if(kind==='stalker'){
   // Unseen by the auto-aim, never by the player: a faint body and a slow shimmer.
   const target=e.cloak?.2:1
   fade+=(target-fade)*(motion?1-Math.exp(-dt*9):1)
   metal.opacity=fade<.99?fade+(motion?.06*Math.sin(seconds*9+e.id):0):1
   shimmer!.visible=fade<.95
   shimmer!.material.opacity=(1-fade)*(.34+(motion?.14*Math.sin(seconds*6+e.id):0))
   mesh.position.y=e.warn?.kind==='pounce'?-.14:0
  }else if(kind==='swarmling'){
   mesh.position.y=motion?.05*Math.abs(Math.sin(seconds*11+e.id)):0
   if(e.warn?.kind==='lunge')mesh.rotation.x=-.35
  }else if(kind==='sapper'){
   const arming=e.warn?.kind==='arm',lead=ROSTER.sapper.arm.lead
   mesh.position.y=arming?-.55*Math.min(1,1-left/lead):motion?.12*Math.sin(seconds*4+e.id):0
   // Blinks faster and swells until it goes off.
   const blink=arming?.5+.5*Math.sin(seconds*(14+26*(1-left/lead))):.35
   core!.position.y=1.45+mesh.position.y
   core!.material.opacity=arming?.55+.45*blink:.5
   core!.scale.setScalar(arming?1.6+2.2*(1-left/lead)+.5*blink:1.3)
   mesh.rotation.y=motion?seconds*(arming?9:1.6):0
  }else{
   mesh.position.y=motion?.04*Math.sin(seconds*2+e.id):0
  }
 }
 /** The hidden ground pass: show every part once. */
 function prepare(){
  if(shield)shield.visible=true
  if(shimmer){shimmer.visible=true;shimmer.material.opacity=.3}
  if(core)core.visible=true
 }
 return {pose,prepare,mesh,get cloaked(){return fade<.6}}
}
