// The JS decoder ships with meshoptimizer under MIT. Its licence is
// embedded in the model's asset.extras and in the web notices.
import {MeshoptDecoder} from 'meshoptimizer/meshopt_decoder_reference.js'

const ext='EXT_meshopt_compression'
const limit=4*1024*1024
/** @param {ArrayBuffer} bytes */
export function decode(bytes){
 const header=new DataView(bytes)
 if(bytes.byteLength<28||bytes.byteLength>limit||header.getUint32(0,true)!==0x46546c67||
    header.getUint32(4,true)!==2||header.getUint32(8,true)!==bytes.byteLength||
    header.getUint32(16,true)!==0x4e4f534a)throw Error('Bad relay GLB')
 const length=header.getUint32(12,true)
 const payload=bytes.byteLength-length-28
 if(payload<=0||length%4||header.getUint32(20+length,true)!==payload||
    header.getUint32(24+length,true)!==0x004e4942)throw Error('Bad relay chunk')
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,length)))
 const decoded=doc.buffers[1].byteLength
 if(!Number.isSafeInteger(decoded)||decoded<=0||decoded>limit||doc.bufferViews.length>32)throw Error('Unexpected relay size')
 const bin=new Uint8Array(decoded)
 for(const view of doc.bufferViews){
  const c=view.extensions[ext]
  if(![view.byteLength,view.byteOffset,c.count,c.byteStride,c.byteOffset,c.byteLength].every(n=>Number.isSafeInteger(n)&&n>=0)
    ||!c.count||!c.byteLength||c.byteOffset+c.byteLength>payload||c.buffer!==0||view.buffer!==1
    ||view.byteLength!==c.count*c.byteStride||c.filter
    ||!(c.mode==='TRIANGLES'?c.byteStride===2&&c.count%3===0:
          c.mode==='ATTRIBUTES'&&[4,8,12,16,64].includes(c.byteStride)))throw Error('Unexpected relay layout')
  // The reference index decoder creates Uint16Array(target.buffer)
  // without carrying target.byteOffset. Always decode into an isolated view.
  if(view.byteLength+view.byteOffset>decoded)throw Error('Relay buffer overrun')
  const attribute=new Uint8Array(view.byteLength)
  MeshoptDecoder.decodeGltfBuffer(attribute,c.count,c.byteStride,
   new Uint8Array(bytes,28+length+c.byteOffset,c.byteLength),c.mode,c.filter)
  bin.set(attribute,view.byteOffset)
  view.buffer=0
  delete view.extensions
 }
 doc.buffers=[{byteLength:decoded}]
 delete doc.extensionsUsed
 delete doc.extensionsRequired
 const json=new TextEncoder().encode(JSON.stringify(doc))
 const padded=(json.length+3)&~3
 const out=new Uint8Array(28+padded+decoded),data=new DataView(out.buffer)
 out.set(new Uint8Array(bytes,0,20))
 data.setUint32(8,out.length,true)
 data.setUint32(12,padded,true)
 out.fill(32,20,20+padded)
 out.set(json,20)
 data.setUint32(20+padded,decoded,true)
 data.setUint32(24+padded,0x004e4942,true)
 out.set(bin,28+padded)
 return out.buffer
}
