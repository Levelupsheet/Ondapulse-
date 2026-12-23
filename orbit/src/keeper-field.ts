import * as T from 'three/webgpu'

// Bearing teeth and a dark keyline distinguish damaging areas from the
// refinery's permanent vent circles. Do not move or resize the outer edge.
function plate(){
 const tile=document.createElement('canvas')
 tile.width=tile.height=384
 const c=tile.getContext('2d')!
 c.translate(192,192)
 const halo=c.createRadialGradient(0,0,10,0,0,192)
 halo.addColorStop(0,'#dc641418')
 halo.addColorStop(.7,'#fd821532')
 halo.addColorStop(.91,'#80231885')
 halo.addColorStop(.94,'#240e12f5')
 halo.addColorStop(.985,'#240e12ff')
 halo.addColorStop(1,'#240e1200')
 c.fillStyle=halo
 c.fillRect(-192,-192,384,384)
 c.strokeStyle='#fff'
 c.lineWidth=5
 c.beginPath();c.arc(0,0,186,0,2*Math.PI);c.stroke()
 for(let j=0;j<12;j++){
  c.rotate(Math.PI/6)
  c.beginPath()
  c.moveTo(-15,-174);c.lineTo(0,-152);c.lineTo(15,-174)
  c.lineTo(7,-174);c.lineTo(0,-166);c.lineTo(-7,-174);c.closePath()
  c.fillStyle='#fff'
  c.fill()
  c.lineWidth=2
  c.beginPath();c.arc(0,0,170,.12,.405);c.stroke()
  c.fillRect(36,-162,3,8)
 }
 const texture=new T.CanvasTexture(tile)
 texture.colorSpace=T.SRGBColorSpace
 return texture
}

type Warning={at:number,areas:{x:number,z:number,r:number}[]}
export function keeperField(group:T.Group,marks:T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>[]){
 const glyph=plate()
 for(const m of marks){
  m.material.map=glyph
  m.material.blending=T.NormalBlending
  m.renderOrder=2
 }
 // Four fixed slots, one shared material and one moving sweep per zone.
 const edge=new T.RingGeometry(.958,1,64)
 const light=new T.MeshBasicMaterial({color:0xffdc94,transparent:true,opacity:.76,
  depthWrite:false,blending:T.AdditiveBlending,toneMapped:false})
 const sweeps=marks.map(()=>{
  const ring=new T.Mesh(edge,light)
  ring.rotation.x=-Math.PI/2
  group.add(ring)
  ring.visible=false
  return ring
 })
 const line=new T.BufferGeometry()
 const verts=new T.BufferAttribute(new Float32Array(4*6*3),3).setUsage(T.DynamicDrawUsage)
 line.setAttribute('position',verts)
 // The unlit ribbon is double-sided. Supply the surface basis required
 // by the shared TSL output path even on a direct WebGL pass.
 const normal=new Float32Array(verts.count*3)
 for(let j=1;j<normal.length;j+=3)normal[j]=1
 line.setAttribute('normal',new T.BufferAttribute(normal,3))
 const ray=new T.Mesh(line,new T.MeshBasicMaterial({color:0xffae55,transparent:true,depthWrite:false,
   side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false}))
 ray.material.forceSinglePass=true
 ray.frustumCulled=false
 ray.visible=false
 group.add(ray)
 const eye=new T.Vector3(),end=new T.Vector3(),side=new T.Vector3()
 return (tick:number,warn:Warning|null,body:T.Group,motion:boolean)=>{
  const left=warn?warn.at-tick:Infinity
  const age=-left
  const firing=age>=0&&age<9
  let count=0
  eye.set(0,1.8,1.57).applyQuaternion(body.quaternion).add(body.position)
  for(let i=0;i<marks.length;i++){
   const a=warn?.areas[i],sweep=sweeps[i]
   sweep.visible=!!a&&motion&&left>0
   if(!a)continue
   const x=a.x-group.position.x,z=a.z-group.position.z
   marks[i].material.color.setHex(left<=8?0xff5145:0xffd37d)
   if(sweep.visible){
    sweep.position.set(x,.154,z)
    sweep.scale.setScalar(a.r*Math.max(.04,Math.min(1,left/31)))
   }
   // The thin targeting filament becomes an energy discharge only after
   // receiving the corresponding impact. Keep the line off in calm mode.
   if(!motion||(!firing&&(left<=0||left>8)))continue
   end.set(x,.23,z)
   side.copy(end).sub(eye).cross(T.Object3D.DEFAULT_UP)
   if(side.lengthSq()<.0001)side.set(1,0,0)
   side.setLength(firing?.091*(1-age/9):.012)
   verts.setXYZ(count++,eye.x-side.x,eye.y,eye.z-side.z)
   verts.setXYZ(count++,eye.x+side.x,eye.y,eye.z+side.z)
   verts.setXYZ(count++,end.x+side.x,end.y,end.z+side.z)
   verts.setXYZ(count++,end.x+side.x,end.y,end.z+side.z)
   verts.setXYZ(count++,end.x-side.x,end.y,end.z-side.z)
   verts.setXYZ(count++,eye.x-side.x,eye.y,eye.z-side.z)
  }
  ray.visible=count>0
  if(count){
   line.setDrawRange(0,count)
   verts.needsUpdate=true
   ray.material.opacity=firing?.92*(1-age/9):.43
  }
 }
}
