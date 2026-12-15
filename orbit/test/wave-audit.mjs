// Score the same input stream across seeds. All cases use normal movement,
// spawns, damage, healing, immunity and game clocks, with no state injection.
import {createSimulation,enableEncounters,stepSimulation,gravityCore} from '../../server/abyss-simulation.js'
import assert from 'node:assert/strict'
const centre=e=>({x:e.x+e.width/2,y:e.y+e.height/2})
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const stages=[3,8,14,22,28,50,80]
for(const stage of stages){
 const totals={stage,arrivals:0,stacked:0,nearPilot:0,maxMobs:0,maxHostile:0,coreTicks:0,repairs:0,ammo:0,empty:0,ticks:0}
 for(let seed=701;seed<733;seed++){
  const s=enableEncounters(createSimulation(seed,seed%2?'orange':'green',stage,12,2))
  while(s.status==='active'&&s.encounter.phase==='wave'&&s.tick<3600){
   const preferred=s.powerups.find(a=>['repair','ammo'].includes(a.kind)&&a.y>640)
   const target=preferred||s.enemies.find(e=>e.y<960)
   const x=target?centre(target).x:360+310*Math.sin(s.tick/34)
   const y=preferred?centre(preferred).y:1090+90*Math.sin(s.tick/13)
   const seq=s.pickupSeq
   stepSimulation(s,{dx:0,dy:0,fire:true,target:{x:Math.max(0,Math.min(720,x)),y:Math.min(1190,y)}})
   totals.ticks++
   if(seq!==s.pickupSeq){
    if(s.pickup.kind==='repair')totals.repairs++
    if(s.pickup.kind==='ammo')totals.ammo++
   }
   if(!s.ammo)totals.empty++
   if(gravityCore(s))totals.coreTicks++
   totals.maxMobs=Math.max(totals.maxMobs,s.enemies.length)
   totals.maxHostile=Math.max(totals.maxHostile,s.enemyBullets.length)
   for(const e of s.enemies){
    if(e.born!==s.tick||e.width<32)continue
    const mid=centre(e)
    totals.arrivals++
    if(distance(centre(s.player),mid)<(s.player.width+e.width)/2)totals.nearPilot++
    if(s.enemies.some(o=>o.id!==e.id&&distance(mid,centre(o))<(o.width+e.width)*.48))totals.stacked++
   }
  }
 }
 console.log(JSON.stringify(totals))
 assert.equal(totals.nearPilot,0)
 assert(totals.maxHostile<=64)
}
