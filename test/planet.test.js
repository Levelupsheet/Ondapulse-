import test from 'node:test'
import assert from 'node:assert/strict'
import {startAuthority,advanceAuthority} from '../server/abyss-authority.js'
import {enableEncounters} from '../server/abyss-simulation.js'
import {parseExpedition,operatePlanet} from '../server/expedition.js'
import {recoverySite,validateManifest,OUTPOST,expedition,stepExpedition} from '../server/expedition-sim.js'
import {pilot} from './pilot.js'
export {pilot}
test('content validation and controlled inputs',()=>{
 assert.throws(()=>validateManifest({...OUTPOST,version:8}))
 const id=startAuthority(1).runId
 const input={action:'planet',op:'input',stage:1,seq:1,input:{x:0,z:1,buttons:2},runId:id}
 assert(parseExpedition(input))
 for(const bad of [{hp:1},{input:{x:2,z:0,buttons:1}},{seq:0},{time:40},{input:{...input.input,loot:[1]}}])assert.equal(parseExpedition({...input,...bad}),null)
})
test('real steps clear the outpost with two boss phases, no settlement on kill, held extraction at ship',()=>{
 for(const kit of ['warden','scout']){
  const g=expedition(kit);g.phase='active';let second=false,returned=false
  for(let i=0;i<3600&&g.phase!=='extracted';i++){
   stepExpedition(g,pilot(g))
   if(g.enemies.some(e=>e.phase===2))second=true
   if(g.phase==='return'&&g.progress===0)returned=true
  }
  assert(second&&returned);assert.equal(g.phase,'extracted');assert.equal(g.progress,90)
 }
})
test('serialized checkpoint, pause, duplicate input, receipt, idempotent return and rollback',()=>{
 let run=startAuthority(1000);run.ship={shipNum:1,color:'blue'}
 const inv={shards:101,hulls:{}},s=enableEncounters(run.simulation)
 const cmd=(op,t,extra={})=>operatePlanet(run,{runId:run.runId,stage:1,op,loadout:'scout',...extra},t,inv)
 assert.equal(cmd('land',1100).status,409)
 Object.assign(s.encounter,{cleared:1,phase:'choice',until:800});s.stage=2
 const checkpoint=structuredClone(s)
 assert.equal(cmd('land',1100).status,200);cmd('activate',1300);cmd('pause',1400)
 run=JSON.parse(JSON.stringify(run))
 assert(cmd('resume',5000).data.paused)
 cmd('activate',5200)
 let t=5200,seq=0
 for(;t<160000&&run.visit.state.phase!=='extracted';){
  const g=run.visit.state
  if(g.phase==='return')assert(!inv.artifacts)
  const input=pilot(g);t+=100;seq++
  const r=cmd('input',t,{seq,input});assert.equal(r.status,200)
  assert.deepEqual(cmd('input',t+2,{seq,input}),r)
 }
 assert.equal(run.visit.state.phase,'extracted')
 assert.deepEqual(Object.values(inv.artifacts),[1,1,1]);assert.equal(inv.shards,102)
 assert.deepEqual(cmd('space',t+5),cmd('space',t+8))
 assert.equal(cmd('land',t+50).status,409);assert.equal(run.simulation.player.hp,checkpoint.player.hp)
 assert.equal(run.simulation.loot,checkpoint.loot)
 const returned=cmd('resume',t+4000)
 assert.equal(returned.status,200)
 assert.equal(returned.data.space.stage,2)
 const stale=structuredClone(run)
 const next={action:'input',runId:run.runId,sequence:run.sequence+1,input:{dx:0,dy:0,fire:false}}
 const first=advanceAuthority(run,next,t+4700)
 assert.equal(first.state.status,'active')
 assert.equal(first.state.tick,checkpoint.tick)
 assert.equal(first.state.enemies.length,0)
 assert.equal(cmd('resume',t+4750).status,409)
 assert.deepEqual(advanceAuthority(run,next,t+4800).state,first.state)
 // Three seconds late: refused until the page resumes (a solo flight may be paused), ended once the reconnect window has passed.
 assert.equal(advanceAuthority(run,{...next,sequence:next.sequence+1},t+7800).status,409)
 assert.equal(advanceAuthority(run,{...next,sequence:next.sequence+1},t+4800+20001).state.status,'abandoned')
 assert.equal(advanceAuthority(stale,next,t+91000).state.status,'abandoned')
 assert.equal(inv.shards,102)
})
test('local boarding under edge, wall and obstructed final hits, including a serialized resume',()=>{
 for(const [x,z] of [[0,0],[12,-19],[-13,-20],[-4,-7],[7,11],[-8,2],[12,19],[5,-8],[0,-15]]){
  const boss={x,z},player={x:Math.max(-12,Math.min(12,x)),z:z>0?z-4:z+4}
  const site=recoverySite(boss,player)
  assert.deepEqual(site,recoverySite(boss,player))
  const {pad,shard}=site
  assert(Math.hypot(pad.x-x,pad.z-z)<=20.01)
  assert(Math.hypot(shard.x-pad.x,shard.z-pad.z)>=5)
  assert(Math.hypot(pad.x,pad.z-17)>=6)
  assert(Math.hypot(player.x-pad.x,player.z-pad.z)>=4.2)
  for(const [ox,oz,r] of OUTPOST.obstacles){
   assert(Math.hypot(ox-pad.x,oz-pad.z)>r+3)
   assert(Math.hypot(ox-shard.x,oz-shard.z)>r+.49)
  }
  for(const [ox,oz] of OUTPOST.hazards)assert(Math.hypot(ox-pad.x,oz-pad.z)>4.6)
 }
 const g=expedition();g.phase='active'
 for(let t=0;t<2000&&g.phase==='active';t++)stepExpedition(g,pilot(g))
 assert(g.shard&&!g.shardTaken&&g.pad&&g.defeat)
 const saved=JSON.parse(JSON.stringify(g))
 for(let t=0;t<500&&saved.progress<45;t++)stepExpedition(saved,pilot(saved))
 assert(saved.shardTaken&&!saved.shard);assert.equal(saved.progress,45)
 for(let t=0;t<25;t++)stepExpedition(saved,{x:0,z:1,buttons:0})
 assert.equal(saved.progress,0)
 for(let t=0;t<300&&saved.phase!=='extracted';t++)stepExpedition(saved,pilot(saved))
 assert.equal(saved.phase,'extracted')
})
test('one safe solo reconnect after a lost leave, fresh six-second choice and no rollback after boarding',()=>{
 const run=startAuthority(1000,88);run.ship={shipNum:1,color:'blue'}
 const s=enableEncounters(run.simulation)
 Object.assign(s.encounter,{phase:'choice',cleared:1,nextStage:2,until:60})
 const body={runId:run.runId,op:'offer',action:'planet',stage:1}
 const use=(op='offer',now=66000)=>operatePlanet(run,{...body,op},now,{shards:50})
 assert(parseExpedition(body))
 assert.equal(use('offer',92000).status,409)
 run.match={other:'partner',until:70000,seen:65000}
 assert.equal(use().status,409)
 run.match={eligible:true,seen:3200}
 const result=use()
 assert.equal(result.status,200)
 assert.equal(result.data.space.stage,1)
 assert.equal(result.data.space.resumedOffer,true)
 assert.equal(use('offer',66500).data.space.tick,result.data.space.tick)
 assert.equal(run.lastAt,66000)
 assert.equal(use('land',66100).status,200)
 assert.equal(use('offer',66150).status,409)
 assert.equal(use('abort',66200).data.space.stage,2)
 assert.equal(use('offer',66300).status,409)
})
