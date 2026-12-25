import * as T from 'three/webgpu'
import {float, vec2, vec3, positionLocal, positionView, normalView, texture, uv, uniform, mix} from 'three/tsl'
import {environment as skyArt} from './environment'
import {downwash} from './downwash'
import type {Mounts} from './selected-hull'
import {Forge} from './forge'
import {CPU_CANVAS,type Pause} from './slices'

const tau=2*Math.PI
const ease=(x:number)=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)}
const vector=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const additive={transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,toneMapped:false}

function nightSky(){
 const c=document.createElement('canvas');c.width=2048;c.height=1024
 const ctx=c.getContext('2d',CPU_CANVAS)!
 ctx.fillStyle='#020513';ctx.fillRect(0,0,c.width,c.height)
 let seed=79
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 for(let i=0;i<2350;i++){
  const x=rand()*c.width,y=rand()*c.height,r=.4+rand()**5*1.1
  ctx.fillStyle=i%4?'#cceaff':'#ffebdd';ctx.globalAlpha=rand()*.86+.12
  ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()
  if(r>1.36){
   const light=ctx.createRadialGradient(x,y,0,x,y,9)
   light.addColorStop(0,'#70aaff88');light.addColorStop(1,'#3169dc00')
   ctx.fillStyle=light;ctx.fillRect(x-9,y-9,18,18)
  }
 }
 const tex=new T.CanvasTexture(c)
 tex.colorSpace=T.SRGBColorSpace
 return tex
}

// The sky plane and surface share one tangent. Compute the optical depth on
// both sides of the limb, including when the camera banks across the sunrise.
function orbit(sky:T.Group,albedo:T.Texture,vapor:T.Texture,stars:T.Texture){
 const radius=233,center=vector(0,-210,-182)
 const tangent=Math.sqrt(center.lengthSq()-radius*radius)
 const sun=vec3(skyArt.sunrise[0],skyArt.sunrise[1],skyArt.sunrise[2]).normalize()
 const polar=skyArt.id==='rime-3',volcanic=skyArt.id==='cinder-7'
 const ice=volcanic?vec3(.95,.19,.066):vec3(.075,.45,1)
 const gold=polar?vec3(.22,.98,.94):vec3(1,.39,.095)
 stars.wrapS=stars.wrapT=T.RepeatWrapping
 const dome=new T.MeshBasicNodeMaterial({fog:false, toneMapped:false})
 const ray=positionLocal.normalize()
 const gap=float(tangent).sub(ray.dot(vec3(center))).max(0)
 const distance=ray.sub(sun).length()
 const corona=gold.mul(distance.mul(-19).exp().mul(.52).add(distance.mul(-4).exp().mul(.049)))
 const fire=vec3(3,1.65,.77).mul(distance.mul(-96).exp().mul(3))
  .add(gold.mul(ray.y.sub(sun.y).abs().mul(-480).exp().mul(distance.mul(-12).exp())))
 const edge=gap.mul(-.34).exp().mul(.7).add(gap.mul(-.067).exp().mul(.14))
 // Allow the return camera to pitch and bank past the limb on wide screens.
 // Anchor stars in the original plane coordinates so padding never stretches them.
 const starUV=positionLocal.xy.div(vec2(1400,700)).mul(2.25).add(.5)
 dome.colorNode=texture(stars,starUV).rgb.add(ice.mul(edge)).add(corona).add(fire)
 dome.map=stars
 const far=new T.Mesh(new T.PlaneGeometry(2800,1400).translate(0,0,-310),dome)
 sky.add(far)
 const mat=new T.MeshBasicNodeMaterial({fog:false,toneMapped:false})
 mat.map=albedo
 const travel=uniform(new T.Vector2())
 const coords=positionLocal.xy.div(radius*.56).add(.5).add(travel)
 // A second cloud shell drifts over the terrain and casts a displaced
 // shadow on the day side. Keep the entry card and planet on the same palette.
 const drift=coords.mul(1.7).add(travel.mul(.56))
 const cloud=texture(vapor,drift).r.smoothstep(.29,.69)
 const shade=texture(vapor,drift.add(vec2(.014,-.009))).r
 const tint=polar?vec3(.6,1.38,1.95):volcanic?vec3(2.15,.61,.32):vec3(1,1,1)
 const rock=texture(albedo,coords).rgb.mul(tint).mul(float(1).sub(shade.mul(.52)))
 const soil=mix(rock,polar?vec3(.77,.9,1):volcanic?vec3(.8,.42,.2):vec3(.88,.9,.97),cloud.mul(.63))
 const incoming=positionView.normalize()
 const facing=normalView.dot(incoming.negate()).max(0)
 const horizon=facing.mul(-7).exp(),inner=facing.mul(-2.8).exp()
 const daylight=positionLocal.x.div(radius).mul(-3.2).add(.58).clamp()
 const warmth=daylight.pow(3)
 const lit=soil.mul(mix(vec3(.2,.31,.52),vec3(1.75,1.4,1.02),daylight))
 const spec=positionLocal.x.div(radius).add(.042).abs().mul(-30).exp()
 const veil=mix(ice,gold,warmth).mul(horizon.mul(1.46).add(inner.mul(.24)))
 mat.colorNode=lit.add(veil).add(vec3(1,.57,.25).mul(spec).mul(inner.pow(1.6)).mul(2.2))
  .add(vec3(1,.86,.72).mul(facing.mul(-38).exp()))
 const world=new T.Mesh(new T.SphereGeometry(radius,192,128),mat)
 world.position.copy(center);world.rotation.x=-1.087;sky.add(world)
 return (k:number)=>{
  const bank=ease(k/.48)
  sky.rotation.set(.014+.34*ease((k-.16)/.34),0,.21-bank*.39)
  travel.value.set(.012+skyArt.vaporDrift[0]*k,.05+skyArt.vaporDrift[1]*k)
 }
}

