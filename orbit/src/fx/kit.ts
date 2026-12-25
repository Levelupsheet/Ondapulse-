// The effect kit's WebGPU / TSL back end, for the planet and the race (directive V2.0, 5.3).
//
// It draws what core.js writes: at most six draw calls, whatever is playing.
//   sprites     one instanced billboard batch for every sprite and flipbook (one sheet, one
//               premultiplied blend, so additive sparks and alpha smoke share the call)
//   debris      one instanced mesh batch
//   ribbons     one mesh, a fixed number of segments per ribbon
//   beams       one instanced batch of stretched quads
//   ground      one instanced batch of flat quads: telegraphs, decals and shockwave rings
//   distortion  one instanced batch that bends the picture behind it (tier gated)
// plus a fixed set of point lights. Camera and screen layers are values (fx.camera, fx.screen)
// that the host applies; the kit never touches the host's camera.
//
// Everything is built in createFx(). prewarm() compiles it. After that nothing is allocated and
// no geometry, material, texture or program is created: play only writes into existing buffers.
import * as TSL from 'three/tsl'
import {createCore,paintAtlas,ATLAS,STRIDE,type SpawnParams} from './core.js'
import {tierFor,TIERS} from './defs.js'

type Three=typeof import('three/webgpu')
type Camera=import('three/webgpu').Camera
type Scene=import('three/webgpu').Object3D
type Renderer=import('three/webgpu').WebGPURenderer
export type FxOptions={
 /** A key of TIERS in defs.js, or leave it out and give `quality` and `touch`. */
 tier?:string
 /** The stored quality setting (auto|ultra|high|balanced|saver) and whether the device is touch-primary. */
 quality?:string,touch?:boolean
 reducedMotion?:boolean
 /** The camera the scene is drawn with: trails face it, and prewarm compiles against it. */
 camera?:Camera
 /** The sheet's pixels, painted ahead of time off the thread (paintAtlasAside). Used when they are
  *  the size this tier's sheet has; otherwise the sheet is painted here, as before. */
 atlas?:Uint8Array|null
 /** 'xz' (ground is XZ, Y up: planet, race) or 'xy' (field is XY, Z toward the camera). */
 plane?:'xz'|'xy'
 /** World units in one effect unit (1 on the planet). */
 unit?:number
 /** Candela for a light layer of intensity 1. */
 lightScale?:number
 /** renderOrder of the ground batch; the others follow it. */
 renderOrder?:number
 /** A table of definitions to play instead of EFFECTS: a runtime's own retimed or extra effects
  *  beside the shared ones (the planet's 30 Hz telegraphs). Same format, same validation. */
 effects?:Record<string,any>
}
// TSL's own types do not follow instanced interleaved attributes through swizzles; the node
// graph below is checked by running it (orbit/fx-demo.html) rather than by the type checker.
const {attribute,cameraPosition,cameraProjectionMatrix,cameraViewMatrix,cameraNear,cameraFar,cos,cross,exp,float,floor,fract,fwidth,instancedBufferAttribute,length,max,min,mix,
 normalGeometry,normalize,perspectiveDepthToViewZ,positionGeometry,screenUV,sin,smoothstep,texture,uniform,uv,varying,vec2,vec3,vec4,viewportDepthTexture,
 viewportSharedTexture,atan,abs,dot,clamp,sqrt,step}=TSL as any
const sq=(v:any)=>v.mul(v)

/** The sprite sheet for a tier, painted in a worker so the thread that is drawing a game does not
 *  stop for it. Resolves with null where that cannot be done; createFx then paints it itself. */
