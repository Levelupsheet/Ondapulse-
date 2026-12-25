import * as T from 'three/webgpu'
import {positionLocal,time,normalView,positionView,cameraViewMatrix,vec3,vec2,texture,uv,float,atan,asin,mix,smoothstep} from 'three/tsl'
import veilURL from '../assets/veil.webp'
import terrainURL from '../assets/planet-kestrel.webp'
import cloudURL from '../assets/planet-vapor.webp'
import {CPU_CANVAS} from './slices'

// The game's race decodes the veil off the main thread before the track is built and leaves it
// here (racing.ts). The skyline then paints once, with the veil, and gives the bitmap up.
let veilArt:ImageBitmap|null=null
export function skyVeil(bitmap:ImageBitmap){veilArt?.close();veilArt=bitmap}

// One cylindrical environment shared by the background and the wet track.
// The luminous horizon wraps continuously around banked sections.
export function skyline(id:number,detail:number){
 const c=document.createElement('canvas')
 c.width=detail?2560:1280;c.height=c.width/2
 // Painted once (twice when the veil comes late) and then read as a texture: painted in memory
 // (slices.ts, CPU_CANVAS). On the GPU its first upload held the browser's GPU process, which
 // also draws the tunnel that covers the race's load.
 const d=c.getContext('2d',CPU_CANVAS)!
 d.scale(c.width/3072,c.height/1536)
 const skyMap=new T.CanvasTexture(c);skyMap.colorSpace=T.SRGBColorSpace
 skyMap.wrapS=T.RepeatWrapping
 // Keep the star field live even if the panorama is unavailable. The same
 // image lights the mirror deck and wraps the skydome without a seam.
 function expose(veil?:HTMLImageElement|ImageBitmap){
  let seed=id+926
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  d.fillStyle='#020721';d.fillRect(0,0,3072,1536)
  if(veil){
   d.globalAlpha=.69;d.drawImage(veil,0,0,3072,1536);d.globalAlpha=1
  }
  const air=d.createLinearGradient(0,550,0,864)
  air.addColorStop(0,'#1741ad00');air.addColorStop(.71,id%2?'#753cce76':'#116ac490')
  air.addColorStop(.77,'#ffb179b8');air.addColorStop(1,'#14092400')
  d.fillStyle=air;d.fillRect(0,550,3072,314)
  for(let i=0;i<10800;i++){
   const x=rand()*3072,y=rand()*1536,w=.45+rand()**9*2
   d.fillStyle=i%3?'#badcffb9':'#ffdbb9ac';d.fillRect(x,y,w,w)
   if(i%93===0){
    const g=d.createRadialGradient(x,y,.1,x,y,10)
    g.addColorStop(0,'#e7f8ff');g.addColorStop(.12,'#8ccaff99');g.addColorStop(1,'#649aff00')
    d.fillStyle=g;d.fillRect(x-10,y-10,20,20)
   }
  }
  skyMap.needsUpdate=true
 }
 if(veilArt){
  // The picture is the one the two paints below end with: the same calls in the same order.
  const art=veilArt;veilArt=null
  expose(art);art.close()
  return skyMap
 }
 expose()
 const veil=new Image()
 veil.onload=()=>expose(veil)
 veil.src=veilURL
 return skyMap
}