// Recessed baffles and individual ion streams sit on the actual engine axes
// of the three Blender hulls. Each stream narrows and fades away from its throat.
export function drives(ship:T.Group,frame:number,halo:T.Texture,compact=false,mounts?:Mounts){
 const root=new T.Group()
 ship.add(root)
 const span=mounts?.span??[1.14,1.95,2.48][frame-1]
 if(mounts)root.position.z=mounts.aft-3.36
 const fittings=new Forge(compact)
 const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.46,roughness:.32})
 const plasma=new T.MeshBasicNodeMaterial({...additive,side:T.DoubleSide})
 const v=uv().y
 const soft=normalView.dot(positionView.normalize().negate()).abs().pow(1.4)
 const intensity=uniform(1)
 plasma.colorNode=mix(vec3(.002,.056,1),vec3(.08,.78,1),v.pow(2))
 plasma.opacityNode=v.pow(3.8).mul(soft).mul(intensity).mul(.79)
 const jets:T.Mesh[]=[],flares:T.Sprite[]=[]
 function glow(x:number,y:number,z:number,tint:number){
  const sprite=new T.Sprite(new T.SpriteMaterial({...additive,map:halo,color:tint}))
  sprite.position.set(x,y,z);root.add(sprite)
  return sprite
 }
 for(const side of [-1,1]){
  const x=span*side
  if(mounts){
   // Socket the nozzles into the underside at the measured aft stations.
   fittings.link(0x283441,[x,.03,2.12],[x,.06,3.35],.49,1.02)
   fittings.link(0x536171,[x*.64,-.18,1.5],[x,-.09,2.98],.19,1.6)
  }else if(frame!==1){
   // Bridge the long engine pylons with armoured spars on the wide hulls.
   for(let j=0;j<4;j++){
    const z=.38+j*.26
    fittings.link(j%2?0x334861:0x899baa,[side*.54,.32,z],[x,.28,z+.65],.177,.97,1.34)
   }
   fittings.link(0xfaac55,[side*.62,.5,.87],[x,.47,1.52],.033,1)
   fittings.link(0x142439,[side*.56,.36,1.39],[x,.37,2.08],.089,1)
  }
  for(const [z,r,w,c] of [[3.47,.396,.053,0x3d4657],[3.51,.342,.018,0x72faff],[3.29,.494,.026,0xe89d58],[2.77,.59,.03,0x95acbf]])
   fittings.hoop(c,[x,.08,z],r,w,0,c===0x72faff)
  for(let j=0;j<24;j++){
   const a=j*tau/24,dx=Math.sin(a),dy=Math.cos(a)
   fittings.link(j%2?0x636f7d:0xb4bbbd,[x+dx*.514,.08+dy*.514,3.24],[x+dx*.436,.08+dy*.436,3.49],.044,.92)
  }
  if(!mounts)for(let j=0;j<7;j++){
   const z=1.04+j*.196
   fittings.link(0xb7c6ce,[x-.14,.76,z],[x+.14,.76,z],.024,1)
  }
  for(const r of [.32,.16]){
   const tube=new T.CylinderGeometry(r,.01,1,32,1,true).translate(0,-.5,0).rotateX(-Math.PI/2)
   const jet=new T.Mesh(tube,plasma)
   jet.position.set(x,.08,3.49);jets.push(jet);root.add(jet)
  }
  const core=glow(x,.08,3.55,0x87f9ff),flare=glow(x,.08,3.6,0x51baff)
  flares.push(core,flare)
  const nav=glow(side*(mounts?span+.42:frame===2?4.1:3.65),mounts?.29:frame===2?.64:.24,3.3,side===1?0x72fff6:0xff5039)
  nav.scale.set(.42,.42,1)
  fittings.oval(0xe1faff,[nav.position.x,nav.position.y,nav.position.z],[.055,.045,.09],0,0,true)
 }
 fittings.build(root,metal).name='Engine fittings'
 return (power:number,t:number)=>{
  const hot=power*(.96+.04*Math.sin(51*t))
  intensity.value=.3+.7*hot
  jets.forEach((o,i)=>{o.visible=hot>.01;o.scale.z=.25+hot*(i%2?4.8:3.7)})
  flares.forEach((o,i)=>{
   const r=i%2?2.3+hot*1.4:.87+hot*.42
   o.scale.set(r,i%2?r*.28:r,1)
   o.material.opacity=(i%2?.52:.93)*(.14+hot)
  })
 }
}

