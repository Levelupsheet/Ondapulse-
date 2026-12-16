import {returnClock} from '../src/return-clock.js'
import test from 'node:test'
import assert from 'node:assert/strict'
test('return waits for readiness then publishes 4 to 0 with exactly one departure',()=>{
 const tick=returnClock()
 for(let i=0;i<=4;i++)assert.deepEqual(tick(8422+1000*i,true),{seconds:4-i,depart:false})
 assert.equal(tick(12439,true).depart,true)
 assert.equal(tick(12456,true),null)
})
test('hidden on creation, in the middle and at zero cannot start or consume the countdown',()=>{
 const tick=returnClock()
 assert.equal(tick(100,false),null)
 assert.equal(tick(45000,true).seconds,4)
 assert.equal(tick(46700,false),null)
 assert.equal(tick(76000,true).seconds,3)
 assert.equal(tick(78299,true).seconds,1)
 assert.equal(tick(80900,true).seconds,0)
 assert.equal(tick(80901,false),null)
 assert.equal(tick(84000,true).depart,true)
 assert.equal(tick(85000,true),null)
})