export function mirrorDeck(map:T.Texture,panorama:T.Texture,detail:number,id:number,length:number){
 const m=new T.MeshStandardNodeMaterial({side:T.DoubleSide,map,roughness:.34,metalness:.31})
 // Use the camera's actual reflected ray. Small changes in plate grain
 // refract the skyline independently of player speed and track twist.
 const ray=positionView.normalize().reflect(normalView).transformDirection(cameraViewMatrix.transpose())
 const grain=texture(map,uv().mul(vec2(3.7,2.3))).g
 const grooves=texture(map,uv().mul(vec2(.82,3.15))).r
 const ripple=grain.sub(.095).mul(.137).add(grooves.mul(.074))
 const sample=vec2(atan(ray.z,ray.x).div(-Math.PI*2).add(.5-id*.93/(Math.PI*2)),asin(ray.y.clamp(-1,1)).div(Math.PI).add(.5))
 const city=texture(panorama,sample.add(vec2(ripple.mul(.16),ripple))).rgb
 const edge=uv().x.sub(.5).abs()
 const fresnel=float(1).sub(normalView.dot(positionView.normalize()).abs()).pow(3)
 const banks=mix(vec3(.03,.64,1),vec3(.67,.06,1),uv().x).mul(edge.pow(4).mul(4))
 // Shadowing is evaluated in track metres, independent of camera roll.
 const s=uv().y.mul(68)
 const shadow=(start:number,end:number,period:number,width:number)=>{
  const phase=s.sub(start).add(uv().x.mul(2.2)).div(period).fract().sub(.5).abs()
  const open=smoothstep(start-6,start,s).mul(float(1).sub(smoothstep(end,end+6,s)))
  return open.mul(smoothstep(.5-width/period,.48,phase))
 }
 const gallery=s.sub(length*.065).mod(length*.16)
 let occlusion=smoothstep(0,14,gallery).mul(float(1).sub(smoothstep(282,308,gallery))).mul(.58).max(0)
 if(id===0){
  for(const [start,end] of [[36,402],[length*.31,length*.42],[length*.78,length*.82]]){
   occlusion=occlusion.max(shadow(start,end,27,6))
  }
 }
 m.colorNode=texture(map).rgb.mul(float(.77).sub(occlusion.mul(.52)))
 m.roughnessNode=float(.39).add(occlusion.mul(.41)).add(grain.mul(.15))
 // Reflections follow the deck frame even through a bank or loop.
 const lights=uv().x.mul(2).sub(1).abs().sub(.46).abs().mul(-20).exp()
 const joints=s.mul(.0098).fract().sub(.5).abs().mul(-18).exp()
 const glints=lights.mul(joints).mul(vec3(.37,.67,.92)).mul(grain.add(.3))
 m.emissiveNode=glints.add(city.mul(.88).mul(float(1).sub(occlusion.mul(.7))).add(banks).mul(fresnel).mul(grain.mul(2).add(grooves.mul(2)).add(.26)))
 if(detail>1){m.bumpMap=map;m.bumpScale=.022}
 return m
}


// Render the horizon in the same albedo as the approach film. The planet
// rotates in the scene and a separate wind layer drifts across its surface.
export function orbitalWorld(id:number){
 const surface=new T.MeshBasicNodeMaterial({fog:false,toneMapped:false})
 const loader=new T.TextureLoader()
 const crust=loader.load(terrainURL),mist=loader.load(cloudURL)
 crust.colorSpace=T.SRGBColorSpace
 for(const t of [mist,crust])t.wrapS=t.wrapT=T.MirroredRepeatWrapping
 surface.map=crust;surface.alphaMap=mist
 const ray=positionLocal.normalize()
 const texCoord=ray.xy.mul(.86).add(ray.z.mul(.27)).add(.5)
 const wind=texCoord.mul(1.83).add(vec2(time.mul(.003),0))
 const haze=texture(mist,wind).r.smoothstep(.22,.69)
 const shadow=texture(mist,wind.add(vec2(.013,-.009))).r
 const terrain=texture(crust,texCoord).rgb.mul(vec3(.72,1.16,1.42)).mul(float(1).sub(shadow.mul(.56)))
 const soil=mix(terrain,vec3(.62,.82,1),haze.mul(.62))
 const facing=normalView.dot(positionView.normalize().negate()).clamp()
 const frost=id%2?vec3(.48,.28,1):vec3(.076,.51,1)
 const daylight=ray.dot(vec3(-.75,.58,.22)).mul(2.4).add(.24).clamp()
 const rim=facing.mul(-8).exp().mul(1.62).add(facing.mul(-3).exp().mul(.46))
 const day=soil.mul(mix(vec3(.028,.038,.089),vec3(1.02,1.1,1.26),daylight))
 surface.colorNode=day.add(frost.mul(rim).mul(daylight.mul(.8).add(.35)))
 return surface
}
