import test from 'node:test'
import assert from 'node:assert/strict'
import {hull,launch,settle} from '../server/abyss-progress.js'
import {createSimulation} from '../server/abyss-simulation.js'

// The extraction checkpoint (web directive V1.6 section 0.1) is the stage kept on the hull record.
const ship={shipNum:2,color:'blue'}
const ended=(status,stage,loot=30)=>{const s=createSimulation(7,'blue',stage,1,0);s.status=status;s.loot=loot;return {ship,loaner:false,simulation:s}}
const fresh=()=>({shards:0,hulls:{}})

test('only a successful extraction moves the checkpoint and banks the loot',()=>{
 const p=fresh()
 settle(p,ended('extracted',6))
 assert.equal(hull(p,ship).stage,6);assert.equal(hull(p,ship).saved,true);assert.equal(p.shards,30)
 settle(p,ended('death',11))
 assert.equal(hull(p,ship).stage,6,'death keeps the last confirmed checkpoint')
 assert.equal(p.shards,30,'death banks nothing')
 for(const status of ['abandoned','expired']){
  const before=JSON.stringify(p.hulls)
  const q=JSON.parse(JSON.stringify(p));settle(q,ended(status,14,0))
  assert.equal(hull(q,ship).stage,6,status+' keeps the checkpoint')
  assert.equal(JSON.stringify(p.hulls),before)
 }
})
test('Continue starts at the extracted stage; New Game starts at 1 and replaces the checkpoint only when launched',()=>{
 const p=fresh()
 settle(p,ended('extracted',6))
 p.hulls['2-blue'].disabled=false
 assert.equal(launch(p,ship).stage,6)
 assert.equal(hull(p,ship).stage,6,'reading the hangar or continuing does not change it')
 const again=launch(p,ship,true)
 assert.equal(again.stage,1)
 assert.equal(hull(p,ship).stage,1);assert.equal(hull(p,ship).saved,false)
 assert.equal(p.shards,30,'New Game keeps banked shards')
 assert.equal(again.level,hull(p,ship).level,'and the hull keeps its level')
})
test('a later extraction at a lower stage is the new checkpoint, never an inferred higher one',()=>{
 const p=fresh()
 settle(p,ended('extracted',9));p.hulls['2-blue'].disabled=false
 settle(p,ended('extracted',3))
 assert.equal(hull(p,ship).stage,3)
})
