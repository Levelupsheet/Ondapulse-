import test from 'node:test'
import assert from 'node:assert/strict'
import {guestStep} from '../server/abyss-guest.js'
import {settle} from '../server/abyss-progress.js'

// Directive V2.0 finding H1 / question Q-9: is a guest's progress kept between visits?
// The record is keyed to the browser's 30-day guest cookie (SheeT sheet-auth.js), and this is
// what it answers on the next visit after a flight that extracted on stage 2 with 40 shards.
test('a guest who extracts comes back to the same ship, shards, stage and roll count',()=>{
 const g={rolls:1,flights:0,ship:{shipNum:3,color:'green'},key:'3-green',progress:{shards:0,hulls:{}}}
 settle(g.progress,{ship:g.ship,loaner:false,simulation:{status:'extracted',stage:2,loot:40,bossesDown:0,score:513,kills:20,player:{hp:12,maxHP:16}}})
 const back=guestStep(structuredClone(g),{action:'profile'},Date.now(),()=>{throw Error('no roll')})
 assert.equal(back.status,200)
 assert.deepEqual(back.data.ship,{shipNum:3,color:'green'})
 assert.equal(back.data.bank,40);assert.equal(back.data.rolls,1);assert.equal(back.data.guestPilot,true)
 assert.ok(back.data.stage>=2,'stage '+back.data.stage)
})
