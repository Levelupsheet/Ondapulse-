// Replay real, uninterrupted waves. Fixed pilots isolate steering sensitivity.
// These observations do not predict human completion rates or authorize tuning.
import assert from 'node:assert/strict'
import {createSimulation,enableEncounters,stepSimulation,encounterAt,TICK_HZ} from '../../server/abyss-simulation.js'
import {expedition,stepExpedition,HZ} from '../../server/expedition-sim.js'

function wave(stage,seed,color,close){
 const sim=enableEncounters(createSimulation(seed,color,stage,18,3)),fights=[]
 let dry=0
 while(sim.status==='active'&&sim.encounter.phase!=='choice'&&sim.tick<13500){
  const b=sim.boss,p=sim.player
  const target=b||sim.enemies.find(e=>e.y<990)
  const x=target?target.x+target.width/2:360+200*Math.sin(sim.tick/45)
  const y=close&&b?.kind==='rift'?730:1090
  if(b&&fights.at(-1)?.kind!==b.kind){
   const spec=encounterAt(stage,b.major)
   fights.push({kind:b.kind,major:b.major,hp:b.maxHP,start:sim.tick,warningTicks:spec.warning,
    entry:p.hp,damage:0,healed:0,attacks:0,phases:new Set(),modes:new Set(),repairs:0,dry:0})
  }
  const f=fights.at(-1),prev=p.hp,pickups=sim.pickupSeq
  stepSimulation(sim,{dx:0,dy:0,fire:true,target:{x:Math.max(0,Math.min(720,x)),y}})
  if(!sim.ammo)dry++
  if(!b)continue
  f.damage+=Math.max(0,prev-p.hp)
  f.healed+=Math.max(0,p.hp-prev)
  f.phases.add(b.hp/b.maxHP>2/3?1:b.hp/b.maxHP>1/3?2:3)
  if(b.warning)f.modes.add(b.warning.mode)
  f.attacks=b.attackIndex
  if(!sim.ammo)f.dry++
  if(pickups!==sim.pickupSeq&&sim.pickup.kind==='repair')f.repairs++
  if(!sim.boss){
   f.kill=(sim.tick-f.start)/TICK_HZ
   f.dps=f.hp/f.kill
   f.drop=!!sim.bossShard
  }
 }
 return {attempts:fights,status:sim.encounter.phase==='choice'?'clear':sim.status,dry}
}
const mean=values=>values.length?+(values.reduce((a,b)=>a+b,0)/values.length).toFixed(2):null
const rows=[]
for(const stage of [1,2,3,4,8,12,16])for(const color of ['red','green','blue','orange','purple']){
 for(const close of (stage===8?[false,true]:[false])){
  const runs=Array.from({length:8},(_,i)=>wave(stage,123+i,color,close))
  for(const major of (stage%4===0?[false,true]:[false])){
   const spec=encounterAt(stage,major)
   const battles=runs.flatMap(r=>r.attempts).filter(b=>b.major===major)
   const won=battles.filter(b=>b.kill)
   const avg=k=>mean(battles.map(b=>b[k]))
   rows.push({stage,color,close,kind:spec.kind,hp:spec.hp,runs:runs.length,engaged:battles.length,
    kills:won.length,drops:won.filter(b=>b.drop).length,stageClears:runs.filter(r=>r.status==='clear').length,
    seconds:mean(won.map(b=>b.kill)),effectiveDps:mean(won.map(b=>b.dps)),damage:avg('damage'),
    restored:avg('healed'),repairs:avg('repairs'),volleyCount:avg('attacks'),phase3:battles.filter(b=>b.phases.has(3)).length,
    modes:[...new Set(battles.flatMap(b=>[...b.modes]))],warningTicks:spec.warning,dryTicks:avg('dry')})
  }
 }
}
function ground(kit,buttons){
 const g=expedition(kit)
 g.phase='active' // Same activation as a successful descent.
 let start=0,hp=0,damage=0,restored=0,warnings=0,previous,second=false
 while(g.phase==='active'&&g.tick<5400){
  const boss=g.enemies.find(e=>e.type==='keeper')
  const p=g.player,target=g.enemies[0]||p
  const x=target.x-p.x,z=target.z-p.z,d=Math.hypot(x,z),m=d>3?1/d:0
  if(boss&&!start){start=g.tick;hp=boss.hp}
  const prev=p.hp
  stepExpedition(g,{x:x*m,z:z*m,buttons})
  if(!boss)continue
  if(boss.warn&&boss.warn!==previous)warnings++
  previous=boss.warn;second||=boss.phase===2
  damage+=Math.max(0,prev-p.hp);restored+=Math.max(0,p.hp-prev)
 }
 const seconds=start?(g.tick-start)/HZ:null
 return {kit,buttons,hp,phase:g.phase,seconds,damage,restored,warnings,second,drop:!!g.shard,
  effectiveDps:seconds&&g.defeat?+(hp/seconds).toFixed(2):null}
}
const keeper=['scout','warden'].flatMap(kit=>[1,5,13].map(buttons=>ground(kit,buttons)))
assert.equal(new Set(rows.map(r=>r.kind)).size,8)
assert.ok(rows.every(r=>r.kills<=r.engaged&&r.engaged<=r.runs))
console.log(JSON.stringify({level:18,gear:3,seeds:[123,130],rows,keeper},null,2))
