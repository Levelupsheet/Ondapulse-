import * as T from 'three/webgpu'
import {normalView,positionView,cameraViewMatrix,vec3,vec2,texture,uv,float,atan,asin,mix,smoothstep} from 'three/tsl'
import {positionLocal,time} from 'three/tsl'
import terrainURL from '../assets/planet-kestrel.webp'
import cloudURL from '../assets/planet-vapor.webp'

// One cylindrical environment shared by the background and the wet track.
// The luminous horizon wraps continuously around banked sections.
export function skyline(id:number,detail:number){
 const c=document.createElement('canvas')
 c.width=detail>1?3072:1536;c.height=c.width/2
 const d=c.getContext('2d')!,scale=c.width/3072
 d.scale(scale,scale)
 let seed=id+926
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const cold=id%2===1
 // Filament clouds along a tilted galactic plane, continuous across the seam.
 d.fillStyle='#02061b';d.fillRect(0,0,3072,1536)
 d.globalCompositeOperation='lighter'
 for(let i=0;i<1200;i++){
  const x=rand()*3072,r=9+rand()**3*132
  const y=728+159*Math.sin(x*Math.PI/1536)+(rand()-.5)*r*2+32*Math.sin(x*Math.PI/192)
  for(const u of [x,x<1536?x+3072:x-3072]){
   const g=d.createRadialGradient(u,y,0,u,y,r)
   g.addColorStop(0,i%3?'#16689912':cold?'#7d52ee15':'#f8529e18');g.addColorStop(1,'#00000000')
   d.fillStyle=g;d.fillRect(u-r,y-r,2*r,2*r)
  }
 }
 for(let i=0;i<9200;i++){
  const x=rand()*3072,y=rand()*1536,w=.45+rand()**9*2
  d.fillStyle=i%3?'#badcff99':'#ffdbb99c';d.fillRect(x,y,w,w)
 }
 const skyMap=new T.CanvasTexture(c);skyMap.colorSpace=T.SRGBColorSpace
 skyMap.wrapS=T.RepeatWrapping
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
 const sample=vec2(atan(ray.z,ray.x).div(-Math.PI*2).add(.5),asin(ray.y.clamp(-1,1)).div(Math.PI).add(.5))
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
 m.emissiveNode=city.mul(.52).mul(float(1).sub(occlusion.mul(.7))).add(banks).mul(fresnel).mul(grain.mul(2).add(grooves.mul(2)).add(.26))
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
 const soil=mix(terrain,vec3(.81,.93,1),haze.mul(.74))
 const facing=normalView.dot(positionView.normalize().negate()).clamp()
 const frost=id%2?vec3(.48,.28,1):vec3(.076,.51,1)
 const daylight=ray.dot(vec3(-.75,.58,.22)).mul(2.4).add(.24).clamp()
 const rim=facing.mul(-8).exp().mul(1.62).add(facing.mul(-3).exp().mul(.46))
 const day=soil.mul(mix(vec3(.028,.038,.089),vec3(1.72,1.57,1.4),daylight))
 surface.colorNode=day.add(frost.mul(rim).mul(daylight.mul(.8).add(.35)))
 return surface
}
