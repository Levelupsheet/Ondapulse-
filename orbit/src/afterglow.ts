import * as T from 'three/webgpu'
import {normalView,positionView,cameraViewMatrix,vec3,vec2,texture,uv,float,atan,asin,mix,smoothstep} from 'three/tsl'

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
 const sky=d.createLinearGradient(0,250,0,970)
 ;['#02051a','#0b1840',cold?'#224990':'#424a93',cold?'#44c4da':'#c480ac',cold?'#ceeaff':'#ffb877','#451e55','#101228','#040718'].forEach((s,i)=>sky.addColorStop([0,.32,.49,.61,.70,.76,.84,1][i],s))
 d.fillStyle=sky;d.fillRect(0,0,3072,1536)
 d.globalCompositeOperation='lighter'
 for(let i=0;i<4100;i++){
  d.globalAlpha=rand()*.75;d.fillStyle='#cde4ff';d.fillRect(3072*rand(),680*rand(),rand()**4*2+.55,.95)
 }
 for(let i=0;i<640;i++){
  d.save()
  const x=rand()*3072
  d.translate(x,560+73*Math.sin(x*.008)+rand()*145);d.scale(1,.035+.095*rand())
  const g=d.createRadialGradient(0,0,0,0,0,99)
  g.addColorStop(0,'#ffa9ea');g.addColorStop(1,'#762ebe00')
  d.globalAlpha=rand()*.12;d.fillStyle=g;d.fillRect(-99,-99,198,198);d.restore()
 }
 d.globalAlpha=1
 for(const x of [372,1860,2680]){
  const g=d.createRadialGradient(x,707,0,x,707,246)
  g.addColorStop(0,'#fff');g.addColorStop(.07,'#ffc890');g.addColorStop(.4,'#ff7e6850');g.addColorStop(1,'#ff616100')
  d.fillStyle=g;d.fillRect(x-246,461,492,492)
 }
 d.globalCompositeOperation='source-over'
 for(let band=0;band<3;band++){
  for(let x=0;x<3072;){
   const w=6+rand()*17,h=rand()**3*110+rand()*45,y=748+band*28-h
   d.fillStyle=['#504c825c','#302b5899','#11172f'][band]
   d.fillRect(x,y,w,310);d.fillRect(x+w*.3,y-9*w/15,w*.4,20)
   for(let j=3;j<w-1;j+=4)for(let i=4;i<h;i+=5)if(rand()<.34){
    d.fillStyle=rand()<.55?'#96dfffaa':'#ffc893a1';d.fillRect(x+j,y+i,2,1)
   }
   x+=w+rand()*3
  }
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
