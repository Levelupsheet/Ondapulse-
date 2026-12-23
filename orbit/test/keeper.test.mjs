import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {keeperPose,strikeTracker} from '../src/keeper-pose.js'
import {damageReadout} from '../src/readouts.js'
import {decode} from '../src/relay-codec.js'

test('loss combines rapid hits, ignores healing and clears on restart or target loss',()=>{
 const loss=damageReadout()
 const boss={id:2,hp:200}
 assert.equal(loss(boss,10),0)
 assert.equal(loss({...boss,hp:189},11),11)
 assert.equal(loss({...boss,hp:189},12),11)
 assert.equal(loss({...boss,hp:182},15),18)
 assert.equal(loss({...boss,hp:190},29),0)
 assert.equal(loss({...boss,hp:120},26),0)
 assert.equal(loss({...boss,hp:118},27),2)
 assert.equal(loss({...boss,id:3,hp:80},28),0)
 assert.equal(loss(undefined,29),0)
 assert.equal(loss({...boss,id:3,hp:60},30),0)
})

test('only the predicted footprint and confirmed strike can trigger release',()=>{
 const track=strikeTracker()
 const area={x:4,z:2,r:2.6}
 const boss={id:12,warn:{at:31,areas:[area]}}
 const impact={start:31,kind:'impact',x:4,z:2,radius:2.6}
 const rest={id:12,warn:null}
 assert.equal(track(21,boss,[]),boss.warn)
 assert.equal(track(31,rest,[{...impact,radius:1.52}]),null)
 assert.equal(track(32,rest,[{...impact,start:30}]),null)
 assert.equal(track(34,rest,[impact]),boss.warn)
 assert.equal(track(43,rest,[impact]),null)
 track(12,boss,[])
 assert.equal(track(20,rest,[]),null)
 assert.equal(track(31,rest,[impact]),null)
 track(18,boss,[])
 assert.equal(track(32,{id:13,warn:null},[impact]),null)
})

test('no false strike on phase change or death, reduced motion suppresses recoil',()=>{
 assert.equal(keeperPose(0,-1,2,0,true).release,0)
 assert.equal(keeperPose(0,0,2,0,true).release,1)
 assert.equal(keeperPose(0,2,2,.1,true).release,0)
 assert.equal(keeperPose(0,0,2,0,false).release,0)
 assert.ok(keeperPose(1,-1,1,0,true).charge>keeperPose(30,-1,1,0,true).charge)
})

for(const name of ['relay','relay-lite'])test(name+' decodes as one complete 18-joint skin with valid bounds',async()=>{
 const packed=await readFile(new URL('../src/keeper-'+name+'.glb',import.meta.url))
 const decoded=Buffer.from(decode(packed.buffer.slice(packed.byteOffset,packed.byteOffset+packed.length)))
 const end=20+decoded.readUInt32LE(12)
 const doc=JSON.parse(decoded.subarray(20,end))
 assert.equal(doc.skins[0].joints.length,18)
 assert.equal(doc.meshes[0].primitives.length,2)
 assert.ok(doc.images[0].uri.startsWith('data:image/png;base64,'))
 assert.equal(doc.buffers[0].byteLength,decoded.length-end-8)
 const used=new Set()
 function view(index,ArrayType){
  const v=doc.bufferViews[doc.accessors[index].bufferView]
  return new ArrayType(decoded.buffer,decoded.byteOffset+end+8+v.byteOffset,v.byteLength/ArrayType.BYTES_PER_ELEMENT)
 }
 for(const {attributes:a,indices} of doc.meshes[0].primitives){
  const positions=view(a.POSITION,Float32Array),joints=view(a.JOINTS_0,Uint8Array),weights=view(a.WEIGHTS_0,Float32Array)
  const min=[Infinity,Infinity,Infinity],max=min.map(v=>-v)
  for(let i=0;i<positions.length;i++){
   min[i%3]=Math.min(min[i%3],positions[i])
   max[i%3]=Math.max(max[i%3],positions[i])
  }
  const bounds=doc.accessors[a.POSITION]
  assert.deepEqual(min,bounds.min)
  assert.deepEqual(max,bounds.max)
  for(let i=0;i<weights.length;i+=4){
   assert.equal(weights[i],1)
   assert.equal(weights[i+1]+weights[i+2]+weights[i+3],0)
   assert.ok(joints[i]<18)
   used.add(joints[i])
  }
  for(const i of view(indices,Uint16Array))assert.ok(i<bounds.count)
 }
 assert.equal(used.size,18)
})

test('malformed or out-of-range compressed data is rejected before decoding',async()=>{
 const src=await readFile(new URL('../src/keeper-relay-lite.glb',import.meta.url))
 function altered(edit){
  const copy=Uint8Array.from(src)
  edit(new DataView(copy.buffer))
  return copy.buffer
 }
 assert.throws(()=>decode(new ArrayBuffer(3)),/Bad relay GLB/)
 assert.throws(()=>decode(altered(header=>header.setUint32(4,3,true))),/Bad relay GLB/)
 assert.throws(()=>decode(altered(header=>header.setUint32(12,src.length,true))),/Bad relay chunk/)
 const end=20+src.readUInt32LE(12)
 const broken=Uint8Array.from(src)
 const data=JSON.parse(src.subarray(20,end))
 data.bufferViews[0].extensions.EXT_meshopt_compression.buffer=9
 broken.set(Buffer.from(JSON.stringify(data)),20)
 assert.throws(()=>decode(broken.buffer),/Unexpected relay layout/)
})
