// Input is the pair exported by keeper.py. The source directory stays private.
// Keep this packer narrow. No third-party scene or image ingestion.
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {crc32,deflateSync} from 'node:zlib'
import {MeshoptEncoder} from 'meshoptimizer/meshopt_encoder.module.js'
import {MeshoptDecoder} from 'meshoptimizer/meshopt_decoder_reference.js'
import assert from 'node:assert/strict'

const ext='EXT_meshopt_compression'
const license=await readFile(new URL('../node_modules/meshoptimizer/LICENSE.md',import.meta.url),'utf8')
await MeshoptEncoder.ready
function word(n){
 const bytes=Buffer.alloc(4)
 bytes.writeUInt32BE(n>>>0)
 return bytes
}
function chunk(tag,data){
 const body=Buffer.concat([Buffer.from(tag),data])
 return Buffer.concat([word(data.length),body,word(crc32(body))])
}
// Bake a seamless tangent normal tile from etched bands and countersunk points.
// One PNG embedded in each file avoids another transfer or image decoder.
function engraved(size){
 const height=(x,y)=>{
  const u=(x+size)%size/size,v=(y+size)%size/size
  const line=(a,b)=>Math.exp(-(((a-b)*size*.54)**2))
  const rivet=Math.hypot(8*u%1-.5,4*v%1-.5)
  return -.44*(line(v,.18)+line(v,.8))-.23*line(8*u%1,.5)/2
    -.32*Math.exp(-rivet*rivet*160)+.09*Math.cos(v*2*Math.PI*24)
 }
 const scan=Buffer.alloc(size*(1+size*3))
 let index=0
 for(let y=0;y<size;y++){
  scan[index++]=0
  for(let x=0;x<size;x++){
   const a=height(x-1,y)-height(x+1,y),b=height(x,y+1)-height(x,y-1)
   const scale=127/Math.hypot(a,b,1)
   for(const n of [a,b,1])scan[index++]=Math.round(128+n*scale)
  }
 }
 const header=Buffer.concat([word(size),word(size),Buffer.from([8,2,0,0,0])])
 const png=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
  chunk('IDAT',deflateSync(scan)),chunk('IEND',Buffer.alloc(0))])
 return 'data:image/png;base64,'+png.toString('base64')
}
function pad(data,fill=0){
 return Buffer.concat([data,Buffer.alloc((4-data.length%4)%4,fill)])
}
function block(type,data){
 const h=Buffer.alloc(8)
 h.writeUInt32LE(data.length)
 h.write(type,4)
 return Buffer.concat([h,data])
}
for(const name of ['relay','relay-lite']){
 const src=await readFile(join(process.argv[2],name+'.glb'))
 const end=20+src.readUInt32LE(12)
 const g=JSON.parse(src.subarray(20,end))
 const bytes=src.subarray(end+8)
 assert.equal(g.skins[0].joints.length,18)
 assert.equal(g.buffers.length,1)
 assert.equal(g.meshes.length,1)
 const blocks=[]
 let offset=0
 for(const [i,v] of g.bufferViews.entries()){
  const access=g.accessors.filter(a=>a.bufferView===i)
  assert.equal(access.length,1)
  const count=access[0].count,byteStride=v.byteLength/count
  const mode=v.target===34963?'TRIANGLES':'ATTRIBUTES'
  const raw=bytes.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength)
  const packed=MeshoptEncoder.encodeGltfBuffer(raw,count,byteStride,mode)
  const test=new Uint8Array(raw.length)
  MeshoptDecoder.decodeGltfBuffer(test,count,byteStride,packed,mode)
  if(mode==='ATTRIBUTES')assert.equal(Buffer.compare(raw,test),0)
  else{
   // Compression may rotate each triangle. Winding must remain unchanged.
   assert.equal(byteStride,2)
   const a=new Uint16Array(raw.buffer,raw.byteOffset,count),b=new Uint16Array(test.buffer)
   for(let j=0;j<count;j+=3)assert.ok([0,1,2].some(t=>[0,1,2].every(k=>a[j+(k+t)%3]===b[j+k])))
  }
  v.buffer=1
  v.extensions={[ext]:{buffer:0,byteOffset:offset,byteLength:packed.length,byteStride,count,mode}}
  const part=pad(packed)
  offset+=part.length
  blocks.push(part)
 }
 g.buffers=[{byteLength:offset},{byteLength:g.buffers[0].byteLength,extensions:{[ext]:{fallback:true}}}]
 g.extensionsUsed=[ext]
 g.extensionsRequired=[ext]
 g.asset.extras={meshoptimizerLicense:license}
 g.images=[{uri:engraved(name==='relay'?128:64)}]
 g.textures=[{source:0}]
 for(const mat of g.materials){
  mat.doubleSided=false
  const metal=mat.name==='Enamel'
  mat.pbrMetallicRoughness={metallicFactor:metal?.57:0,roughnessFactor:metal?.34:.22}
  if(metal)mat.normalTexture={index:0,scale:.43}
  else mat.emissiveFactor=[1,.24,.028]
 }
 const header=Buffer.alloc(12)
 const glb=Buffer.concat([header,block('JSON',pad(Buffer.from(JSON.stringify(g)),32)),block('BIN\0',Buffer.concat(blocks))])
 glb.write('glTF')
 glb.writeUInt32LE(2,4)
 glb.writeUInt32LE(glb.length,8)
 await writeFile(new URL('../src/keeper-'+name+'.glb',import.meta.url),glb)
 console.log(name,src.length,glb.length)
}
