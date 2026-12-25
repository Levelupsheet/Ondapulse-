import * as T from 'three/webgpu'
import {Fn,mrt,output,velocity,vec2,vec4,uv,screenSize,float,texture,uniform,mix} from 'three/tsl'
import type {Pause} from './slices'

// Linear radiance in a half-float equirectangular image. The renderer prefilters
// this into the roughness levels of its GGX environment map once per scene.
export function radiance(tint:number){
 const w=256,h=128,pixels=new Uint16Array(w*h*4),key=new T.Color(tint)
 const half=T.DataUtils.toHalfFloat
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const u=(i+.5)/w,v=(j+.5)/h
  const strip=Math.exp(-Math.abs(v-.52-.033*Math.sin(u*19))*32)
  const sun=26*Math.exp(-((u-.33)**2+(v-.72)**2)*1480)
  const cool=6*Math.exp(-((u-.79)**2*420+(v-.64)**2*65))
  const base=v<.5?.048:.16+.25*(1-v)
  const offset=4*(i+w*j)
  pixels[offset]=half(base*.68+sun*key.r+strip*.63+cool*.18)
  pixels[offset+1]=half(base*.83+sun*key.g+strip*.86+cool*.66)
  pixels[offset+2]=half(base*1.35+sun*key.b+strip*1.26+cool)
  pixels[offset+3]=half(1)
 }
 const image=new T.DataTexture(pixels,w,h,T.RGBAFormat,T.HalfFloatType)
 image.mapping=T.EquirectangularReflectionMapping;image.needsUpdate=true
 return image
}

// Packed tangent-space gradients plus a separate linear roughness texture.
// Repeating bevels and fine abrasion share a seed for all panels on one hull.
export function finishMaps(scale:number){
 const size=256,n=new Uint8Array(size*size*4),r=new Uint8Array(n.length)
 let seed=83
 const grain=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const bevel=(x:number)=>x%64===0?58:x%64===2?-58:0
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=4*(y*size+x),seam=x%64<3||y%64<3
  const rough=(seam?225:146)+grain()*27+18*Math.sin(y*.42)
  n[i]=128+bevel(x)+grain()*8-4;n[i+1]=128+bevel(y)+grain()*15-7
  n[i+2]=255;n[i+3]=255
  r[i]=r[i+1]=r[i+2]=rough;r[i+3]=255
 }
 function make(data:Uint8Array){
  const t=new T.DataTexture(data,size,size)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(scale,scale)
  t.generateMipmaps=true;t.minFilter=T.LinearMipMapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true
  return t
 }
 return {normalMap:make(n),roughnessMap:make(r)}
}

