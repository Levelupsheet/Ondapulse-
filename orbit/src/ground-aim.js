// The desktop cursor reticle, as data (directive V2.0 J-2): how far the strike reaches, the shape
// each ground-targeted move will take, and where it will land for a heading. Sizes are read from
// the rules' frozen tables (`KITS`, `PILOT`) when asked, never copied. No DOM and no three here.
//
// Where a move lands is decided by the rules (server/expedition-sim.js, the aimed branch of a
// pilot's turn) from the heading alone: the nearest hostile in a narrow cone, or a point a few
// metres ahead. That choice uses five numbers the rules do not export; they are mirrored in `AIM`
// below, and orbit/test/ground-aim.test.mjs runs the rules themselves against every prediction
// made here, so a change in the rules fails that test instead of drawing a wrong circle.
import {KITS,PILOT,PILOT_IDS,ULT,kitOf,worldFor} from '../../server/expedition-sim.js'

/** Mirrors of the aimed branch: how far and how wide an aimed input looks for a hostile, how far
 *  ahead a thrown move lands with nobody in the cone, how close a hostile pulls the fire wall, and
 *  the walkable floor. */
export const AIM=Object.freeze({reach:13,half:.42,carry:6,wallSnap:3,bounds:Object.freeze([17,19.5]),step:.7})
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const turn=a=>Math.atan2(Math.sin(a),Math.cos(a))
/** A hostile's body, as the rules size it. @param {{type:string}} e */
export const bodyRadius=e=>e.type==='keeper'?3.47:e.type==='elite'?1.52:e.type==='swarmling'||e.type==='sapper'?.55:1.09
function clear(ax,az,bx,bz,obstacles,radius){
 const dx=bx-ax,dz=bz-az,len=dx*dx+dz*dz||1
 for(const [x,z,r] of obstacles){
  const k=clamp(((x-ax)*dx+(z-az)*dz)/len,0,1)
  if(Math.hypot(ax+k*dx-x,az+k*dz-z)<r+radius)return false
 }
 return true
}

const kitName=kit=>PILOT_IDS.includes(kit)?kit:kitOf(kit)
const cache=new Map()
/** What a kit shows on the ground. `strike` is the aimed strike: `reach` how far it finds a
 *  hostile, `half` the half-angle of that cone, `close` the range inside which it changes (blade,
 *  bash, flamethrower; 0 for none). `shapes` are the ground-targeted moves by button slot:
 *   disc  a circle of radius `r` that lands up to `range` away (frag, meteor)
 *   bar   a wall `length` long and `width` thick across the heading, `ahead` of the pilot (bastion, fire wall)
 *   beam  a strip `length` long and `width` wide from the pilot along the heading (orbital lance)
 *   cone  a wedge of radius `reach` and half-angle `half` from the pilot (seismic slam)
 *   mark  a point beside the hostile in the cone, within `range` (blink strike)
 *  @param {string} kit */
export function reticleShapes(kit){
 const id=kitName(kit)
 if(cache.has(id))return cache.get(id)
 const K=/** @type {any} */(KITS)[id],strike={reach:AIM.reach,half:AIM.half,close:0},shapes=[]
 if(id==='vanguard'){
  strike.reach=Math.max(AIM.reach,PILOT.rail.reach)
  shapes.push({slot:2,move:'frag',type:'disc',r:K.frag.r,range:K.frag.range})
  shapes.push({slot:4,move:'lance',type:'beam',length:K.lance.length,width:K.lance.width})
 }else if(id==='bulwark'){
  strike.close=K.bash.reach
  shapes.push({slot:2,move:'bastion',type:'bar',length:K.bastion.length,ahead:K.bastion.ahead,width:.5,snap:0})
  shapes.push({slot:3,move:'slam',type:'cone',reach:K.slam.reach,half:K.slam.half})
 }else if(id==='wraith'){
  strike.close=K.blade.lunge
  shapes.push({slot:2,move:'blink',type:'mark',range:K.blink.range})
 }else{
  strike.close=K.flame.reach
  shapes.push({slot:2,move:'meteor',type:'disc',r:K.meteor.r,range:K.meteor.range})
  // The rules' `width` is the fire wall's half-width.
  shapes.push({slot:3,move:'firewall',type:'bar',length:K.wall.length,ahead:K.wall.ahead,width:K.wall.width*2,snap:AIM.wallSnap})
 }
 const out=Object.freeze({kit:id,strike:Object.freeze(strike),shapes:Object.freeze(shapes.map(s=>Object.freeze(s)))})
 cache.set(id,out);return out
}

