import test from 'node:test'
import assert from 'node:assert/strict'
import {KITS,PILOT_IDS,ULT,expedition,stepExpedition} from '../../server/expedition-sim.js'
import {AIM,reticleShapes,aimTarget,placeShape,shapeReady,bodyRadius} from '../src/ground-aim.js'
import {quantiseAim,aimHeading} from '../src/ground-kit.js'

// A fight with the given hostiles standing still where they are put, the pilot at the middle.
const fight=(kit,foes,stage=1)=>{
 const g=expedition(kit,stage);g.phase='active';g.spawnAt=1e9
 g.enemies=foes.map(([x,z,type='guard'])=>({stage,variant:(stage-1)%3,id:++g.serial,type,x,z,hp:500,max:500,phase:1,next:1e9,hit:0,warn:null}))
 const p=g.player;p.x=0;p.z=0;p.ult=ULT
 return g
}
const near=(a,b,eps=1e-6)=>assert(Math.abs(a-b)<=eps,a+' ≈ '+b)
const predict=(g,kit,slot,aim)=>{
 const heading=aimHeading(aim),shape=reticleShapes(kit).shapes.find(s=>s.slot===slot)
 const t=aimTarget(g.player,g.enemies,heading,g.stage||1,{foe:null,near:Infinity})
 return {shape,t,at:placeShape(shape,g.player,heading,t.foe,t.near,g.stage||1,{on:false,x:0,z:0,yaw:0})}
}
const AIMS=[0,13,64,101,128,190,255]

test('reticle shapes: every ground-targeted move, sized from the rules tables',()=>{
 const by=kit=>Object.fromEntries(reticleShapes(kit).shapes.map(s=>[s.move,s]))
 const v=by('vanguard'),b=by('bulwark'),w=by('wraith'),e=by('ember')
 assert.deepEqual(Object.keys(v),['frag','lance']);assert.deepEqual(Object.keys(b),['bastion','slam']);assert.deepEqual(Object.keys(w),['blink']);assert.deepEqual(Object.keys(e),['meteor','firewall'])
 assert.equal(v.frag.type,'disc');assert.equal(v.frag.r,KITS.vanguard.frag.r);assert.equal(v.frag.range,KITS.vanguard.frag.range)
 assert.equal(v.lance.type,'beam');assert.equal(v.lance.length,KITS.vanguard.lance.length);assert.equal(v.lance.width,KITS.vanguard.lance.width);assert.equal(v.lance.slot,4)
 assert.equal(b.bastion.type,'bar');assert.equal(b.bastion.length,KITS.bulwark.bastion.length);assert.equal(b.bastion.ahead,KITS.bulwark.bastion.ahead)
 assert.equal(b.slam.type,'cone');assert.equal(b.slam.reach,KITS.bulwark.slam.reach);assert.equal(b.slam.half,KITS.bulwark.slam.half)
 assert.equal(w.blink.type,'mark');assert.equal(w.blink.range,KITS.wraith.blink.range)
 assert.equal(e.meteor.type,'disc');assert.equal(e.meteor.r,KITS.ember.meteor.r);assert.equal(e.meteor.range,KITS.ember.meteor.range)
 assert.equal(e.firewall.type,'bar');assert.equal(e.firewall.length,KITS.ember.wall.length);assert.equal(e.firewall.width,KITS.ember.wall.width*2)
 for(const kit of PILOT_IDS){
  const r=reticleShapes(kit)
  assert.equal(r.kit,kit);assert(Object.isFrozen(r)&&Object.isFrozen(r.shapes));assert.equal(reticleShapes(kit),r,'built once')
  assert(r.strike.reach>=AIM.reach&&r.strike.half===AIM.half)
  for(const s of r.shapes)assert([2,3,4].includes(s.slot))
 }
 assert.equal(reticleShapes('bulwark').strike.close,KITS.bulwark.bash.reach);assert.equal(reticleShapes('wraith').strike.close,KITS.wraith.blade.lunge)
 assert.equal(reticleShapes('ember').strike.close,KITS.ember.flame.reach);assert.equal(reticleShapes('vanguard').strike.close,0)
 // The older loadout names resolve to their kits.
 assert.equal(reticleShapes('warden').kit,'bulwark')
})

test('aim target: the rules pick the same hostile, at the cone edge, at the reach and behind cover',()=>{
 // The rules face the pilot at the hostile they chose only when not aimed; aimed, the proof is who is hit.
 for(const [x,z,expected] of [[0,6,true],[0,12.9,true],[0,13.2,false],[2.4,6,true],[2.9,6,false],[-2.4,-6,false]]){
  const g=fight('vanguard',[[x,z]]),t=aimTarget(g.player,g.enemies,0,1)
  assert.equal(!!t.foe,expected,'predicted '+x+','+z)
  const hp=g.enemies[0].hp;g.player.ready[0]=0
  stepExpedition(g,{x:0,z:0,buttons:1,aim:0})
  assert.equal(g.enemies[0].hp<hp,expected,'rules '+x+','+z)
 }
 // Nearest of two in the cone; a dead or cloaked one is passed over.
 const g=fight('vanguard',[[0,9],[1,5],[0,3]])
 assert.equal(aimTarget(g.player,g.enemies,0,1).foe,g.enemies[2])
 g.enemies[2].hp=0;assert.equal(aimTarget(g.player,g.enemies,0,1).foe,g.enemies[1])
 g.enemies[1].cloak=true;assert.equal(aimTarget(g.player,g.enemies,0,1).foe,g.enemies[0])
})

