import test from 'node:test'
import assert from 'node:assert/strict'
import {hull,launch,settle,repair,shipLost} from '../server/abyss-progress.js'
import {replaceDestroyed} from '../server/abyss-respin.js'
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
// Owner rule, 23 December 2026: a singularity takes the ship and everything held.
test('a ship pulled into a singularity is destroyed with its unbanked loot; the wreck records the level it was on',()=>{
 const p=fresh()
 settle(p,ended('extracted',6))
 const caught=ended('death',9,40);caught.simulation.collapse={x:1,y:1,start:1}
 assert.equal(shipLost(caught.simulation),true)
 settle(p,caught)
 const h=hull(p,ship)
 assert.equal(h.destroyed,true);assert.equal(h.stage,9);assert.equal(h.saved,true);assert.equal(p.shards,30)
 assert.equal(launch(p,ship),null,'a wreck cannot launch, not even as a loaner')
 assert.equal(repair(p,ship),false,'and cannot be repaired')
})
test('leaving the flight while the singularity has the ship does not save the hull or the loot',()=>{
 for(const status of ['abandoned','expired','timeout']){
  const p=fresh(),run=ended(status,4,25);run.simulation.collapse={x:1,y:1,start:1}
  settle(p,run)
  assert.equal(hull(p,ship).destroyed,true,status);assert.equal(p.shards,0,status);assert.equal(hull(p,ship).stage,4,status)
 }
 const safe=ended('death',4);assert.equal(shipLost(safe.simulation),false,'an ordinary death is a repair, not a loss')
 const loan=fresh(),run=ended('death',4);run.simulation.collapse={x:1,y:1,start:1}
 settle(loan,{...run,loaner:true});assert.deepEqual(loan.hulls,{},'a loaner is never the pilot\'s hull to lose')
})
test('the free replacement offers the level the lost hull was on, or a new game, with a fresh hull',async()=>{
 const progression={shards:30,hulls:{'2-blue':{xp:900,gear:2,stage:6,saved:true,destroyed:true,disabled:true}}}
 let active={ship_number:2,color:'blue'},saved=null
 const ships=[{ship_number:2,color:'blue'}]
 const db={release(){},async query(sql,a=[]){
  if(['BEGIN','COMMIT','ROLLBACK'].includes(sql))return {rows:[]}
  if(sql.startsWith('SELECT subject'))return {rows:[{subject:a[0]}]}
  if(sql.includes('sheet_abyss_respin_orders')||sql.includes('sheet_abyss_authoritative_runs'))return {rows:[]}
  if(sql.startsWith('SELECT ship_number,color,progression'))return {rows:[{...active,progression}]}
  if(sql.startsWith('SELECT ship_number'))return {rows:ships}
  if(sql.startsWith('DELETE FROM sheet_abyss_owned_ships')){ships.splice(0,1);return {rows:[]}}
  if(sql.startsWith('INSERT INTO sheet_abyss_owned_ships')){ships.push({ship_number:a[1],color:a[2]});return {rows:[]}}
  if(sql.startsWith('UPDATE sheet_abyss_profiles')){active={ship_number:a[1],color:a[2]};saved=JSON.parse(a[3]);return {rows:[]}}
  throw Error(sql)
 }}
 const r=await replaceDestroyed({connect:async()=>db},'google:1',ship)
 assert.equal(r.status,200);assert.equal(r.data.stage,6)
 const next=r.data.ship
 assert.notDeepEqual(next,ship)
 const h=hull(saved,next)
 assert.deepEqual([h.stage,h.saved,h.xp,h.gear,h.level,h.disabled],[6,true,0,0,1,false])
 assert.equal(h.destroyed,undefined);assert.equal(launch(saved,next).stage,6)
 assert.equal(launch(structuredClone(saved),next,true).stage,1,'New game starts at level 1')
 assert.equal(saved.hulls['2-blue'],undefined);assert.equal(saved.retired['2-blue'].xp,900)
 assert.equal(saved.shards,30,'the bank is untouched')
})
test('a later extraction at a lower stage is the new checkpoint, never an inferred higher one',()=>{
 const p=fresh()
 settle(p,ended('extracted',9));p.hulls['2-blue'].disabled=false
 settle(p,ended('extracted',3))
 assert.equal(hull(p,ship).stage,3)
})
