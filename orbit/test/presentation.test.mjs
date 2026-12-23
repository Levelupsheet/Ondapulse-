import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {wingExtent,exposure,raceRemaining} from '../src/readouts.js'

test('last hit remains visible beyond crest, full health reaches both wing tips',()=>{
 assert.equal(wingExtent(0),22)
 assert.ok(wingExtent(1/990)>23)
 assert.equal(wingExtent(.5),123.5)
 assert.equal(wingExtent(1),225)
})

test('telegraph uses all marked areas including the damage boundary',()=>{
 const warning={areas:[{x:0,z:1,r:2},{x:9,z:4,r:3}]}
 assert.ok(exposure(warning,{x:12,z:4}))
 assert.ok(!exposure(warning,{x:12.01,z:4}))
 assert.ok(exposure(warning,{x:1,z:1}))
})

test('distance excludes rolling start and never wraps after crossing the line',()=>{
 assert.equal(raceRemaining(-554,22000),22000)
 assert.equal(raceRemaining(11020,22000),10980)
 assert.equal(raceRemaining(22001,22000),0)
})

test('baked armour respects packed attribute layout, triangle bounds and palette',async()=>{
 const source=await readFile(new URL('../src/plating.ts',import.meta.url),'utf8')
 const names=[]
 for(const [,kind,encoded] of source.matchAll(/(\w+):'([^']+)'/g)){
  names.push(kind)
  const raw=Buffer.from(encoded,'base64')
  const count=raw.readUInt16LE(),indices=2+10*count
  assert.ok(count>0&&indices<raw.length)
  assert.equal((raw.length-indices)%6,0)
  for(let i=2;i<indices;i+=10){
   assert.ok(raw[i+9]<4)
   const length=Math.hypot(raw.readInt8(i+6),raw.readInt8(i+7),raw.readInt8(i+8))
   assert.ok(Math.abs(length-127)<1)
  }
  for(let i=indices;i<raw.length;i+=2)assert.ok(raw.readUInt16LE(i)<count)
 }
 assert.deepEqual(names,['pilot','marshal','keeper'])
})