export function paintAtlasAside(tier:string):Promise<Uint8Array|null>{
 const cell=(TIERS as Record<string,{device:string}>)[tier]?.device==='phone'?64:128
 return new Promise(done=>{
  let worker:Worker|null=null
  const end=(pixels:Uint8Array|null)=>{worker?.terminate();done(pixels)}
  try{
   worker=new Worker(new URL('./atlas.worker.ts',import.meta.url),{type:'module'})
   worker.onmessage=({data})=>end(data instanceof Uint8Array?data:null)
   worker.onerror=()=>end(null)
   worker.postMessage(cell)
  }catch{end(null)}
 })
}
export function createFx(THREE:Three,renderer:Renderer,scene:Scene,options:FxOptions={}){
 const tier=options.tier||tierFor(options.quality||'auto',options.touch??matchMedia('(hover: none) and (pointer: coarse)').matches)
 const core=createCore({tier,reducedMotion:options.reducedMotion,plane:options.plane||'xz',unit:options.unit||1,linear:true,effects:options.effects})
 const cap=core.cap,lightScale=options.lightScale??8,order=options.renderOrder??3
 const group=new THREE.Group();group.name='Effect kit';scene.add(group)
 const uTime=uniform(0),uUp=uniform(new THREE.Vector3(...core.up)),uForward=uniform(new THREE.Vector3(...core.forward)),uRight=uniform(new THREE.Vector3(1,0,0))
 let viewCamera=options.camera||null

 const side=core.cell*ATLAS.cols
 const sheet=new THREE.DataTexture(options.atlas?.length===side*side*4?options.atlas:paintAtlas(core.cell),side,side,THREE.RGBAFormat,THREE.UnsignedByteType)
 sheet.magFilter=sheet.minFilter=THREE.LinearFilter;sheet.generateMipmaps=false;sheet.colorSpace=THREE.NoColorSpace;sheet.needsUpdate=true
 // Sample one cell of the sheet, half a texel inside its border.
 const cellUv=(frame:any,at:any)=>{
  const pad=1.5/core.cell
  return vec2(frame.mod(ATLAS.cols),floor(frame.div(ATLAS.cols))).add(clamp(at,pad,1-pad)).div(ATLAS.cols)
 }
 const disposables:{dispose():void}[]=[sheet]
 const batches:{mesh:import('three/webgpu').Mesh,buffer:import('three/webgpu').InterleavedBuffer|null,range:{start:number,count:number},first:number,last:number,dirty:number[]|null,stride:number,key:'sprite'|'mesh'|'beam'|'flat'|'distort'|'ribbon'}[]=[]
 // Colour is premultiplied by the shader: alpha 0 adds, alpha 1 covers.
 const premultiplied=(material:import('three/webgpu').MeshBasicNodeMaterial)=>{
  material.transparent=true;material.depthWrite=false;material.toneMapped=false;material.fog=false;material.side=THREE.DoubleSide
  material.blending=THREE.CustomBlending;material.blendEquation=THREE.AddEquation
  material.blendSrc=THREE.OneFactor;material.blendDst=THREE.OneMinusSrcAlphaFactor;material.blendSrcAlpha=THREE.OneFactor;material.blendDstAlpha=THREE.OneMinusSrcAlphaFactor
  // A node material discards fragments whose alpha is 0, which is exactly what an additive one writes.
  material.alphaTestNode=float(-1)
  disposables.push(material);return material
 }
 function instanced(key:'sprite'|'mesh'|'beam'|'flat'|'distort',base:import('three/webgpu').BufferGeometry,data:Float32Array,stride:number,count:number,material:import('three/webgpu').Material,renderOrder:number){
  const geometry=new THREE.InstancedBufferGeometry()
  geometry.index=base.index;for(const name of Object.keys(base.attributes))geometry.setAttribute(name,base.attributes[name])
  geometry.instanceCount=count
  const mesh=new THREE.Mesh(geometry,material)
  mesh.frustumCulled=false;mesh.renderOrder=renderOrder;mesh.name='fx '+key;group.add(mesh)
  disposables.push(geometry)
  return mesh
 }
 const buffer=(data:Float32Array,stride:number)=>new THREE.InstancedInterleavedBuffer(data,stride)
 const reader=(buf:import('three/webgpu').InterleavedBuffer,stride:number)=>(i:number)=>instancedBufferAttribute(buf as any,'vec4',stride,i*4)
 const quad=new THREE.PlaneGeometry(1,1),square=new THREE.PlaneGeometry(2,2)
 disposables.push(quad,square)

 // ---------- sprites and flipbooks ----------
 {
  const buf=buffer(core.sprite,STRIDE.sprite),a=reader(buf,STRIDE.sprite)
  const a0=a(0),a1=a(1),a2=a(2),a3=a(3),a4=a(4),a5=a(5),a6=a(6)
  const age=uTime.sub(a0.w),u=age.div(a1.w),alive=step(0,u).mul(step(u,.9999))
  const drag=max(a4.w,1e-4),slow=exp(drag.negate().mul(age)),travel=float(1).sub(slow).div(drag)
  const centre=a0.xyz.add(a1.xyz.mul(travel)).add(uUp.mul(a5.z.mul(age).mul(age).mul(.5)))
  const velocity=a1.xyz.mul(slow).add(uUp.mul(a5.z.mul(age)))
  const viewCentre=cameraViewMatrix.mul(vec4(centre,1)).xyz,viewVelocity=cameraViewMatrix.mul(vec4(velocity,0)).xy
  const uc=clamp(u,0,1),grow=float(1).sub(sq(float(1).sub(uc))),size=mix(a4.x,a4.y,grow).mul(alive)
  const turn=a5.w.add(a4.z.mul(age)),cr=cos(turn),sr=sin(turn)
  const speed=length(viewVelocity),heading=viewVelocity.div(max(speed,1e-5))
  // Masks and mix() instead of select(): a nested select() left shared terms uninitialised in one branch.
  const stretched=step(1e-4,a6.x)
  const long=max(1,a6.x.mul(clamp(speed.mul(8).div(max(size,1e-4)),0,1)))
  const axisX=mix(vec2(cr,sr),heading.mul(long),stretched),axisY=mix(vec2(sr.negate(),cr),vec2(heading.y.negate(),heading.x).div(float(1).add(long.sub(1).mul(.5))),stretched)
  const corner=positionGeometry.xy
  const viewPosition=viewCentre.add(vec3(axisX.mul(corner.x).add(axisY.mul(corner.y)).mul(size),0))
  const material=premultiplied(new THREE.MeshBasicNodeMaterial())
  material.vertexNode=cameraProjectionMatrix.mul(vec4(viewPosition,1))
  const life=clamp(varying(u),0,1),frame=a5.x.add(floor(min(life.mul(a5.y),a5.y.sub(1))))
  const tap=texture(sheet,cellUv(frame,uv())),heat=tap.r
  const blend=mix(a6.y,a6.z,life),tint=mix(a2.xyz,a3.xyz,life)
  const lit=mix(tint.mul(heat).add(vec3(1).mul(a2.w).mul(heat.pow(3))),tint.mul(heat.mul(.55).add(.45)),blend)
  const fadeOut=mix(float(1).sub(life.mul(life)),float(1).sub(sq(life.mul(life).mul(life))),step(1.5,a5.y))
  const fadeIn=max(smoothstep(0,max(a6.w,1e-3),life),float(1).sub(step(1e-4,a6.w)))
  let alpha=tap.a.mul(a3.w).mul(fadeOut).mul(fadeIn)
  if(core.tier.soft){
   // Fade where a particle meets the scene behind it, so a puff does not cut a hard line into the floor.
   const sceneZ=perspectiveDepthToViewZ(viewportDepthTexture(screenUV),cameraNear,cameraFar)
   alpha=alpha.mul(clamp(varying(viewPosition.z).sub(sceneZ).div(.6*core.unit),0,1))
  }
  material.colorNode=lit.mul(alpha);material.opacityNode=alpha.mul(blend)
  const mesh=instanced('sprite',quad,core.sprite,STRIDE.sprite,cap.sprites,material,order+3)
  batches.push({mesh,buffer:buf,range:{start:0,count:0},first:0,last:0,dirty:core.dirty.sprite,stride:STRIDE.sprite,key:'sprite'})
 }
 // ---------- debris ----------
 if(cap.meshes){
  // A chipped wedge: six vertices are enough to catch the light as it tumbles.
  const shard=new THREE.OctahedronGeometry(.5,0);shard.scale(1,.42,.7);shard.computeVertexNormals();disposables.push(shard)
  const buf=buffer(core.mesh,STRIDE.mesh),a=reader(buf,STRIDE.mesh)
  const m0=a(0),m1=a(1),m2=a(2),m3=a(3),m4=a(4)
  const age=uTime.sub(m0.w),u=age.div(m1.w),alive=step(0,u).mul(step(u,.9999))
  const drag=max(m4.x,1e-4),travel=float(1).sub(exp(drag.negate().mul(age))).div(drag)
  const flight=m0.xyz.add(m1.xyz.mul(travel)).add(uUp.mul(m4.y.mul(age).mul(age).mul(.5)))
  // Pieces that reach the floor stay on it.
  const centre=flight.add(uUp.mul(max(0,m4.z.sub(dot(flight,uUp)))))
  const angle=m3.w.mul(min(age,m1.w.mul(.8))),ca=cos(angle),sa=sin(angle),axis=m3.xyz
  const spin=(v:any)=>v.mul(ca).add(cross(axis,v).mul(sa)).add(axis.mul(dot(axis,v)).mul(float(1).sub(ca)))
  const scale=m2.w.mul(alive).mul(float(1).sub(smoothstep(.8,1,u)))
  const material=new THREE.MeshBasicNodeMaterial();material.toneMapped=false;material.fog=false;disposables.push(material)
  material.positionNode=centre.add(spin(positionGeometry.mul(scale)))
  const normal=varying(spin(normalGeometry)),shade=max(0,dot(normalize(normal),normalize(vec3(.35,.8,.45)))).mul(.75).add(.3)
  const cool=clamp(float(1).sub(varying(u)),0,1)
  material.colorNode=m2.xyz.mul(shade).add(vec3(1,.45,.12).mul(m4.w).mul(cool.mul(cool).mul(cool)))
  const mesh=instanced('mesh',shard,core.mesh,STRIDE.mesh,cap.meshes,material,order+1)
  batches.push({mesh,buffer:buf,range:{start:0,count:0},first:0,last:0,dirty:core.dirty.mesh,stride:STRIDE.mesh,key:'mesh'})
 }
 // ---------- ribbons ----------
 const ribbonPosition=new THREE.BufferAttribute(core.ribbonPosition,3),ribbonTint=new THREE.BufferAttribute(core.ribbonColor,4)
 {
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',ribbonPosition);geometry.setAttribute('tint',ribbonTint);geometry.setAttribute('uv',new THREE.BufferAttribute(core.ribbonUv,2))
  // The node material asks for a normal even though nothing here is lit.
  geometry.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(core.ribbonPosition.length),3))
  geometry.setIndex(new THREE.BufferAttribute(core.ribbonIndex,1));disposables.push(geometry)
  const material=premultiplied(new THREE.MeshBasicNodeMaterial())
  const tint=attribute('tint','vec4'),across=max(float(1).sub(sq(uv().y.mul(2).sub(1))),0),head=float(1).sub(smoothstep(.86,1,uv().x))
  material.colorNode=tint.xyz.mul(across.mul(sqrt(across))).add(vec3(1).mul(tint.w).mul(sq(across.mul(across).mul(across)))).mul(head)
  material.opacityNode=float(0)
  const mesh=new THREE.Mesh(geometry,material);mesh.frustumCulled=false;mesh.renderOrder=order+2;mesh.name='fx ribbon';group.add(mesh)
  batches.push({mesh,buffer:null,range:{start:0,count:0},first:0,last:0,dirty:null,stride:0,key:'ribbon'})
 }
 // ---------- beams ----------
 {
  const buf=buffer(core.beam,STRIDE.beam),a=reader(buf,STRIDE.beam)
  const b0=a(0),b1=a(1),b2=a(2),b3=a(3)
  const age=uTime.sub(b0.w),u=age.div(b1.w),alive=step(0,u).mul(step(u,.9999))
  const along=positionGeometry.x.add(.5),span=b1.xyz.sub(b0.xyz),at=b0.xyz.add(span.mul(along))
  const side=normalize(cross(span,cameraPosition.sub(at)))
  const wide=b2.w.mul(float(1).add(b3.x.mul(4))).mul(alive)
  const material=premultiplied(new THREE.MeshBasicNodeMaterial())
  material.positionNode=at.add(side.mul(positionGeometry.y.mul(wide)))
  const life=varying(u),t=uv().x,across=uv().y.mul(2).sub(1).mul(float(1).add(b3.x.mul(4)))
  // A jagged centre line, redrawn every other tick: straight for a laser, wild for an arc.
  const cell=t.mul(9).add(b3.z).add(floor(uTime.mul(.5)).mul(7.31)),hash=(v:any)=>fract(sin(v.mul(127.1)).mul(43758.5453))
  const wander=mix(hash(floor(cell)),hash(floor(cell).add(1)),fract(cell)).sub(.5).mul(8).mul(b3.x).mul(sin(t.mul(Math.PI)))
  const d=abs(across.sub(wander)),core_=exp(sq(d.div(.16)).negate()),glow=exp(sq(d.div(.5)).negate()).mul(.45)
  const flow=sin(t.mul(34).sub(uTime.mul(b3.y).mul(3)).add(b3.z)).mul(.2).add(.8)
  const hold=min(1,min(age.div(1.5),b1.w.sub(age).div(3))),ends=smoothstep(0,.04,t).mul(float(1).sub(smoothstep(.97,1,t)))
  material.colorNode=b2.xyz.mul(glow.add(core_)).add(vec3(1).mul(b3.w).mul(sq(core_))).mul(flow).mul(max(hold,0)).mul(ends).mul(step(life,.9999))
  material.opacityNode=float(0)
  const mesh=instanced('beam',quad,core.beam,STRIDE.beam,cap.beams,material,order+2)
  batches.push({mesh,buffer:buf,range:{start:0,count:0},first:0,last:0,dirty:core.dirty.beam,stride:STRIDE.beam,key:'beam'})
 }
 // ---------- ground: telegraphs, decals, shockwave rings ----------
 {
  const buf=buffer(core.flat,STRIDE.flat),a=reader(buf,STRIDE.flat)
  const f0=a(0),f1=a(1),f2=a(2),f3=a(3),f4=a(4),f5=a(5)
  const age=uTime.sub(f0.w),total=f1.w.add(f5.w),alive=step(0,age).mul(step(age,total.sub(.0001)))
  const sn=sin(f1.z),cs=cos(f1.z),forward=uRight.mul(sn).add(uForward.mul(cs)),side=uRight.mul(cs).sub(uForward.mul(sn))
  const local=positionGeometry.xy
  const material=premultiplied(new THREE.MeshBasicNodeMaterial())
  material.positionNode=f0.xyz.add(side.mul(local.x.mul(f1.x)).add(forward.mul(local.y.mul(f1.y))).mul(alive)).add(uUp.mul(f5.x))
  const q=varying(local),metres=q.mul(f1.xy),shape=f2.w,u=clamp(age.div(f1.w),0,1),left=f1.w.sub(age)
  // Telegraph: a thin bright outline, a faint floor inside it, and a fill that runs to the release.
  const radius=length(metres),reach=f1.x
  const dCircle=radius.sub(reach)
  const dLane=max(abs(metres.x).sub(f1.x),abs(metres.y).sub(f1.y))
  const bearing=abs(atan(metres.x,metres.y)),dCone=max(radius.sub(reach),bearing.sub(f4.x).mul(radius))
  // One float mask per shape, combined with mix(): see the note on select() in the sprite batch.
  const is=(n:number)=>step(n-.5,shape).mul(step(shape,n+.5)),isLane=is(1),isCone=is(2),isRing=is(3),isCell=is(4)
  const d=mix(mix(dCircle,dCone,isCone),dLane,isLane)
  const progress=mix(radius.div(reach),q.y.mul(.5).add(.5),isLane),run=mix(reach,f1.y.mul(2),isLane)
  const w=max(f5.y,fwidth(d).mul(1.5))
  const outline=smoothstep(w.negate(),w.mul(-.6),d).mul(float(1).sub(smoothstep(w.mul(-.3),0,d)))
  const inside=float(1).sub(smoothstep(w.mul(-.4),0,d))
  const k=mix(u,float(1).sub(u),step(1.5,f4.y))
  const filled=float(1).sub(smoothstep(k.sub(.004),k.add(.004),progress))
  const front=float(1).sub(smoothstep(0,w.mul(1.3),abs(progress.sub(k)).mul(run))).mul(step(.02,k)).mul(step(k,.98))
  const released=step(f1.w,age),pop=clamp(mix(min(1,age.div(3)),float(1).sub(age.sub(f1.w).div(max(f5.w,1))),released),0,1)
  const warn=inside.mul(filled.mul(.1).add(.05).add(front.mul(.5))).add(outline.mul(.95)).mul(pop)
  // (Edges in rising order: a reversed smoothstep is undefined in WGSL and came out as NaN.)
  const hot=float(1).sub(smoothstep(f4.z.sub(1),f4.z.add(2),left))
  const warnTint=mix(f2.xyz,f3.xyz,hot)
  const warnColor=warnTint.mul(warn).mul(outline.mul(.5).add(1)),warnAlpha=warn.mul(.5)
  // Shockwave: a thin edge that runs out to its radius, with a short wake inside it.
  const ringAt=length(q),inv=float(1).sub(u),eased=float(1).sub(inv.mul(inv).mul(inv)),ringR=mix(f4.x,f4.y,eased),thick=max(f4.z.mul(float(1).sub(u.mul(.55))),1e-3)
  const edge=exp(sq(ringAt.sub(ringR).div(thick)).negate())
  const wake=smoothstep(ringR.sub(thick.mul(5)),ringR,ringAt).mul(step(ringAt,ringR)).mul(.22)
  const ringFade=inv.mul(sqrt(inv)).mul(f3.w)
  const ringColor=f2.xyz.mul(edge.add(wake)).add(vec3(1).mul(sq(sq(edge))).mul(.4)).mul(ringFade)
  // Decal: one cell of the sheet (scorch, cracks), cooling from its first colour to its second.
  const growth=max(mix(f4.w,1,eased),1e-3),cellAt=q.div(growth).mul(.5).add(.5)
  const inCell=step(abs(q.x),growth).mul(step(abs(q.y),growth))
  const tap=texture(sheet,cellUv(f4.x,cellAt)),cover=mix(f4.y,f4.z,u)
  const decalAlpha=tap.a.mul(f3.w).mul(inCell).mul(min(1,age.div(2))).mul(float(1).sub(smoothstep(.72,1,u)))
  const decalColor=mix(mix(f2.xyz,f3.xyz,sqrt(u)).mul(tap.r).mul(1.6),mix(f2.xyz,f3.xyz,sqrt(u)),cover).mul(decalAlpha)
  material.colorNode=mix(mix(warnColor,decalColor,isCell),ringColor,isRing)
  material.opacityNode=mix(mix(warnAlpha,decalAlpha.mul(cover),isCell),float(0),isRing)
  const mesh=instanced('flat',square,core.flat,STRIDE.flat,cap.flats,material,order)
  batches.push({mesh,buffer:buf,range:{start:0,count:0},first:0,last:0,dirty:core.dirty.flat,stride:STRIDE.flat,key:'flat'})
 }
 // ---------- distortion ----------
 if(cap.distorts){
  const buf=buffer(core.distort,STRIDE.distort),a=reader(buf,STRIDE.distort)
  const d0=a(0),d1=a(1)
  const age=uTime.sub(d0.w),u=age.div(d1.w),alive=step(0,u).mul(step(u,.9999))
  const radius=mix(d1.x,d1.y,float(1).sub(sq(float(1).sub(clamp(u,0,1))))).mul(alive)
  const viewCentre=cameraViewMatrix.mul(vec4(d0.xyz,1)).xyz
  const material=new THREE.MeshBasicNodeMaterial();material.transparent=true;material.depthWrite=false;material.toneMapped=false;material.fog=false;disposables.push(material)
  material.vertexNode=cameraProjectionMatrix.mul(vec4(viewCentre.add(vec3(positionGeometry.xy.mul(radius).mul(2.5),0)),1))
  const q=uv().mul(2).sub(1).mul(1.25),r=length(q),life=varying(u)
  const lens=exp(sq(r.sub(.8).div(.14)).negate()).mul(clamp(float(1).sub(life),0,1)).mul(clamp(life.mul(8),0,1))
  material.colorNode=viewportSharedTexture(screenUV.add(q.div(max(r,1e-4)).mul(lens).mul(d1.z))).rgb
  material.opacityNode=step(.002,lens)
  const mesh=instanced('distort',quad,core.distort,STRIDE.distort,cap.distorts,material,order+4)
  batches.push({mesh,buffer:buf,range:{start:0,count:0},first:0,last:0,dirty:core.dirty.distort,stride:STRIDE.distort,key:'distort'})
 }
 // ---------- lights: always in the scene, dark when idle, so the light count never changes ----------
 const lights=core.lights.map(()=>{const l=new THREE.PointLight(0xffffff,0,1,2);l.name='fx light';group.add(l);return l})

 let warm=0,ready=false,drawCalls=0
 const info={...core.stats(),drawCalls:0,drawCallsMax:batches.length,backend:(renderer.backend as any).isWebGPUBackend?'WebGPU':'WebGL2',soft:core.tier.soft,distortion:cap.distorts>0,ready:false}
 function upload(){
  for(const b of batches){
   if(!b.buffer||!b.dirty||b.dirty[1]<b.dirty[0])continue
   // One range per buffer. A batch that is hidden keeps its range until it is next drawn, so widen it.
   const pending=b.buffer.updateRanges.length>0
   const first=pending?Math.min(b.first,b.dirty[0]):b.dirty[0],last=pending?Math.max(b.last,b.dirty[1]):b.dirty[1]
   b.first=first;b.last=last;b.range.start=first*b.stride;b.range.count=(last-first+1)*b.stride
   if(!pending)b.buffer.updateRanges.push(b.range)
   b.buffer.needsUpdate=true
   b.dirty[0]=1e9;b.dirty[1]=-1
  }
  if(core.dirty.ribbon){ribbonPosition.needsUpdate=true;ribbonTint.needsUpdate=true;core.dirty.ribbon=false}
 }
 return {
  /** Shake, zoom and hit-stop for the host to apply: trauma 0..1, x/y/roll -1..1 (scale by your largest
   *  offset), zoom as a fraction of the field of view (positive pushes in), hitStop in ticks left. */
  camera:core.camera,
  /** Full-screen values for the host's overlay or post pass, each 0..1. flash is already capped. */
  screen:core.screen,
  group,names:core.names,droppedOf:core.droppedOf,
  setCamera(camera:Camera){viewCamera=camera},
  spawn(name:string,params?:SpawnParams){return core.spawn(name,params)},
  move:core.move,stop:core.stop,cues:core.drainCues,setTier:core.setTier,setReducedMotion:core.setReducedMotion,reset:core.reset,
  /** Advance to a simulation tick; alpha is the render fraction toward the next one. Call once a frame, before render. */
  update(simTick:number,alpha=0){
   const p=viewCamera?viewCamera.matrixWorld.elements:null
   const time=core.update(simTick,alpha,p?p[12]:0,p?p[13]:1e4,p?p[14]:0)
   uTime.value=time
   upload()
   drawCalls=0
   for(const b of batches){
    // An empty batch is not drawn. During the frames after prewarm everything is, once, so that
    // buffers, the sheet and the distortion copy exist before play starts.
    const live=b.key==='ribbon'?core.ribbonsLive()>0:core.until[b.key]>simTick
    b.mesh.visible=warm>0||live
    if(b.mesh.visible)drawCalls++
   }
   if(warm>0)warm--
   for(let i=0;i<lights.length;i++){
    const from=core.lights[i],to=lights[i]
    to.position.set(from.x,from.y,from.z);to.color.setRGB(from.r,from.g,from.b);to.intensity=from.intensity*lightScale;to.distance=from.distance
   }
  },
  /** Build every pipeline now. Call it behind the loading cover, after the scene's own lights
   *  exist, then render at least two frames before play is judged. */
  async prewarm(camera?:Camera){
   if(camera)viewCamera=camera
   for(const b of batches)b.mesh.visible=true
   if(viewCamera)await renderer.compileAsync(scene as any,viewCamera)
   warm=3;ready=true
  },
  /** For a host that compiles its scene itself (the planet links its pipelines against its own
   *  render target): show every batch now and for the next `frames` updates, so the host's
   *  compile and its first draws create the buffers, the sheet and the pipelines. */
  stage(frames=3){
   for(const b of batches)b.mesh.visible=true
   warm=frames;ready=true
  },
  /** Live counts and what this back end is doing. The same object every call. */
  stats(){const s=Object.assign(info,core.stats());s.drawCalls=drawCalls;s.ready=ready;return s},
  dispose(){
   group.removeFromParent()
   for(const d of disposables)d.dispose()
   for(const l of lights)l.dispose()
  }
 }
}
export type Fx=ReturnType<typeof createFx>
