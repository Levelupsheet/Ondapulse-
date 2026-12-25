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
  // for the 2048 px sheets, also after decode()), and createImageBitmap(element) decodes it on
  // this thread too (traced: 68 ms of a 76 ms task, W-66). The file is in the cache: decoded from
  // there as a bitmap it is decoded off the thread, in the orientation and alpha form the texture
  // asks for, and the upload reads that; the texture keeps its element. Every image is asked for
  // at once and sent as it comes. WebGPU copies an element without that second decode, so it is
  // left alone there.
  const bitmaps=!!(renderer.backend as {isWebGLBackend?:boolean}).isWebGLBackend&&typeof createImageBitmap==='function'&&typeof fetch==='function'
  const seen=new Set<T.Texture>(),maps:T.Texture[]=[]
  for(const p of parts)for(const m of [(p as T.Mesh).material].flat())if(m)for(const v of Object.values(m)){
   const map=v as T.Texture|null
   if(!map?.isTexture||seen.has(map)||(map as any).isRenderTargetTexture||(map as any).isCubeTexture)continue
   seen.add(map)
   const image=map.image as HTMLImageElement|null
   if(image&&(image as any).complete!==false)maps.push(map)
  }
  const decoded=maps.map(map=>{
   const image=map.image as HTMLImageElement
   // Only an image the renderer has not sent yet: one already on the GPU is not decoded again.
   if(!bitmaps||typeof HTMLImageElement==='undefined'||!(image instanceof HTMLImageElement)||map.mipmaps.length||sentBefore(renderer,map))return null
   const src=image.currentSrc||image.src,options:ImageBitmapOptions={imageOrientation:map.flipY?'flipY':'from-image',premultiplyAlpha:map.premultiplyAlpha?'premultiply':'none',colorSpaceConversion:'none'}
   return (/^(https?|blob|data):/.test(src)?fetch(src).then(file=>file.blob()).then(blob=>createImageBitmap(blob,options)):createImageBitmap(image,options)).catch(()=>null)
  })
  for(let i=0;i<maps.length;i++){
   const map=maps[i],image=map.image,bitmap=await decoded[i]
   await breathe('texture yield',true)
   try{
    // Same Source, so the version the renderer remembers is the element's: nothing is sent twice.
    if(bitmap)map.source.data=bitmap
    renderer.initTexture(map)
   }catch{}
   finally{if(bitmap){map.source.data=image;bitmap.close()}}
   await breathe('texture',true)
  }
  // The scene's environment, prefiltered in a task of its own. The renderer makes the filtered
  // map (a cube and its roughness levels, a dozen small draws with two programs of their own)
  // inside the build of the first surface that reflects it, which is why that one step stayed the
  // longest (53 to 74 ms, W-66). Made here through the renderer's own node it lands in the
  // renderer's own cache, keyed by this texture, and the surfaces find it there: the same map,
  // made once, as before. If the renderer's internals differ this does nothing and the first
  // surface makes it, as before.
  const env=scene.environment as (T.Texture&{isPMREMTexture?:boolean})|null
  if(env&&!env.isPMREMTexture&&!filtered.has(env)){
   filtered.add(env)
   await breathe('environment yield',true)
   await prefilter(renderer,env,breathe)
  }
  // One drawable of each kind goes first, on its own: a new kind is a new program, and writing
  // one program's shader text is the long part of a step (two new kinds in one batch were the
  // 66 to 82 ms tasks of W-66). The rest follow in batches that grow while a batch stays cheap
  // and shrink when one runs long: each call walks the scene, so one drawable at a time is slow,
  // and all at once is the long task being avoided.
  // The steps overlap, as the race's do (quantum art.js, warmParts): compileAsync does its work
  // on this thread at once and then only waits for the programs, a frame or two each time with
  // this thread idle. The next batches are asked for while earlier ones are still being built,
  // up to AHEAD of them, and each is drawn when its own programs are ready, in the order asked.
  const known=kindsOf(renderer),first:T.Object3D[]=[],rest:T.Object3D[]=[]
  for(const p of parts){const k=kindOf(p);if(known.has(k))rest.push(p);else{known.add(k);first.push(p)}}
  // The plainest kinds first: what every program shares (camera, fog, the output) is then written
  // apart from what the first lit one adds (the lights), that apart from the shadows, and those
  // apart from the first full surface (environment, maps). In the scene's own order the first lit
  // kind was a mapped, shadowed standard surface and wrote all of it in one task of 74 ms (W-66).
  first.sort((a,b)=>weight(a)-weight(b))
  // A skinned mesh's bone indices are whole numbers in 8 or 16 bits. The renderer hands only
  // 32-bit arrays to WebGL as integers; these it hands over as numbers to be converted, while the
  // shader reads them as integers. Direct3D builds a vertex shader for one layout of its inputs:
  // the one built with the program expects integers, so the first draw built a second one for
  // the converted layout, at once and on the GPU process's main thread (traced: D3DCompile, 100
  // and 109 ms, with the flight on screen behind it, W-66). Marked as integers they are sent as
  // the shader declares them, the values are the same, and the first shader is the one used.
  for(const p of parts){
   const index=(p as T.SkinnedMesh).isSkinnedMesh?(p as T.SkinnedMesh).geometry?.attributes.skinIndex as T.BufferAttribute|undefined:undefined
   if(index&&index.gpuType!==T.IntType&&(index.array instanceof Uint16Array||index.array instanceof Uint8Array)&&!index.normalized&&!sentAttribute(renderer,index))index.gpuType=T.IntType
  }
  type Step={batch:T.Object3D[],ready:boolean,built:Promise<void>|null,build:number,first:boolean}
  const AHEAD=6,queue:Step[]=[],log=import.meta.env.MODE==='test'?((globalThis as {__warm?:unknown[][]}).__warm??=[]):null
  let size=1
  const draw=async(all:boolean)=>{
   while(queue.length&&(all||queue[0].ready||queue.length>AHEAD)){
    const step=queue.shift()!
    if(!step.ready){await step.built;await breathe('compile wait',true)}
    for(const p of step.batch)p.visible=true
    const from=performance.now()
    renderer.render(scene,camera)
    const took=performance.now()-from
    for(const p of step.batch)p.visible=false
    if(log&&(took>=16||step.build>=16||step.first))log.push([Math.round(from),step.batch.length,Math.round(step.build),Math.round(took),(step.batch[0] as T.Mesh).name||step.batch[0].parent?.name||'',[(step.batch[0] as T.Mesh).material].flat()[0]?.name||[(step.batch[0] as T.Mesh).material].flat()[0]?.type])
    if(took>10)size=Math.max(1,Math.min(size,step.batch.length>>1))
    await breathe('upload',true)
   }
  }
  try{
   for(const [list,start,most] of [[first,1,1],[rest,2,64]] as [T.Object3D[],number,number][]){
    size=start
    for(let i=0;i<list.length;){
     const batch=list.slice(i,i+size);i+=batch.length
     for(const p of batch)p.visible=true
     await breathe('compile yield')
     const from=performance.now(),step:Step={batch,ready:false,built:null,build:0,first:list===first}
     step.built=renderer.compileAsync(scene,camera).then(()=>{step.ready=true},()=>{step.ready=true})
     step.build=performance.now()-from
     for(const p of batch)p.visible=false
     queue.push(step)
     size=step.build<4?Math.min(most,size*2):step.build>10?Math.max(1,size>>1):size
     await breathe('compile',true)
     await draw(false)
    }
   }
   await draw(true)
  }finally{for(const p of parts)p.visible=true}
 }
 await renderer.compileAsync(scene,camera)
}
// Two drawables are of one kind when the renderer would build them one program: the same class of
// object and of material, the same switches on the material (a number counts as zero or not, as
// it does in the renderer's own key), textures in the same slots, the same vertex attributes.
// (The race keeps its own copy in quantum art.js, which cannot import this file.)
function kindOf(object:T.Object3D){
 const o=object as any,m=[o.material].flat()[0]||{},geo=o.geometry
 let key=o.type+'|'+!!o.isInstancedMesh+'|'+!!o.instanceColor+'|'+!!o.isSkinnedMesh+'|'+!!o.morphTargetInfluences+'|'+(m.isNodeMaterial?m.uuid:m.type)+'|'+m.side+'|'+m.blending
 for(const name in m){
  const v=m[name]
  if(name==='uuid'||name==='name'||name==='version'||name==='userData'||typeof v==='function')continue
  key+='|'+(v==null?'':typeof v==='number'?+(v!==0):typeof v==='object'?(v.isTexture?'t'+v.mapping:'o'):v)
 }
 return key+'|'+(geo?Object.keys(geo.attributes).join():'')+'|'+!!geo?.index+'|'+o.receiveShadow+'|'+o.castShadow
}
// Environment textures whose filtered map has been asked for ahead of the surfaces (see above).
const filtered=new WeakSet<object>()
// The renderer's own prefilter, in its own steps with a pause between: the cube from the image
// (one program), then the roughness levels (a second program and two draws a level). In one
// call, as the renderer runs it, it was a task of 106 ms (seam harness, qa/v32). The steps are the generator's own
// (three r180, PMREMGenerator._fromTexture), called in its order, and the result is handed to the
// renderer's node for this texture, which keeps it in the cache the surfaces read. Anything
// missing or thrown and nothing is kept: the first surface then makes the map itself.
type Prefilter={_setSizeFromTexture(t:T.Texture):void,_allocateTarget():T.RenderTarget,_init(t:T.RenderTarget):void,_textureToCubeUV(t:T.Texture,o:T.RenderTarget):void,_applyPMREM(o:T.RenderTarget):void}
async function prefilter(renderer:T.WebGPURenderer,env:T.Texture,breathe:Pause){
 const log=import.meta.env.MODE==='test'?((globalThis as {__warm?:unknown[][]}).__warm??=[]):null
 const timed=(name:string,work:()=>void)=>{const from=performance.now();work();log?.push([Math.round(from),0,Math.round(performance.now()-from),0,'environment',name])}
 const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel(),clear=renderer.autoClear
 let made:T.RenderTarget|null=null,kept=false
 try{
  const generator=new T.PMREMGenerator(renderer as unknown as T.Renderer) as unknown as Prefilter
  const node=new T.PMREMNode(env) as unknown as {_generator:unknown,updateBefore(frame:{renderer:T.WebGPURenderer}):void}
  if(node._generator!==null||[generator._setSizeFromTexture,generator._allocateTarget,generator._init,generator._textureToCubeUV,generator._applyPMREM].some(step=>typeof step!=='function'))return
  timed('cube',()=>{
   generator._setSizeFromTexture(env)
   made=generator._allocateTarget()
   generator._init(made)
   generator._textureToCubeUV(env,made)
  })
  renderer.setRenderTarget(target,face,level)
  await breathe('environment cube',true)
  // The levels' program is asked for and waited for off this thread first: drawn without that,
  // the first level waited here until the program was built (most of an 87 ms task).
  // The generator fills the program's inputs (the map it reads) in the step that draws, so that
  // step is run once with the draw taken out, and the program is asked for with what it left.
  const blur=generator as unknown as {_lodMeshes?:T.Mesh[],_pingPongRenderTarget?:T.RenderTarget|null,_halfBlur?(from:T.RenderTarget,to:T.RenderTarget,lodIn:number,lodOut:number,sigma:number,direction:string,axis:T.Vector3):void}
  if(blur._lodMeshes?.[1]&&blur._pingPongRenderTarget&&typeof blur._halfBlur==='function'){
   let built:Promise<unknown>|null=null
   const draw=renderer.render
   timed('levels program',()=>{
    try{
     renderer.render=(()=>{}) as typeof renderer.render
     blur._halfBlur!(made!,blur._pingPongRenderTarget!,0,1,.05,'latitudinal',new T.Vector3(0,1,0))
    }finally{renderer.render=draw}
    built=renderer.compileAsync(blur._lodMeshes![1],new T.OrthographicCamera(-1,1,1,-1,0,1))
   })
   renderer.setRenderTarget(target,face,level)
   await built
   await breathe('environment program',true)
  }
  timed('levels',()=>generator._applyPMREM(made!))
  renderer.setRenderTarget(target,face,level)
  // As the generator leaves its target (_cleanup).
  made!.scissorTest=false;made!.viewport.set(0,0,made!.width,made!.height);made!.scissor.set(0,0,made!.width,made!.height)
  // The node asks its generator for the map and keeps what it is given: it is given this one.
  node._generator={fromEquirectangular:()=>made,fromCubemap:()=>made}
  node.updateBefore({renderer});kept=true
  await breathe('environment levels',true)
 }catch(error){console.warn('Environment prefilter',error)}
 finally{
  renderer.autoClear=clear;renderer.setRenderTarget(target,face,level)
  if(made&&!kept)(made as T.RenderTarget).dispose()
 }
}
// How much a kind's program has in it that a plainer kind's has not: see the sort above.
function weight(object:T.Object3D){
 const o=object as any,m=[o.material].flat()[0]||{}
 const lit=m.isMeshStandardMaterial||m.isMeshPhysicalMaterial||m.isMeshStandardNodeMaterial||m.isMeshPhysicalNodeMaterial?2:m.lights?1:0
 if(!lit)return 0
 let maps=0
 for(const name in m)if(m[name]?.isTexture)maps++
 return lit*100+(o.receiveShadow?50:0)+(m.isMeshPhysicalMaterial?20:0)+Math.min(9,maps)
}
// The kinds a renderer has been asked to build so far: a scene is compiled once for each of its
// shots (orbit, descent, ground), and what an earlier shot built the later ones only draw.
const builtKinds=new WeakMap<object,Set<string>>()
function kindsOf(renderer:object){
 let kinds=builtKinds.get(renderer)
 if(!kinds)builtKinds.set(renderer,kinds=new Set())
 return kinds
}
// Whether the renderer already holds this version of a texture (its own bookkeeping, read only).
function sentBefore(renderer:T.WebGPURenderer,map:T.Texture){
 try{
  const data=(renderer as unknown as {_textures?:{get(t:T.Texture):{initialized?:boolean,version?:number}}})._textures?.get(map)
  return !!data&&data.initialized===true&&data.version===map.version
 }catch{return false}
}
// Whether the renderer has made this attribute's buffer: how it is handed over is fixed then.
function sentAttribute(renderer:T.WebGPURenderer,attribute:T.BufferAttribute){
 try{
  const backend=renderer.backend as unknown as {has?(a:object):boolean,get?(a:object):{bufferGPU?:unknown}}
  return !!backend.has?.(attribute)&&!!backend.get?.(attribute)?.bufferGPU
 }catch{return true}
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
