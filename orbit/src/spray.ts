import * as T from 'three/webgpu'
import {instancedBufferAttribute,vec2} from 'three/tsl'

// Point primitives have no sprite UVs in the node renderer. A single instanced
// billboard draw preserves the glow texture and its size on both backends.
export function spray(positions:T.InstancedBufferAttribute,map:T.Texture,color:number,size:number,opacity:number){
 const material=new T.SpriteNodeMaterial({
  color,map,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending
 })
 material.positionNode=instancedBufferAttribute(positions)
 const sprites=Object.assign(new T.Sprite(),{material})
 sprites.count=positions.count
 material.scaleNode=vec2(size)
 sprites.frustumCulled=false
 return sprites
}
