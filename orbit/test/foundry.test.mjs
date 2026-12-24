import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {raceDensity} from '../src/race-density.js'

test('Blender parts contain indexed triangles, split normals and valid paint slots',()=>{
 let bytes=0
 for(const part of ['iris','reactor','pier','tail','turbine']){
  const data=readFileSync(new URL('../src/foundry/'+part+'.bin',import.meta.url))
  bytes+=data.length
  const count=data.readUInt16LE(0), end=2+10*count
  assert.ok(count>0 && end<data.length,part)
  assert.equal((data.length-end)%6,0,part)
  for(let i=2;i<end;i+=10){
   const n=Math.hypot(data.readInt8(i+6),data.readInt8(i+7),data.readInt8(i+8))/127
   assert.ok(Math.abs(n-1)<.012,part)
   assert.ok(data[i+9]<7,part)
  }
  for(let i=end;i<data.length;i+=2)assert.ok(data.readUInt16LE(i)<count,part)
 }
 assert.ok(bytes<150*1024,'Keep the mobile hardware pack under 150 KiB')
})

test('balanced wormhole view can sharpen on a phone and back off under load',()=>{
 assert.equal(raceDensity(1,390,692,3),1.68)
 assert.ok(raceDensity(1,390,692,3,.6)<1.1)
 assert.equal(raceDensity(1,390,692,3,.5),1)
 assert.ok(raceDensity(0,390,692,3,.6)<1)
})

test('rotations and tablets keep their resolution within the 3D pixel budget',()=>{
 const caps=[370000,810000,1300000,1850000]
 for(const [tier,cap] of caps.entries()){
  for(const [w,h] of [[390,692],[430,932],[844,390],[1024,1366],[2048,1536]]){
   for(const dpr of [1,2,3]){
    const scale=raceDensity(tier,w,h,dpr)
    assert.ok(scale>0&&scale<=dpr)
    assert.ok(w*h*scale*scale<=cap+.01)
    assert.equal(scale,raceDensity(tier,h,w,dpr))
   }
  }
 }
})
