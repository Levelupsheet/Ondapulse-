import * as T from 'three/webgpu'

// Concentric ridges share vertices at the seam. No height samples affect
// collisions; the innermost ring lies beyond the expedition boundary.
export function caldera(parent:T.Group,world:string,compact:boolean){
 const ice=world==='rime-3',ember=world==='cinder-7'
 const count=compact?152:384,rows=compact?28:62
 const pos:number[]=[],indices:number[]=[],colors:number[]=[]
 const start=ice?41:ember?3:7
 for(let j=0;j<=rows;j++){
  const d=j/rows,r=32+d*52
  for(let i=0;i<count;i++){
   const a=i*2*Math.PI/count,b=a+start
   const spine=.44+.18*Math.sin(b*7)+.11*Math.cos(b*23)+.051*Math.sin(b*54)
   const slope=Math.max(0,1-Math.abs(d-spine)*3.3)
   const fault=.5+.24*Math.cos(b*11+d*4)+.15*Math.cos(b*17-d*3)+.11*Math.sin(b*36+d*9)
   const rough=Math.sin(b*77+d*12)*.69+Math.cos(b*132-d*23)*.42+Math.sin(b*48+d*47)*.68
   const h=-4+slope*(4+fault*(ice?17:15))+rough*.68+Math.sin(d*21+b*7)*1.8
   pos.push(Math.sin(a)*r,h,Math.cos(a)*r)
   if(!j)continue
   const k=j*count+i,n=j*count+(i+1)%count
   indices.push(k-count,k,n,n,n-count,k-count)
  }
 }
 // A second, higher-frequency stratum breaks up the silhouette. Give
 // rock faces UVs for the same weathering texture as the near ridge.
 const uv:number[]=[]
 for(let i=0;i<pos.length;i+=3){
  const [x,y,z]=[pos[i],pos[i+1],pos[i+2]]
  pos[i+1]+=Math.min(1,Math.max(0,y/7))*(.52*Math.sin(x*51+z*.68)+.73*Math.cos(z*3.79-y*4.4))
  uv.push((x+z*.63+y*.25)*.036,(y+z*.22-x*.35)*.049)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(indices);geo.computeVertexNormals()
 const normal=geo.getAttribute('normal')
 const base=new T.Color(ice?0x273450:ember?0x492737:0x34324a)
 const high=new T.Color(ice?0xddfaff:ember?0xc5522e:0xb296aa)
 for(let i=0;i<normal.count;i++){
  const dust=T.MathUtils.smoothstep(pos[i*3+1]+normal.getY(i)*9+Math.sin(i*7),ice?4:7,ice?12:16)
  colors.push(...base.clone().lerp(high,dust).multiplyScalar(.78+.22*Math.sin(i*419)).toArray())
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const ridge=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:false}))
 parent.add(ridge)
 return ridge
}
