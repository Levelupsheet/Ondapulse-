import test from 'node:test'
import assert from 'node:assert/strict'
import {expedition,stepExpedition,OUTPOST,REST} from '../server/expedition-sim.js'

test('refinery cover screens direct shots and telegraphs until each pursuer finds a firing angle',()=>{
 let pairs=0
 for(const kit of ['scout','warden'])for(const type of ['guard','elite','sentry','keeper']){
  for(const [x,z,r] of OUTPOST.obstacles)for(let i=0;i<8;i++){
   const dx=Math.cos(Math.PI*i/4)*(r+1.5),dz=Math.sin(Math.PI*i/4)*(r+1.5)
   const e={x:x+dx,z:z+dz,type,id:1,hp:100,max:100,next:0,phase:1},p={x:x-dx,z:z-dz}
   if([e,p].some(q=>Math.abs(q.x)>13||Math.abs(q.z)>20||OUTPOST.obstacles.some(([a,b,w])=>Math.hypot(a-q.x,b-q.z)<w+1)))continue
   pairs++
   const s=expedition(kit)
   s.phase='active';s.spawnAt=0;Object.assign(s.player,p)
   s.player.inv=5000 // Ignore unrelated vent damage.
   s.enemies=[e]
   stepExpedition(s,{x:0,z:0,buttons:1})
   assert.equal(e.hp,100);assert(!e.warn)
   while(!e.warn&&s.tick<300)stepExpedition(s,REST)
   assert(e.warn,`lost pursuit at ${x},${z}, ${i} for ${type}`)
   assert(e.warn.at-s.tick>=24)
  }
 }
 assert.equal(pairs,448)
})
