import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {WORLDS,LOOT_NOTES,lootNote} from '../../server/expedition-sim.js'

// Owner, 24 December: "Flux mesh and prism coil? I have no idea what those are as a player."
test('every loot item on every world has a plain type and one sentence on what it is for',()=>{
 let count=0
 for(const world of WORLDS)for(const [name] of world.loot){
  count++
  assert.ok(LOOT_NOTES[name],world.id+' has no note for '+name)
  const [kind,use]=lootNote(name)
  assert.ok(['Upgrade part','Boss trophy','Hidden cache'].includes(kind),name)
  assert.ok(use.length>30&&use.length<140&&use.endsWith('.'),name+': '+use)
  assert.match(use,/upgrade/i,name)
 }
 assert.equal(count,Object.keys(LOOT_NOTES).length)
 assert.equal(lootNote('Something new')[0],'Cargo')
})
test('the pause screen shows no renderer line, the films carry no act titles and no landing card text',()=>{
 const planet=readFileSync(new URL('../src/planet.ts',import.meta.url),'utf8'),css=readFileSync(new URL('../src/planet.css',import.meta.url),'utf8')
 assert.match(planet,/params\.get\('debug'\)==='1'\?timing\.read/)
 assert.doesNotMatch(planet,/ATMOSPHERIC|LANDING VECTOR|Preparing the landing zone|power'/)
 assert.doesNotMatch(css,/PLANETARY DESCENT"/)
 assert.match(planet,/tell\('k9-loaded'\)/)
})