function compose(renderer:T.WebGPURenderer,scene:T.Scene,camera:T.PerspectiveCamera,temporal:boolean,still:boolean){
 const hdr=new T.RenderTarget(1,1,{type:T.HalfFloatType,count:temporal?2:1})
 hdr.texture.name='output'
 const targets=temporal?mrt({output,velocity}):null
 if(temporal)hdr.textures[1].name='velocity'
 const beauty=texture(hdr.texture)
 const vectors=temporal?texture(hdr.textures[1]):null
 const projection=new T.Matrix4()
 const jitter=[[-.25,.17],[.25,-.39],[-.375,-.055],[.125,.28],[-.125,-.28],[.375,.055],[-.437,.39],[.062,-.17]]
 const makeHistory=()=>new T.RenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
 let front=temporal?makeHistory():null,back=temporal?makeHistory():null,index=0
 const past=front?texture(front.texture):null
 const trust=uniform(0),shutter=uniform(0)
 let stamp=0
 const resolve=new T.NodeMaterial()
 if(vectors&&past){
  resolve.fragmentNode=Fn(()=>{
   const coord=uv(),delta=vectors.xy.mul(vec2(.5,-.5)),pixel=float(1).div(screenSize)
   const center=beauty.rgb
   const previous=past.sample(coord.sub(delta)).rgb
   const lo=center.toVar(),hi=center.toVar()
   for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const n=beauty.sample(coord.add(pixel.mul(vec2(x,y)))).rgb
    lo.assign(lo.min(n));hi.assign(hi.max(n))
   }
   // Reject disocclusions. Keep emissive bolts and HUD reticles crisp.
   const weight=trust.mul(float(1).sub(previous.sub(center).length().mul(2.8).clamp()))
   return vec4(mix(center,previous.clamp(lo,hi),weight),1)
  })()
 }
 const source=back?texture(back.texture):beauty
 const screen=new T.NodeMaterial()
 screen.fragmentNode=Fn(()=>{
  const coord=uv(),pixel=float(1).div(screenSize)
  const color=source.rgb.toVar()
  if(vectors&&!still){
   const step=vectors.xy.mul(vec2(.075,-.075)).mul(shutter).clamp(pixel.mul(-2.5),pixel.mul(2.5))
   for(const shift of [-1,-.5,.5,1])color.addAssign(source.sample(coord.add(step.mul(shift))).rgb)
   color.mulAssign(.2)
  }
  for(const [x,y] of [[2,0],[0,2],[-2,0],[0,-2],[5,5],[-5,5],[-5,-5],[5,-5]]){
   const tap=beauty.sample(coord.add(pixel.mul(vec2(x,y)))).rgb
   color.addAssign(tap.sub(.84).max(0).min(4).mul(.017))
  }
  return vec4(color,1)
 })()
 const quad=new T.QuadMesh(screen)
 function draw(){
  // Limit HDR attachment memory independently from the output and HTML HUD.
  const {width,height}=renderer.domElement
  const ratio=Math.min(1,Math.sqrt((temporal?3600000:4200000)/Math.max(1,width*height)))
  const w=Math.max(1,Math.floor(width*ratio)),h=Math.max(1,Math.floor(height*ratio))
  if(hdr.width!==w||hdr.height!==h){
   hdr.setSize(w,h);front?.setSize(w,h);back?.setSize(w,h);index=0
  }
  if(temporal){
   const [x,y]=jitter[index%jitter.length]
   projection.copy(camera.projectionMatrix);velocity.setProjectionMatrix(projection)
   camera.projectionMatrix.elements[8]+=2*x/w;camera.projectionMatrix.elements[9]+=2*y/h
   camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  }
  try{
   renderer.setRenderTarget(hdr);renderer.setMRT(targets);renderer.render(scene,camera)
  }finally{
   renderer.setMRT(null);renderer.setRenderTarget(null)
   if(temporal){
    velocity.setProjectionMatrix(null);camera.projectionMatrix.copy(projection)
    camera.projectionMatrixInverse.copy(projection).invert()
   }
  }
  if(front&&back&&past){
   // Shorten the shutter on a slow frame. A stall or a tab switch
   // invalidates the history, even if the camera is still in the same mode.
   const now=performance.now(),ms=now-stamp;stamp=now
   trust.value=index&&ms<200 ? .78 : 0
   shutter.value=index ? Math.min(1,16.67/Math.max(1,ms)) : 0
   past.value=front.texture
   renderer.setRenderTarget(back);quad.material=resolve;quad.render(renderer)
   renderer.setRenderTarget(null);source.value=back.texture
   const tmp=back;back=front;front=tmp;index++
  }
  quad.material=screen;quad.render(renderer)
 }
 // Compile against the render target actually used by this pass. A direct
 // canvas compile cannot warm shaders with a different output format.
 async function compile(breathe?:Pause){
  renderer.setRenderTarget(hdr)
  renderer.setMRT(targets)
  try{await compileInSlices(renderer,scene,camera,breathe)}
  finally{renderer.setMRT(null);renderer.setRenderTarget(null)}
 }
 return {draw,compile,dispose(){resolve.dispose();screen.dispose();hdr.dispose();front?.dispose();back?.dispose()}}
}

