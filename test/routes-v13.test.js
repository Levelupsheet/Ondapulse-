import test from 'node:test'
import assert from 'node:assert/strict'
import {createSimulation,enableEncounters,gravityCore,leaveOrbit,stepSimulation,touchingGate,wormholeOpen,NEUTRAL_INPUT} from '../server/abyss-simulation.js'
import {worldFor,expedition,stepExpedition,walkingRoute} from '../server/expedition-sim.js'
import {course,race,tick} from '../quantum/src/sim.mjs'
import {rollingGrid} from '../quantum/src/wormhole.mjs'

test('a quiet fork needs steering and can be declined or timed out',()=>{
 for(const dx of [-1,0,1]){
  const s=enableEncounters(createSimulation(72,'green'))
  Object.assign(s.encounter,{phase:'choice',nextStage:2})
  leaveOrbit(s)
  const clock=s.remaining
  assert(!touchingGate(s))
  for(let i=0;i<18;i++)stepSimulation(s,{...NEUTRAL_INPUT,dx})
  assert.equal(touchingGate(s),dx===1)
  assert.equal(wormholeOpen(s),dx>=0)
  if(dx===0){
   assert.equal(s.remaining,clock)
   for(let i=0;i<410;i++)stepSimulation(s,NEUTRAL_INPUT)
   assert(!s.enemies.length&&!wormholeOpen(s))
   for(let i=0;i<15;i++)stepSimulation(s,NEUTRAL_INPUT)
   assert(s.enemies.length)
  }
 }
})
test('a crossing singularity warns, pulls, allows escape, and consumes a lingering pilot',()=>{
 const s=enableEncounters(createSimulation(72,'green',2))
 s.tick=850;s.nextSpawn=s.nextDrop=5000
 assert(gravityCore(s).warning)
 s.tick=1245
 const c=gravityCore(s),p=s.player
 p.x=c.x-p.width/2+32;p.y=c.y-p.height/2
 const safe=structuredClone(s)
 stepSimulation(s,NEUTRAL_INPUT)
 assert(p.vx<0)
 for(let i=0;i<60;i++){
  stepSimulation(s,NEUTRAL_INPUT)
  stepSimulation(safe,{...NEUTRAL_INPUT,dy:-1})
 }
 assert.equal(s.status,'death');assert.equal(safe.status,'active')
})
test('every long circuit is navigable, with level scaling and three working pickups',()=>{
 let previous=0
 for(let id=0;id<8;id++){
  const g=rollingGrid(race(id,1,'Quick Race',1,[]),id+2)
  assert(g.c.length>course(id).length*1.6)
  assert(g.level>previous);previous=g.level
  const p=g.cars[0]
  for(const [i,item] of g.c.items.slice(0,3).entries()){
   Object.assign(p,{x:item.x,s:item.s-1,v:180,h:45,e:10,turbo:0,immune:0})
   const rival=g.cars[1]
   Object.assign(rival,{s:p.s+42,v:220,immune:0})
   tick(g,[[0,1,0,0,0,0]])
   assert.equal(p.itemIndex,i+1)
   if(item.kind==='EMP')assert(rival.v<160)
   if(item.kind==='Aegis')assert(p.h>45&&p.immune>2)
   if(item.kind==='Hyperdrive')assert(p.turbo>2&&p.e===100)
  }
 }
})
test('distinct ground routes support component recovery and upgraded gear',()=>{
 const bosses=new Set()
 for(let stage=1;stage<=3;stage++){
  const map=worldFor(stage),s=expedition('scout',stage,{suit:2,pulse:2,rifle:2})
  bosses.add(map.boss);assert.equal(s.player.hp,144)
  assert.equal(s.planet,map.id)
  s.phase='active'
  for(let i=0;i<2400&&['active','return'].includes(s.phase);i++){
   const p=s.player,goal=s.shard||s.pad||s.enemies[0]||p
   const {next,length}=walkingRoute(p,goal)
   const dx=next.x-p.x,dz=next.z-p.z
   const factor=length>(s.phase==='return'?1:3)?1/(Math.hypot(dx,dz)||1):0
   stepExpedition(s,{x:dx*factor,z:dz*factor,buttons:13})
  }
  assert.equal(s.phase,'extracted',map.id);assert(s.shardTaken);assert(s.loot.includes(2))
 }
 assert.equal(bosses.size,3)
})
