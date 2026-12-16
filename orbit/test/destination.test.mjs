import {sceneFor,routeInfo,destination} from '../src/destination.js'
import {OUTPOST,expedition} from '../../server/expedition-sim.js'
import test from 'node:test'
import assert from 'node:assert/strict'
test('arrival, atmospheric textures, refinery and rewards refer to the same authority world',()=>{
 const g=expedition(),route=routeInfo()
 assert.equal(route.id,g.planet)
 assert.equal(route.version,g.version)
 assert.equal(route.title,'Kestrel IX')
 assert.equal(route.terrain,'planet-kestrel')
 assert.ok(OUTPOST.loot.some(row=>route.brief.includes(row[0])))
 assert.equal(sceneFor(OUTPOST),destination)
})
test('unknown world, mismatched revision and missing scenery never pick a default destination',()=>{
 for(const change of [{id:'unmapped'},{version:0},{assets:['hull']}]){
  assert.throws(()=>sceneFor({...OUTPOST,...change}),/No matching planet art/)
 }
})
