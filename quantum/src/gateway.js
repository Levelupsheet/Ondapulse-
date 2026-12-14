// Quantum Gateway • approach through the orbital shipyard, magnetic transfer
// chambers, then the exposed terminator straight. All distances are track metres.
function gateway(c,w,inst){
 const steel=0x32496a,black=0x09142c,lamp=0xbcefff,hot=0xff9a40
 const repeat=(from,to,step,fn)=>{for(let s=from;s<to;s+=step)fn(frame(s),s)}
 // Edge rails have separate crash faces, sloped shoulders and recessed luminaires.
 repeat(0,c.length,32,(f,s)=>{
  for(const side of [-1,1]){
   inst(f,side*(w+3),1.4,0,5,3.4,30,steel,side*.19)
   inst(f,side*(w+2),3.34,0,3,.36,29,black)
   inst(f,side*(w+1.8),3.58,0,1.45,.11,19,s%128?lamp:hot)
   if(s%96===0){
    inst(f,side*(w+9),6.6,0,2,16,3,black,-side*.53)
    inst(f,side*(w+9),6.6,-1.6,.4,15,.22,side<0?cyan:0x985aff,-side*.53)
   }
  }
 })
 // Slotted canopy: daylight between structural ribs creates a speed cue.
 for(const [a,b] of [[36,402],[c.length*.31,c.length*.42],[c.length*.78,c.length*.82]]){
  repeat(a,b,27,(f,s)=>{
   for(const k of [-1,1]){
    inst(f,k*(w+6),11,0,5,22,8,0x1c2c48,k*.14)
    inst(f,k*(w-1),23,0,4,21,8,steel,k*.85)
    inst(f,k*(w-1),22,-4.1,.6,17,.3,k===1?0xb883ff:cyan,k*.85)
    inst(f,k*(w*.43),29,0,31,2.3,7,black)
    inst(f,k*(w-3),21.2,-4.27,.61,17,.48,black,k*.85)
    inst(f,k*(w+3),10.7,-4.15,1.1,14,.3,black,k*.14)
    inst(f,k*(w*.43),30.35,0,31,.33,6.4,steel)
    inst(f,k*(w+6),17,0,6.7,2.4,9,black)
    inst(f,k*(w+6),17,-4.6,4.3,.28,.26,k===1?0xdf85ff:cyan)
    inst(f,k*15,27.75,0,14,.28,1.4,lamp)
    inst(f,k*15,28,-3.7,9,.56,.22,0x55bbfa)
    for(let j=0;j<3;j++)inst(f,k*(w+4),5+j*3,-4.2,1.6,1,1,j===0?hot:lamp,k*.12)
   }
   const glass=new T.MeshBasicMaterial({color:0x0e2350,transparent:true,opacity:.33,depthWrite:false,side:T.DoubleSide})
   if(quality>=2){
    const canopy=mesh(world,new T.PlaneGeometry(w*1.48,28),glass)
    canopy.position.copy(f.point(0,30));canopy.quaternion.copy(f.q);canopy.rotateX(-Math.PI/2)
   }
  })
 }
 // Photovoltaic fins on an offset service spine above the horizon.
 for(const [progress,side] of [[.065,-1],[.46,1],[.92,-1]]){
  const f=frame(c.length*progress)
  for(let j=-5;j<=5;j++){
   const z=j*32
   inst(f,side*147,49,z,12,18,32,steel)
   inst(f,side*141,53,z,.65,2,25,cyan)
   for(let y of [0,1]){
    inst(f,side*(154+y*13),93+y*24,z,2,78,28,0x222951,-side*.44)
    inst(f,side*(153+y*13),93+y*24,z-13,2.2,79,1,lamp,-side*.44)
   }
  }
 }
}
function racingBody(root,num,tint,detail){
 const x=[1.14,1.95,2.48][num-1]
 root.flaps=[];root.hot=[]
 for(const side of [-1,1]){
  jet(root,side*x,3.46,null,num)
  const fin=new T.Group();root.add(fin);fin.position.set(side*(x+.5),.5,2.35)
  box(fin,solid(0x193254),0,0,.36,.55,.07,.72)
  root.hot.push(box(fin,lit(0xff421e),0,.02,.7,.52,.09,.04));root.flaps.push(fin)
 }
 // A full silhouette remains visible if a GLB fails or finishes after a scene change.
 const fallback=ship([num,tint],false,true)
 world.remove(fallback);root.add(fallback)
 platform.hull(num,colors[tint],!detail||quality===0).then(model=>{
  if(root.parent!==world){platform.disposeTree(model);return}
  root.remove(fallback)
  fallback.traverse(o=>{if(!o.isSprite)o.geometry?.dispose();if(o.material?.map!==flare)o.material?.map?.dispose();o.material?.dispose()})
  root.add(model)
 }).catch(()=>{})
 return root
}

// Ambient edge shading and inset access panels for the non-luminous architecture.
function servicePanel(){
 const t=texture(256,256,d=>{
  const base=d.createLinearGradient(0,0,245,215)
  base.addColorStop(0,'#b9c4e1');base.addColorStop(.35,'#fcffff');base.addColorStop(1,'#a4b3c5')
  d.fillStyle=base;d.fillRect(0,0,256,256)
  for(const edge of [3,14,241,252]){
   d.fillStyle='#3d495a';d.fillRect(edge,0,3,256);d.fillRect(0,edge,256,3)
   d.fillStyle='#e2f0fb';d.fillRect(edge+3,0,1,256);d.fillRect(0,edge+3,256,1)
  }
  d.fillStyle='#728197';d.fillRect(29,33,193,30)
  d.fillStyle='#27334e'
  for(let j=0;j<14;j++)d.fillRect(35+j*13,36,6,23)
  d.fillStyle='#728197';d.fillRect(199,74,13,116);d.fillRect(30,174,71,5)
  for(let i=0;i<4;i++)d.fillRect(32+i*24,199,14,18)
 })
 return t
}
