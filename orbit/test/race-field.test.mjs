import test from 'node:test'
import assert from 'node:assert/strict'
import {race,bot,tick,order,fieldHome,FIELD_GRACE} from '../../quantum/src/sim.mjs'
import {circuitFor,rollingGrid} from '../../quantum/src/wormhole.mjs'

// Rolling wormhole lap as the flight embeds it: car 0 is the pilot, five rivals follow the rules' own driver.
function lap(stage,drive,limit=600){
 const g=rollingGrid(race(circuitFor(stage),1,'Quick Race',1,[[1,'blue']]),stage),p=g.cars[0]
 let released=0
 while(g.t<limit&&!p.done&&!(released=fieldHome(g)?g.t:0))tick(g,[drive(g,p)])
 return {g,p,rank:order(g).indexOf(p)+1,released}
}
const idle=()=>[0,0,0,0,0,0]
const throttle=()=>[0,1,0,0,0,0]
const skilled=(g,p)=>{const keep=g.level;g.level=5;const b=bot(g,p);g.level=keep;return [b[0],1,0,b[3],0,b[5]]}
const stages=[2,3,4,5,6,7,8,9,12,16]

test('released controls never finish, never place, and are sent back to flight soon after the field is home',()=>{
 for(const stage of stages){
  const {g,p,rank,released}=lap(stage,idle)
  assert.equal(p.done,undefined,'stage '+stage)
  assert.equal(rank,6)
  const last=Math.max(...g.cars.slice(1).map(c=>c.done))
  assert.ok(released>=last+FIELD_GRACE&&released<last+FIELD_GRACE+1,'stage '+stage+' released at '+released)
  // The old behavior held an idle pilot for the full ten-minute server window.
  assert.ok(released<180,'stage '+stage+' took '+released)
 }
})

test('a pilot who holds the throttle and never steers still finishes, last, inside the grace period',()=>{
 for(const stage of stages){
  const {p,rank,released}=lap(stage,throttle)
  assert.ok(p.done>0&&!released,'stage '+stage)
  assert.equal(rank,6,'stage '+stage)
 }
})

test('a pilot driving the rivals\' own line at full throttle reaches the podium on every circuit but one, without rival catch-up',()=>{
 let podiums=0
 for(const stage of stages){
  const {g,p,rank}=lap(stage,skilled)
  assert.ok(p.done>0)
  if(rank<=3)podiums++
  // Rivals run a fixed pace for the stage: none of them may gain speed because the pilot is ahead.
  const again=lap(stage,idle).g.cars.slice(1).map(c=>c.done)
  for(const c of g.cars.slice(1))if(c.done)assert.ok(c.done>=Math.min(...again)-6,'stage '+stage)
 }
 assert.ok(podiums>=stages.length-1,'podiums '+podiums)
})

test('the field-home rule leaves a finished or multi-lap race alone',()=>{
 const g=rollingGrid(race(0,1,'Quick Race',1,[[1,'blue']]),2)
 assert.equal(fieldHome(g),false)
 for(const c of g.cars.slice(1))c.done=10
 g.t=10+FIELD_GRACE-.5;assert.equal(fieldHome(g),false)
 g.t=10+FIELD_GRACE;assert.equal(fieldHome(g),true)
 g.cars[0].done=50;assert.equal(fieldHome(g),false)
 assert.equal(fieldHome({t:999,cars:[{}]}),false)
})
