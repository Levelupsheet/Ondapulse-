import assert from 'node:assert/strict'
import test from 'node:test'
import {approach} from '../src/race-lens.js'
import {flightPass,transit,lensSource} from '../src/singularity.js'

test('race pass clears the starting grid and locks to the hazard before gravity',()=>{
 for(const side of [-1,1]){
  assert.equal(approach(-.01,side),null)
  assert.equal(approach(1461,side),null)
  assert.ok(approach(1460,side).x*side < -1)
  assert.ok(approach(650,side).x*side > 0)
  assert.equal(approach(650,side).lock,0)
  for(let d=650;d>0;d--)assert.ok(approach(d,side).lock<=approach(d-1,side).lock)
  for(const d of [330,100,0])assert.equal(approach(d,side).lock,1)
  assert.equal(approach(1460,side,true).lock,1)
 }
})
test('opposite directions mirror the star transit and line up both images at the critical radius',()=>{
 for(const side of [-1,1]){
  for(const u of [0,.2,.5,.56,1]){
   const core={x:360+side*(.5-u)*(720+140*2.6),radius:140,side}
   assert.ok(Math.abs(flightPass(core,720,0)-u)<1e-6)
  }
  assert.equal(Math.abs(transit(.56,side).light),0)
  assert.ok(transit(.56,side).inclination<.1)
  assert.ok(transit(.32,side).light*side>0)
  assert.ok(transit(.85,side).light*side<0)
  assert.deepEqual(transit(.1,side,true),transit(.9,side,true))
 }
 assert.ok(Math.abs(lensSource(Math.sqrt(3.8)))<1e-6)
})
