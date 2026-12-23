import test from 'node:test'
import assert from 'node:assert/strict'
import {enableEncounters,createSimulation,gravityCore,stepSimulation,extractionOpen,rewardPoints} from '../server/abyss-simulation.js'
import {launch,hull,settle,repair,buyWarp,loadWarps,WARP_PRICE} from '../server/abyss-progress.js'

test('three owned hulls keep independent gear, damage, XP and resume checkpoints across four missions each',()=>{
 const roster=['green','orange','blue'].map((color,index)=>({shipNum:index+1,color}))
 const account={shards:900,hulls:Object.fromEntries(roster.map(s=>[s.shipNum+'-'+s.color,{xp:7000,gear:0,stage:1}]))}
 for(const stage of [1,2,3,4])for(const ship of roster){
  const before=hull(account,ship),others=roster.filter(s=>s!==ship)
  const frozen=others.map(other=>hull(account,other)),initial=account.shards
  assert.equal(before.stage,stage)
  assert(buyWarp(account))
  const f=launch(account,ship)
  assert.equal(f.loaner,false)
  const s=enableEncounters(createSimulation(123,ship.color,f.stage,f.level,f.gear))
  const run={ship,simulation:s}
  loadWarps(run,f)
  assert.equal(s.player.hp,s.player.maxHP)
  assert.equal(s.wear,before.damage)
  while(s.status==='active'&&s.tick<12000){
   const t=s.boss||s.enemies.find(e=>e.y<990)
   const x=t?t.x+t.width/2:360+200*Math.sin(s.tick/45)
   const control={dx:0,dy:0,fire:true,target:{x:Math.max(0,Math.min(720,x)),y:1090+60*Math.sin(s.tick/10)}}
   const core=gravityCore(s)
   if(core?.sweep)control.target.y=535+50*Math.sin(s.tick/5)
   if(extractionOpen(s)&&s.sheetPickup&&!s.bossShard)control.use='warp'
   stepSimulation(s,control)
  }
  assert.equal(s.status,'extracted',ship.color+' stage '+stage)
  assert.equal(s.stage,stage+1)
  assert.equal(s.bossCargo,stage===4?2:1)
  settle(account,run)
  const after=hull(account,ship)
  assert.equal(after.stage,stage+1)
  assert.equal(after.gear,stage===4?1:0)
  assert.equal(after.xp,before.xp+rewardPoints(s))
  assert.equal(after.damage,s.wear)
  assert.equal(account.shards,initial-WARP_PRICE+s.loot)
  if(stage>=2&&after.damage){
   assert(repair(account,ship))
   assert.equal(hull(account,ship).damage,0)
   assert.equal(account.shards,initial-WARP_PRICE+s.loot-after.cost)
  }
  assert.deepEqual(others.map(other=>hull(account,other)),frozen)
 }
})
