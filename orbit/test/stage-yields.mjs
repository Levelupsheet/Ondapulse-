// Synthetic ledger and input sensitivity study. Never use external identities or a database.
import assert from 'node:assert/strict'
import {createSimulation,enableEncounters,stepSimulation,extractionOpen,rewardPoints} from '../../server/abyss-simulation.js'
import {hull,launch,loadWarps,buyWarp,settle,repair,WARP_PRICE} from '../../server/abyss-progress.js'

const runs=[]
function trial(stage,color,level,gear,seed,interval){
  const ship={color,shipNum:1},key='1-'+color
  const xp=125*level*(level-1)
  const ledger={shards:9000,hulls:{[key]:{xp,stage,gear,repairs:3}}}
  assert(buyWarp(ledger))
  const start=launch(ledger,ship)
  assert.equal(start.level,level)
  const s=enableEncounters(createSimulation(seed,color,stage,level,gear))
  const run={ship,simulation:s}
  loadWarps(run,start)
  let target,dry=0,streak=0,worst=0,patch=0,supply=0
  while(s.status==='active'&&s.tick<13500){
    // The slower policy only sees the screen every 12 ticks (200 ms)
    // and holds its last target in between. Neither controller sees the future.
    if(s.tick%interval===0){
      const e=s.boss||s.enemies.find(e=>e.y<990)
      const x=e?e.x+e.width/2:360+200*Math.sin(s.tick/45)
      target={x:Math.min(720,Math.max(0,x)),y:1090}
    }
    const control={dx:0,dy:0,fire:true,target}
    if(extractionOpen(s)&&s.sheetPickup&&!s.bossShard)control.use='warp'
    const seen=s.pickupSeq
    stepSimulation(s,control)
    if(s.pickupSeq!==seen){
      if(s.pickup.kind==='repair')patch++
      if(s.pickup.kind==='ammo')supply++
    }
    if(!s.ammo){dry++;worst=Math.max(worst,++streak)}else streak=0
  }
  assert(['timeout','death','extracted'].includes(s.status),s.status)
  settle(ledger,run)
  const record=hull(ledger,ship)
  const secured=s.status==='death'?0:s.loot
  assert.equal(ledger.shards,9000-WARP_PRICE+secured)
  assert.equal(record.xp,xp+rewardPoints(s))
  assert.equal(record.disabled,s.status==='death')
  assert.equal(record.stage,stage+Number(s.status==='extracted'))
  if(s.status==='extracted')assert.equal(s.bossCargo,2)
  if(record.cost){
    assert(repair(ledger,ship))
    assert.equal(hull(ledger,ship).repairs,4)
    assert.equal(hull(ledger,ship).damage,0)
  }
  assert.equal(ledger.shards,9000+secured-WARP_PRICE-record.cost)
  runs.push({stage,color,level,gear,seed,interval,status:s.status,tick:s.tick,shots:s.shots,
    hitEvents:s.hits,patch,supply,dry,worst,secured,repair:record.cost,delta:ledger.shards-9000})
}
for(const stage of [4,8,12,16])
  for(const [level,gear] of [[1,0],[8,1],[18,3]])
    for(const color of ['red','green','blue','orange','purple'])
      for(const interval of [1,12])
        for(let seed=123;seed<131;seed++)trial(stage,color,level,gear,seed,interval)
assert.equal(runs.length,960)
console.log(JSON.stringify(runs))
