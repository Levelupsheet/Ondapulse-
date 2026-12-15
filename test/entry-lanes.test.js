import test from 'node:test'
import assert from 'node:assert/strict'
import {createSimulation,enableEncounters,stepSimulation,NEUTRAL_INPUT} from '../server/abyss-simulation.js'
test('arrivals avoid existing silhouettes without reseeding, moving a prior spawn or rewriting a legacy save',()=>{
 const original=enableEncounters(createSimulation(843,'blue'))
 original.tick=59
 const expected=structuredClone(original)
 stepSimulation(expected,NEUTRAL_INPUT)
 const first=expected.enemies[0]
 const unit={...first,id:original.nextEntityId++,born:20,y:0,vy:1}
 original.enemies.push(unit)
 const legacy=JSON.parse(JSON.stringify(original))
 delete legacy.encounter.lanes
 const copy=structuredClone(original)
 for(const state of [original,legacy,copy])stepSimulation(state,NEUTRAL_INPUT)
 assert.deepEqual(original,copy)
 assert.equal(legacy.enemies[1].x,first.x)
 assert.equal(legacy.enemies[0].x,original.enemies[0].x)
 assert.equal(original.enemies.length,2)
 assert.notEqual(original.enemies[1].x,first.x)
 assert.equal(original.rng,legacy.rng)
 assert.equal(original.nextSpawn,legacy.nextSpawn)
})