/** The hostile an aimed input acts on: the nearest one alive, not cloaked, in sight, within
 *  `AIM.reach` and inside the cone; or null. `near` is its distance.
 *  @param {{x:number,z:number}} pilot @param {ArrayLike<any>} enemies @param {number} heading radians @param {number} stage
 *  @param {{foe:any,near:number}} [into] */
export function aimTarget(pilot,enemies,heading,stage=1,into={foe:null,near:Infinity}){
 const obstacles=worldFor(stage).obstacles
 into.foe=null;into.near=Infinity
 for(let i=0;i<enemies.length;i++){
  const e=enemies[i],d=Math.hypot(e.x-pilot.x,e.z-pilot.z)
  if(e.hp<=0||e.cloak||d>AIM.reach||d>=into.near||Math.abs(turn(Math.atan2(e.x-pilot.x,e.z-pilot.z)-heading))>AIM.half)continue
  if(!clear(pilot.x,pilot.z,e.x,e.z,obstacles,0))continue
  into.foe=e;into.near=d
 }
 return into
}

const spot={on:false,x:0,z:0,yaw:0}
/** Where a shape lands for a heading, written into `out` (`on` false when it has nowhere to go:
 *  a blink with nobody in reach). `x, z` is the centre of a disc, bar or beam, the pilot for a
 *  cone, the landing point for a mark; `yaw` is the heading.
 *  @param {any} shape @param {{x:number,z:number}} pilot @param {number} heading @param {any} foe @param {number} near @param {number} stage
 *  @param {{on:boolean,x:number,z:number,yaw:number}} [out] */
export function placeShape(shape,pilot,heading,foe,near,stage=1,out=spot){
 const ux=Math.sin(heading),uz=Math.cos(heading),[bx,bz]=AIM.bounds
 out.on=true;out.yaw=heading
 if(shape.type==='disc'){
  if(foe&&near<=shape.range){out.x=foe.x;out.z=foe.z}
  else{const d=Math.min(shape.range,AIM.carry);out.x=clamp(pilot.x+ux*d,-bx,bx);out.z=clamp(pilot.z+uz*d,-bz,bz)}
 }else if(shape.type==='bar'){
  const far=shape.snap&&foe&&near<shape.ahead+shape.snap?near:shape.ahead
  out.x=pilot.x+ux*far;out.z=pilot.z+uz*far
 }else if(shape.type==='beam'){
  out.x=pilot.x+ux*shape.length/2;out.z=pilot.z+uz*shape.length/2
 }else if(shape.type==='cone'){
  out.x=pilot.x;out.z=pilot.z
 }else{
  // Blink: beside the hostile, the far side first, wherever the floor is free.
  out.on=false
  if(!foe||near>shape.range)return out
  const d=near||1,fx=(foe.x-pilot.x)/d,fz=(foe.z-pilot.z)/d,gap=bodyRadius(foe)+AIM.step,obstacles=worldFor(stage).obstacles
  for(const side of [1,-1]){
   const x=clamp(foe.x+fx*gap*side,-bx,bx),z=clamp(foe.z+fz*gap*side,-bz,bz)
   // The rules test the spot with the pilot's own radius.
   if(!clear(x,z,x,z,obstacles,.4899))continue
   out.on=true;out.x=x;out.z=z;out.yaw=Math.atan2(foe.x-x,foe.z-z)
   break
  }
 }
 return out
}

/** Whether the move behind a shape can be used now: its button would do something this tick.
 *  @param {any} shape @param {any} p the pilot @param {number} tick */
export function shapeReady(shape,p,tick){
 if(shape.slot===4)return (p.ult||0)>=ULT
 if(!(tick>=(p.ready?.[shape.slot]||0)))return false
 if(shape.type==='mark')return (p.charges??1)>0
 if(shape.type==='cone')return !p.wind
 return true
}
