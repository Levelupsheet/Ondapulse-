import test from 'node:test'
import assert from 'node:assert/strict'
import {startAuthority} from '../server/abyss-authority.js'
import {enableEncounters} from '../server/abyss-simulation.js'
import {parseExpedition,operatePlanet} from '../server/expedition.js'
import {validateManifest,OUTPOST,expedition,stepExpedition} from '../server/expedition-sim.js'
export function pilot(g){
 const p=g.player
 const target=g.phase==='return'?OUTPOST.extraction:g.enemies[0]??p
 const dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz)
 const m=d>(g.phase==='return'?1:3)?1/d:0
 return {x:dx*m,z:dz*m,buttons:13}
}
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
 assert.deepEqual(Object.values(inv.artifacts),[1,1,1]);assert.equal(inv.shards,101)
 assert.deepEqual(cmd('space',t+5),cmd('space',t+8))
 assert.equal(cmd('land',t+50).status,409);assert.equal(run.simulation.player.hp,checkpoint.player.hp)
 assert.equal(run.simulation.loot,checkpoint.loot)
})