test('frag and meteor: the disc lands where the rules put the zone, on a hostile or carried ahead',()=>{
 for(const [kit,kind] of [['vanguard','frag'],['ember','meteor']])for(const foes of [[],[[0,5]],[[3,3]],[[0,11]],[[-6,-2]],[[16,0]]])for(const aim of AIMS){
  const g=fight(kit,foes),{at}=predict(g,kit,2,aim)
  g.player.ready[2]=0
  stepExpedition(g,{x:0,z:0,buttons:4,aim})
  const z=g.zones.find(o=>o.kind===kind)
  assert(z,kit+' threw');assert(at.on)
  near(at.x,z.x);near(at.z,z.z)
  assert.equal(z.r,reticleShapes(kit).shapes[0].r)
 }
 // Thrown at the edge of the floor the landing is clamped to it, as the rules clamp it.
 const g=fight('vanguard',[]);g.player.x=15;g.player.z=18
 const {at}=predict(g,'vanguard',2,32)
 stepExpedition(g,{x:0,z:0,buttons:4,aim:32})
 const z=g.zones.find(o=>o.kind==='frag');near(at.x,z.x);near(at.z,z.z);assert(z.x<=AIM.bounds[0]&&z.z<=AIM.bounds[1])
})

test('fire wall and bastion: the bar is centred, turned and as long as the rules make it',()=>{
 for(const [kit,kind,slot,bit] of [['ember','firewall',3,8],['bulwark','bastion',2,4]])for(const foes of [[],[[0,2.5]],[[0,5]],[[0,8.5]],[[4,4]]])for(const aim of AIMS){
  const g=fight(kit,foes),{at,shape}=predict(g,kit,slot,aim)
  g.player.ready[slot]=0
  stepExpedition(g,{x:0,z:0,buttons:bit,aim})
  const z=g.zones.find(o=>o.kind===kind)
  assert(z,kit+' placed');assert(at.on)
  near(at.x,(z.x+z.x2)/2);near(at.z,(z.z+z.z2)/2)
  near(Math.hypot(z.x2-z.x,z.z2-z.z),shape.length)
  // Across the heading: the bar's own direction is at right angles to the aim.
  near((z.x2-z.x)*Math.sin(at.yaw)+(z.z2-z.z)*Math.cos(at.yaw),0)
  if(kind==='firewall')near(z.w*2,shape.width)
 }
})

test('orbital lance: the beam starts at the pilot and runs the rules\' length along the aim',()=>{
 for(const aim of AIMS){
  const g=fight('vanguard',[[0,7]]),{at,shape}=predict(g,'vanguard',4,aim)
  stepExpedition(g,{x:0,z:0,buttons:16,aim})
  const z=g.zones.find(o=>o.kind==='lance')
  assert(z,'lance fired')
  near(at.x,z.x+z.ux*z.length/2);near(at.z,z.z+z.uz*z.length/2)
  near(Math.sin(at.yaw),z.ux);near(Math.cos(at.yaw),z.uz)
  assert.equal(shape.length,z.length);assert.equal(shape.width,z.width)
 }
})

test('blink: the mark is where the pilot arrives, and shows nothing when the rules would not blink',()=>{
 for(const foes of [[[0,5]],[[2,6]],[[0,7.9]],[[0,8.4]],[[0,5,'elite']],[[0,6,'swarmling']],[[5,0]],[]])for(const aim of [0,10,64]){
  const g=fight('wraith',foes),{at}=predict(g,'wraith',2,aim)
  g.player.ready[2]=0
  const before=KITS.wraith.blink.charges
  stepExpedition(g,{x:0,z:0,buttons:4,aim})
  const blinked=g.player.charges<before
  assert.equal(at.on,blinked,JSON.stringify(foes)+' aim '+aim)
  if(blinked){near(at.x,g.player.x,1e-3);near(at.z,g.player.z,1e-3)}
 }
 // The gap is the hostile's body plus a step.
 const g=fight('wraith',[[0,5,'elite']]),{at}=predict(g,'wraith',2,0)
 near(at.z-5,bodyRadius({type:'elite'})+AIM.step)
})

test('ready: a shape is lit only when its button would do something',()=>{
 const g=fight('wraith',[[0,5]]),p=g.player,[blink]=reticleShapes('wraith').shapes
 p.ready[2]=0;assert(shapeReady(blink,p,g.tick))
 p.charges=0;assert(!shapeReady(blink,p,g.tick));p.charges=2
 p.ready[2]=g.tick+30;assert(!shapeReady(blink,p,g.tick));assert(shapeReady(blink,p,g.tick+30))
 const lance=reticleShapes('vanguard').shapes.find(s=>s.slot===4)
 assert(shapeReady(lance,{ult:ULT,ready:[0,0,0,0]},0));assert(!shapeReady(lance,{ult:ULT-1,ready:[0,0,0,0]},0))
})

test('the reticle draws the heading the rules receive: 256ths of a turn',()=>{
 for(let i=0;i<64;i++){
  const h=-Math.PI+i*.0991,sent=quantiseAim(h)
  assert(Math.abs(Math.atan2(Math.sin(aimHeading(sent)-h),Math.cos(aimHeading(sent)-h)))<=Math.PI/256+1e-9)
 }
})
