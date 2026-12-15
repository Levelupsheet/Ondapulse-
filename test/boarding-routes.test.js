import test from 'node:test'
import assert from 'node:assert/strict'
import {OUTPOST,recoverySite,walkingRoute} from '../server/expedition-sim.js'

const valid=(a,r=.49)=>OUTPOST.obstacles.every(([x,z,w])=>Math.hypot(a.x-x,a.z-z)>=w+r-1e-5)
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
test('both suit speeds, all four approaches and every clear metre of the refinery have a safe recovery route',()=>{
 let count=0,detours=0
 const times=[]
 for(let x=-13;x<=13;x++)for(let z=-20;z<=20;z++){
  const boss={x,z}
  if(!valid(boss))continue
  for(const [dx,dz] of [[4,0],[0,4],[-4,0],[0,-4]]){
   const player={x:Math.min(13,Math.max(-13,x+dx)),z:Math.min(20,Math.max(-20,z+dz)),heavy:!!dz}
   if(!valid(player))continue
   const {pad,shard}=recoverySite(boss,player)
   assert(pad&&shard)
   assert(valid(pad,3.1)&&valid(shard,.6))
   assert(Math.abs(pad.x)<=9.91&&Math.abs(pad.z)<=16.91)
   assert(distance(pad,boss)<=20.01&&distance(pad,player)>=4.2&&distance(pad,shard)>=5)
   assert(distance(pad,OUTPOST.extraction)>=6)
   assert(Math.hypot(pad.x-OUTPOST.cache[0],pad.z-OUTPOST.cache[1])>=4.1)
   for(const [x,z] of OUTPOST.hazards)assert(distance(pad,{x,z})>=4.7)
   assert(Number.isFinite(walkingRoute(player,shard).length))
   const leg=walkingRoute(shard,pad)
   assert(Number.isFinite(leg.length)&&leg.length>=distance(shard,pad)-.001)
   if(leg.next!==pad){
    detours++
    // Follow the actual guidance around a column. No marker may point back
    // at the same waypoint or instruct the pilot to cut through an obstacle.
    let point=shard
    for(let i=0;i<12&&point!==pad;i++){
     const {next}=walkingRoute(point,pad)
     assert(distance(next,point)>.01)
     for(let k=1;k<=40;k++)assert(valid({x:point.x+(next.x-point.x)*k/40,z:point.z+(next.z-point.z)*k/40}))
     point=next
    }
    assert.equal(point,pad)
   }
   times.push(leg.length/(player.heavy?5.35:6.4))
   count++
  }
 }
 times.sort((a,b)=>a-b)
 assert(count>3500&&detours>0)
 assert(Math.abs(times[count>>1]-3)<.05&&times.at(-1)<=10)
})