// Near-field vapor is sampled in front of the lens. The opaque interval
// masks the switch from astronomical distances to the local refinery frame.
function cloudDeck(camera:T.PerspectiveCamera,noise:T.Texture){
 const veil=new T.MeshBasicNodeMaterial({transparent:true,depthTest:false,depthWrite:false,toneMapped:false,fog:false})
 veil.map=noise
 const p=uniform(0),density=uniform(0),mixIn=uniform(0)
 const coord=uv().sub(.5).mul(p.mul(-.17).add(.46)).add(.5)
 const a=texture(noise,coord.add(vec2(p.mul(.09),p.mul(-.17))))
 const b=texture(noise,uv().mul(.58).add(vec2(.13,p.mul(.25))))
 const gas=a.r.mul(.76).add(b.r.mul(.24))
 veil.opacityNode=density.mul(2.24).add(gas.mul(2)).sub(1.16).clamp().mul(density.mul(4).clamp())
 veil.colorNode=mix(vec3(.49,.63,.79),vec3(.15,.25,.28),mixIn)
  .mul(gas.mul(.56).add(a.g.mul(.34)).add(.34))
 const screen=new T.Mesh(new T.PlaneGeometry(1,1),veil)
 screen.visible=false;screen.position.z=-.23;screen.renderOrder=2000;screen.frustumCulled=false
 camera.add(screen)
 return (k:number)=>{
  p.value=ease((k-.3)/.36)
  density.value=ease((k-.352)/.108)*(1-ease((k-.49)/.096))
  mixIn.value=ease((k-.45)/.14)
  screen.visible=density.value>0
  const h=.462*Math.tan(camera.fov*Math.PI/360)
  screen.scale.set(h*camera.aspect,h,1)
 }
}

export async function descent(sky:T.Group,detail:T.Group,camera:T.PerspectiveCamera,span:number,halo:T.Texture,pause?:Pause){
 const ship=detail.parent!
 const loader=new T.TextureLoader()
 const [terrain,smoke]=await Promise.all([loader.loadAsync(skyArt.terrain),loader.loadAsync(skyArt.vapor)])
 terrain.colorSpace=T.SRGBColorSpace;terrain.anisotropy=4
 // Each of these paints a canvas or builds a large mesh: a task apiece.
 await pause?.('film art',true)
 const landing=downwash(sky,detail,camera,span,smoke,halo)
 await pause?.('downwash',true)
 const stars=nightSky()
 await pause?.('night sky',true)
 const space=orbit(sky,terrain,smoke,stars),cloud=cloudDeck(camera,smoke)
 await pause?.('orbit view')
 return (k:number,t:number,aspect:number,outbound=false)=>{
  sky.visible=k<.475
  landing(k)
  cloud(k)
  if(k>=1)return
  if(!sky.visible)return
  space(k)
  // Chase coordinates: relative motion from a close three-quarter view
  // into an over-the-engines dive. Keep the wingtips inside phone safe areas.
  const a=ease(k/.49)
  const d=Math.max(aspect<.9?15.6:18.5,13.2/aspect)
  const depth=d*(1.12-.23*Math.sin(a*Math.PI)+a*.45)
  camera.position.set(0,0,0);camera.quaternion.identity()
  ship.position.set((a-.5)*depth*.12*Math.min(1,aspect),depth*((aspect<.9?-.063:-.012)*(1-a)+.018*a),-depth)
  ship.rotation.set(.28-.24*a+.08*Math.sin(a*Math.PI),.38*(1-a),.11*Math.sin(a*Math.PI*2),'YXZ')
  const exit=outbound?ease(1-k/.32):0
  // Continue the climb past the limb and arc up to the combat camera.
  sky.rotation.x-=exit*.53
  ship.rotation.x+=exit*1.25
  ship.rotation.y*=1-exit
  ship.position.x*=1-exit
  ship.position.y-=exit*depth*.206
  ship.scale.setScalar((aspect<.9?.78:1)*(1-.74*exit))
 }
}
