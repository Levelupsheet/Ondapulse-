import * as T from 'three/webgpu'

// Blender vertex layout shared by the ground and circuit. The buffers are
// inlined into their respective Vite entries so there is no extra loading step.
export function casting(url:string,paint:number,light:number){
 const bytes=Uint8Array.from(atob(url.slice(url.indexOf(',')+1)),c=>c.charCodeAt(0))
 const data=new DataView(bytes.buffer),count=data.getUint16(0,true)
 const pos=new Float32Array(count*3),norm=new Float32Array(count*3),rgb=new Float32Array(count*3)
 const palette=[0x172336,0x73899d,paint,light,0xff9941,0xe1eff5,0x070d19].map((v,i)=>new T.Color(v).multiplyScalar(i===3?5.5:1))
 let at=2
 for(let i=0;i<count;i++,at+=10){
  for(let k=0;k<3;k++){
   pos[3*i+k]=data.getInt16(at+2*k,true)/4096
   norm[3*i+k]=data.getInt8(at+6+k)/127
  }
  palette[bytes[at+9]].toArray(rgb,3*i)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(pos,3))
 geo.setAttribute('normal',new T.BufferAttribute(norm,3))
 geo.setAttribute('color',new T.BufferAttribute(rgb,3))
 geo.setIndex(new T.BufferAttribute(new Uint16Array(bytes.buffer,at),1))
 return geo
}