// Building a whole scene's materials is one long main-thread task, and a planet warming up shares
// that thread with the flight still on screen (directive 5.2, D-6). Given `breathe`, compile one
// drawable at a time inside the real scene, so fog, environment and lights are the ones the draw
// will use, and let the caller yield between them. The closing whole-scene compile then finds
// everything cached and picks up what only exists with all of it visible (shadow passes).
// Each batch is also drawn once, into whatever target is bound: a draw is what uploads vertex
// buffers and textures, and the first full frame doing all of that at once was a long task too.
export async function compileInSlices(renderer:T.WebGPURenderer,scene:T.Scene,camera:T.Camera,breathe?:Pause){
 if(breathe){
  const parts:T.Object3D[]=[]
  scene.traverseVisible(o=>{const k=o as any;if(k.isMesh||k.isPoints||k.isLine||k.isSprite)parts.push(o)})
  for(const p of parts)p.visible=false
  // Textures first, one a task: decoding a 2048 px image and sending it to the GPU inside the
  // compile below made tasks of 60 to 140 ms (profiled: over half of each was updateTexture).
  // An image element is decoded again, on this thread, when WebGL reads it (traced: 30 to 60 ms
  // for the 2048 px sheets, also after decode()). createImageBitmap decodes off the thread, in the
  // orientation and alpha form the texture asks for, and the upload reads that; the texture keeps
  // its element. WebGPU copies an element without that second decode, so it is left alone there.
  const bitmaps=!!(renderer.backend as {isWebGLBackend?:boolean}).isWebGLBackend&&typeof createImageBitmap==='function'
  const seen=new Set<T.Texture>()
  for(const p of parts)for(const m of [(p as T.Mesh).material].flat())if(m)for(const v of Object.values(m)){
   const map=v as T.Texture|null
   if(!map?.isTexture||seen.has(map)||(map as any).isRenderTargetTexture||(map as any).isCubeTexture)continue
   seen.add(map)
   const image=map.image as (HTMLImageElement&{decode?:()=>Promise<void>})|null
   if(!image||(image as any).complete===false)continue
   let bitmap:ImageBitmap|null=null
   if(bitmaps&&typeof HTMLImageElement!=='undefined'&&image instanceof HTMLImageElement&&!map.mipmaps.length)
    bitmap=await createImageBitmap(image,{imageOrientation:map.flipY?'flipY':'from-image',premultiplyAlpha:map.premultiplyAlpha?'premultiply':'none',colorSpaceConversion:'none'}).catch(()=>null)
   await breathe('texture yield',true)
   try{
    // Same Source, so the version the renderer remembers is the element's: nothing is sent twice.
    if(bitmap)map.source.data=bitmap
    renderer.initTexture(map)
   }catch{}
   finally{if(bitmap){map.source.data=image;bitmap.close()}}
   await breathe('texture',true)
  }
  // Batches grow while a batch stays cheap and shrink when one runs long: each call walks the
  // scene, so one drawable at a time is slow, and all at once is the long task being avoided.
  let size=2
  try{
   for(let i=0;i<parts.length;){
    const batch=parts.slice(i,i+size);i+=batch.length
    for(const p of batch)p.visible=true
    await breathe('compile yield')
    let from=performance.now()
    await renderer.compileAsync(scene,camera)
    let took=performance.now()-from
    await breathe('compile',true)
    from=performance.now()
    renderer.render(scene,camera)
    took=Math.max(took,performance.now()-from)
    for(const p of batch)p.visible=false
    size=took<4?Math.min(64,size*2):took>10?Math.max(1,size>>1):size
    await breathe('upload',true)
   }
  }finally{for(const p of parts)p.visible=true}
 }
 await renderer.compileAsync(scene,camera)
}
export function optics(renderer:T.WebGPURenderer){
 const gl=(renderer.backend as {gl?:WebGL2RenderingContext}).gl
 const capable=!gl||!!gl.getExtension('EXT_color_buffer_float')||!!gl.getExtension('EXT_color_buffer_half_float')
 let checked=false,proven=false
 let active:ReturnType<typeof compose>|null=null,lastScene:T.Scene|null=null,key='',failed=false
 function reset(){active?.dispose();active=null;lastScene=null;checked=false}
 function configure(scene:T.Scene,camera:T.PerspectiveCamera,tier:number,still:boolean,phase:string){
  const temporal=tier===3&&phase!=='orbit'&&phase!=='descent'
  // Only temporal passes carry history between frames. Keep HDR resources
  // and the successful output check across orbit, descent and combat.
  const next=temporal?phase+'/'+still:'hdr/'+still
  if(scene!==lastScene||key!==next||tier<2)reset()
  if(!active&&tier>=2&&!failed&&capable){
   active=compose(renderer,scene,camera,temporal,still)
   lastScene=scene;key=next
  }
 }
 async function prepare(scene:T.Scene,camera:T.PerspectiveCamera,tier:number,phase:string,still=false,breathe?:Pause){
  // Three r180 updates its frustum in render(), but compileAsync can
  // still see the previous shot's frustum. Compile the visible groups
  // without spatial culling, then restore every object's original flag.
  const culled:T.Object3D[]=[],held:T.Object3D[]=[]
  scene.traverseVisible(object=>{
   // A material that reads the picture behind it (the effect kit's distortion) copies the
   // framebuffer when it is built, and a compile has none bound. The caller's next draw builds it.
   if(object.userData.drawOnly)held.push(object)
   if(object.frustumCulled){
    culled.push(object)
    object.frustumCulled=false
   }
  })
  for(const object of held)object.visible=false
  try{
   scene.updateMatrixWorld()
   configure(scene,camera,tier,still,phase)
   if(active)await active.compile(breathe)
   else await compileInSlices(renderer,scene,camera,breathe)
  }catch(error){
   // The regular draw path owns the direct-render fallback.
   reset()
   console.warn('Deferred pipeline compilation',error)
  }finally{
   for(const object of culled)object.frustumCulled=true
   for(const object of held)object.visible=true
  }
 }
 function draw(scene:T.Scene,camera:T.PerspectiveCamera,tier:number,still:boolean,phase:string){
  const canvas=renderer.domElement as HTMLCanvasElement
  // With a velocity MRT some GL drivers lose the orbit dome and cloud
  // shell, but still draw the hull. A black-frame probe cannot detect that.
  const temporal=tier===3&&phase!=='orbit'&&phase!=='descent'
  if(tier<2&&active)reset()
  if(tier>=2&&!failed&&capable){
   const tone=renderer.toneMapping,space=renderer.outputColorSpace,aspect=camera.aspect
   try{
    configure(scene,camera,tier,still,phase)
    active!.draw()
    // Some drivers accept a float framebuffer yet present a black frame.
    // Check one small downsample on scene changes, outside the steady loop.
    // A synchronous read here waited for every queued shader and stalled the
    // page for half a second on each scene change. The driver fault does not
    // vary by scene: prove the output once, off the frame, then trust it.
    if(!checked&&!proven&&canvas.width>64&&canvas.height>64){
     checked=true
     void createImageBitmap(canvas,{resizeWidth:12,resizeHeight:12}).then(image=>{
      const probe=document.createElement('canvas')
      probe.width=probe.height=12
      const ctx=probe.getContext('2d',{willReadFrequently:true})
      if(!ctx){image.close();return}
      ctx.drawImage(image,0,0);image.close()
      const data=ctx.getImageData(0,0,12,12).data
      if(data.some((n,i)=>i%4!==3&&n>6))proven=true
      else{failed=true;reset();console.warn('Optical pass unavailable: empty HDR output')}
     }).catch(()=>{})
    }
    canvas.dataset.optics=temporal?'temporal':'hdr'
    return
   }catch(error){
    failed=true;console.warn('Optical pass unavailable',error)
    renderer.setRenderTarget(null);renderer.setMRT(null);renderer.toneMapping=tone;renderer.outputColorSpace=space
    if(temporal){velocity.setProjectionMatrix(null);camera.clearViewOffset();camera.aspect=aspect;camera.updateProjectionMatrix()}
    reset()
   }
  }
  canvas.dataset.optics='direct';renderer.render(scene,camera)
 }
 return {draw,prepare,reset,capable}
}
