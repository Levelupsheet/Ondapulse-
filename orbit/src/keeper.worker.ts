import {decode} from './relay-codec.js'

self.onmessage=async({data:url})=>{
 try{
  const response=await fetch(url,{mode:'same-origin',signal:AbortSignal.timeout(12000)})
  if(!response.ok)throw Error('Relay load '+response.status)
  const glb=decode(await response.arrayBuffer())
  self.postMessage(glb,{transfer:[glb]})
 }catch(error){self.postMessage({error:String(error)})}
}
