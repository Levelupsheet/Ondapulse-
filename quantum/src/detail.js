// All geometry and materials are generated locally. Only decode the current sky.
function skyPlate(id,back){
 if(typeof Image==='undefined')return
 const image=new Image()
 image.onload=()=>{
   if(back.parent!==world)return
   let source=image
   if(quality<2){
    source=document.createElement('canvas')
    source.width=quality===0?1024:1536;source.height=source.width/2
    source.getContext('2d').drawImage(image,0,0,source.width,source.height)
   }
   const t=new T.Texture(source)
   t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;t.needsUpdate=true
   back.material.dispose()
   back.material=new T.MeshBasicMaterial({side:T.BackSide,color:0x989db4,map:t,fog:false,toneMapped:false})
 }
 image.src=(platform?'':'data:image/webp;base64,')+media['arc'+id]
}
function plating(n){
 const tex=texture(1024,1024,d=>{
  const rng=random(2186+n)
  d.fillStyle='#fafafa';d.fillRect(0,0,1024,1024)
  for(let i=0;i<32;i++){
   let x=(i%4)*256,y=floor(i/4)*128
   d.strokeStyle='#888';d.lineWidth=2;d.strokeRect(x,y,256,128)
   d.fillStyle='rgba(0,0,0,'+(rng()*.12)+')';d.fillRect(x+2,y+2,252,124)
   d.fillStyle='#555'
   for(let a of [9,247])for(let b of [8,120])d.fillRect(x+a,y+b,4,4)
   if(i%5===0)for(let a=0;a<9;a++)d.fillRect(x+25+a*8,y+24,4,31)
   if(i%7===3){d.fillStyle='#2a3040';d.font='italic 900 43px sans-serif';d.fillText('Q / 0'+n,x+58,y+84)}
  }
  for(let i=0;i<8200;i++){d.fillStyle='#2222220a';d.fillRect(rng()*1024,rng()*1024,rng()*4,1+rng()*26)}
 })
 tex.anisotropy=4;return tex
}
// Additional swept nacelles, armor, airbrakes, turbine shrouds and telemetry.
function fittings(root,num,loft,paint,steel,body,edge,trim,detail){
 const x=[1.14,1.95,2.48][num-1],k=[2.75,3.21,1.63][num-1]
 root.flaps=[];root.burn=[];root.hot=[]
 const warm=lit(0xff5533),ice=lit(0xcaffff),carbon=solid(0x121b28,.7,.38)
 if(detail){
   const tex=plating(num)
   paint.map=steel.map=tex
   paint.roughnessMap=steel.roughnessMap=tex
   loft([[-.7,0,.21,.77,.09],[.2,0,.12,1.02,.05],[1.22,0,.24,.63,.12],[2.71,0,.08,.41,.05]],steel)
 }
 for(const s of [-1,1]){
   loft([[-1.58,x*.54,.06,.04,.11],[-.56,x*.88,.42,.18,.35],[.91,x,.63,.16,.52],[2.46,x,.54,.15,.44],[2.91,x,.4,.17,.27]],steel,s)
   loft([[-1.32,x*.65,.09,.27,.035],[.5,x,.37,.64,.09],[1.92,x,.24,.72,.07],[2.89,x,.14,.56,.06]],paint,s)
   loft([[.65,k*.8,.1,.19,.055],[1.74,k,.31,.31,.08],[3.17,k+.25,.21,.25,.07],[3.55,k+.35,.05,.18,.045]],carbon,s)
   loft([[.94,k*.88,.025,.27,.03],[1.9,k+.16,.09,.39,.031],[3.39,k+.4,.03,.22,.03]],edge,s)
   const fin=new T.Group();fin.position.set(s*k,.31,2.28);root.add(fin);root.flaps.push(fin)
   box(fin,paint,0,0,.33,.47,.075,.86)
   root.hot.push(box(fin,warm,0,.01,.78,.42,.059,.054))
   if(!detail)continue
   const cx=x*s
   // Broken machined rings leave dark recesses between the vanes.
   for(let j=0;j<12;j++){
     let a=j*TAU/12,m=box(root,j%3?carbon:steel,cx+cos(a)*.405,.08+sin(a)*.405,3.27,.082,.178,.365)
     m.rotation.z=a
   }
   for(let j=0;j<3;j++)hoop(root,.36-j*.067,.027,j===1?body:ice,cx,.08,3.45+.018*j)
   for(let j=0;j<7;j++){
    box(root,carbon,cx+s*.39,.58,.56+j*.179,.235,.085,.096).rotation.z=-s*.53
    box(root,steel,cx+s*.39,.62,.56+j*.179,.21,.04,.034).rotation.z=-s*.53
   }
   loft([[.18,x+.32,.04,.47,.03],[1.82,x+.45,.18,.62,.09],[2.77,x+.51,.056,1.22,.14],[3.08,x+.52,.04,1.13,.06]],carbon,s)
   loft([[1.24,x+.4,.03,.73,.04],[2.76,x+.51,.05,1.32,.045],[3.08,x+.52,.02,1.21,.02]],trim,s)
   for(let j=0;j<3;j++)box(root,edge,cx+s*.115,.948+j*.069,2.45+j*.07,.032,.033,.23).rotation.z=s*.19
   for(let j=0;j<4;j++)box(root,carbon,s*.37,.54-j*.049,1.61+j*.187,.24,.08,.108)
   let inlet=mesh(root,new T.CylinderGeometry(.21,.27,.16,16),carbon,cx,.26,-.61)
   inlet.rotation.x=1.57;hoop(root,.235,.026,trim,cx,.26,-.7)
   for(let j=-2;j<=2;j++)box(root,steel,cx,.26+j*.065,-.73,.315,.024,.022)
 }
}
// Both boost planes and all racer LODs sample a single texture. Three r180
// retains the first texture in the node binding even as new racers enter view.
let plumeMap
function jet(root,x,z,edge,num){
 let exhaust=new T.Group()
 exhaust.position.set(x,.08,z);root.add(exhaust)
 let c=[0x00eaff,0xb884ff,0x43ffce][num-1]
 const flame=plumeMap??=texture(64,256,d=>{
  for(let j=0;j<256;j++){
   let w=29*Math.exp(-j*.004)*(1+.09*cos(j*.17)),grad=d.createLinearGradient(32-w,0,32+w,0)
   for(let [v,color] of [[0,'#00aeff00'],[.16,'#49acff90'],[.37,'#bcf8ff'],[.5,'#fff'],[.63,'#bcf8ff'],[.84,'#49acff90'],[1,'#00aeff00']])grad.addColorStop(v,color)
   d.globalAlpha=(1-j/256)**1.42;d.fillStyle=grad;d.fillRect(0,j,64,1)
  }
 })
 const m=new T.MeshBasicMaterial({color:c,map:flame,transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false})
 for(let side of [0,Math.PI/2]){
   const plane=mesh(exhaust,new T.PlaneGeometry(1.1,1).translate(0,-.5,0),m)
   plane.rotation.order='ZXY';plane.rotation.x=-Math.PI/2;plane.rotation.z=side
 }
 root.jets.push(exhaust)
 let light=glow(root,x,.08,z+.17,1.85,c);root.burn.push(light)
 mesh(root,new T.CircleGeometry(platform?.wormhole?.202:.256,24),lit(0xeaffff),x,.08,z+.048)
}
function roadSurface(id){
 const g=texture(quality?1536:768,quality?1536:768,d=>{
  let r=random(619+id),s=quality?1.5:.75
  d.scale(s,s)
  function rect(x,y,w,h,c){d.fillStyle=c;d.fillRect(x,y,w,h)}
  rect(0,0,1024,1024,'#060e1c')
  for(let i=0;i<10;i++){
   let x=52+92*i
   for(let j=0;j<4;j++){
    let y=j*256
    let grad=d.createLinearGradient(x,0,x+92,0)
    grad.addColorStop(0,'#3b4658');grad.addColorStop(.08,'#485367');grad.addColorStop(1,'#313b51')
    rect(x,y,91,254,grad)
    if(id===0){
     rect(x+3,y+3,85,245,'#0b173659')
     rect(x+7,y+7,78,2,'#c9ecff70')
     rect(x+7,y+10,6,225,'#00061666')
     if(i===2||i===7){
      rect(x+20,y,8,256,'#082443');rect(x+22,y,3,232,i===2?'#4afffb':'#d498ff')
      for(let n=0;n<14;n++)rect(x+36,y+22+n*12,29,4,'#111d2b')
     }
     if(i===4||i===5){rect(x+18,y+207,59,20,'#0c1839');rect(x+21,y+211,53,3,'#5fcffc')}
    }
    rect(x+1,y+1,89,1,'#94a7be')
    rect(x+2,y+3,1,250,'#88a9c062')
    for(let a of [4,83])for(let b of [6,239])rect(x+a,y+b,4,9,'#101b2b')
    if(i===0||i===9){
     for(let b=0;b<23;b++)rect(x+9,y+18+b*10,73,6,'#111d2d')
     rect(x+18,y,4,255,'#91b2ce')
    }
   }
  }
  if(platform?.wormhole){
   // Fine, uneven bands of exposed alloy between the weathered panels.
   for(let i=0;i<14500;i++){
    const x=r()*1024,y=r()*1024
    rect(x,y,.4+r()*1.7,1+r()*16,r()<.55?'#06092248':'#aec8e624')
   }
   // Recessed magrails. Alternate shortened hot sections with cool steel.
   for(const x of [246,778]){
    const tint=x<512?'#60efff':'#ff80c2'
    rect(x-12,0,24,1024,'#091528')
    for(let y=0;y<1024;y+=128){
     rect(x-11,y,22,123,'#536880')
     rect(x-10,y+1,20,120,'#122039')
     rect(x-6,y+4,12,106,tint+'73')
     rect(x-2,y+6,4,99,tint)
     rect(x-1,y+8,2,95,'#cefaff')
    }
   }
   for(const x of [330,694]){
    rect(x,0,3,1024,'#110f2a')
    for(let y=0;y<1024;y+=64)rect(x+1,y,2,39,'#ffbb5a')
   }
  }
  // Bake a brushed finish and coloured rail reflections into the deck.
  if(platform?.wormhole){
   for(const edge of [0,1024]){
    const wash=d.createLinearGradient(edge,0,edge?780:244,0)
    wash.addColorStop(0,edge?'#ff438a91':'#36faff91');wash.addColorStop(1,'transparent')
    rect(0,0,1024,1024,wash)
   }
   for(let x of [247,777]){
    const wear=d.createLinearGradient(x-60,0,x+60,0)
    wear.addColorStop(0,'transparent');wear.addColorStop(.5,'#060c2866');wear.addColorStop(1,'transparent')
    rect(x-60,0,120,1024,wear)
   }
  }
  for(let i=0;i<(platform?.wormhole?10500:id===0?18500:53000);i++){rect(r()*1024,r()*1024,1+r()*3,1+r()*62,r()<.5?'#ffffff09':'#0000000f')}
  for(let x of [31,993]){
   rect(x-14,0,28,1024,'#202b3e')
   for(let y=0;y<1024;y+=64)rect(x-9,y,18,50,y%128?'#cadcec':'#f69728')
  }
  for(let x of [146,878]){
   rect(x-3,0,6,1024,'#e6f6ff')
   for(let y=0;y<1024;y+=64)rect(x-5,y,11,32,'#90b3cb')
  }
  for(let x of [330,694])for(let y=0;y<1024;y+=512)rect(x-3,y,6,192,'#b7ccdf')
  d.fillStyle='#b7c7d8';d.font='italic 900 25px sans-serif';d.fillText('QS  //  0'+(id+1),457,720)
  for(let x of [195,827]){
   d.save();d.translate(x,512)
   for(let i=0;i<3;i++){
    d.beginPath();d.moveTo(-25,55*i);d.lineTo(0,55*i-34);d.lineTo(25,55*i);d.strokeStyle='#ffcb69';d.lineWidth=8;d.stroke()
   }
   d.restore()
  }
 })
 g.wrapT=T.RepeatWrapping;g.anisotropy=quality?8:2;return g
}
function station(f,w,s,id,inst){
 const c=themes[id],metal=0x415475
 for(let sign of [-1,1]){
  const x=(w+3)*sign
  inst(f,x,4,0,5,11,7,0x15263e)
  inst(f,x+sign*2,14,0,3,22,5,metal,sign*.18)
  inst(f,x+sign*2,14,-2.6,.61,21,.18,cyan,sign*.18)
  inst(f,sign*(w-3),24,0,4,18,6,0x273654,sign*.93)
  inst(f,sign*(w-3),23,-3.15,1,16,.2,c,sign*.93)
  inst(f,sign*w*.55,28,0,w*.75,3.2,7,metal)
  inst(f,sign*w*.55,27,-3.66,w*.73,.65,.3,white)
  for(let j=0;j<6;j++)inst(f,sign*(w-2-j*1.1),30,0,.47,2.25,6,0x0e1c30,.31)
 }
 inst(f,0,28,0,w*.47,5,5,0x0d142e)
 for(let i=-2;i<=2;i++)inst(f,2*i,28,-2.6,1.38,2.8,.4,i===0?white:cyan,-.37)
}
// Wormhole track kit, second version (directive V2.0 G-6). Slim emitter posts on the wall in
// place of the slab posts and block piers, and a slender arch in place of the block gantry.
// All of it is boxes in the shared instanced batch: no new draw call.
function emitter(f,w,k,s,inst){
 const tone=k>0?0xff3093:cyan,x=(w+1.2)*k
 inst(f,x,2.9,0,1.5,.9,2.2,0x1b2740)
 inst(f,x+k*.25,4.6,0,.42,3.2,.7,0x93a8cc,-k*.16)
 inst(f,x+k*.5,6.2,0,.9,.3,1.6,tone)
 inst(f,x,3.5,0,.2,.2,2.6,tone)
 if(s%126===0){
  inst(f,x+k*1.6,6.2,0,.6,9,1.4,0x31405f,-k*.22)
  inst(f,x+k*2.6,10.8,0,2.6,.25,.5,tone)
 }
}
// More at the track side for a desktop on High or Ultra (directive J-3): a service gantry leaning
// over each barrier with a lamp head and a signal plate, and a conduit with a light line along
// the foot of the wall. Instanced boxes in the track's one batch; built with the track.
function trackside(f,w,k,s,id,inst){
 const tone=k>0?0xff3093:cyan,metal=0x2a3757,x=(w+10)*k
 inst(f,x,7,0,.7,14,.9,metal,-k*.1)
 inst(f,x-k*2.7,13.7,0,5.8,.3,.5,metal,k*.06)
 inst(f,x-k*5.2,13.3,0,1.5,.22,.8,tone)
 inst(f,x+k*.3,9,0,.2,2.2,1.6,s%168?themes[id]:white)
 inst(f,(w+3.4)*k,1.3,0,.5,.5,40,0x22304e)
 inst(f,(w+3.4)*k,1.66,0,.12,.12,40,tone)
}
function arch(f,w,s,id,inst){
 const c=themes[id],metal=0x3a4a6c,top=27
 for(const sign of [-1,1]){
  inst(f,sign*(w+6.5),top/2,0,1,top+2,1.4,metal,sign*.12)
  inst(f,sign*(w+7.1),top/2,-.9,.25,top,.2,c,sign*.12)
  inst(f,sign*(w*.58+2.4),top+2.4,0,w*.95,.7,1.2,metal,-sign*.2)
  for(let j=0;j<5;j++)inst(f,sign*(3+j*(w-4)/5),top+3.4-j*.9,-1,1.6,.28,.3,j%2?white:c)
 }
 inst(f,0,top+4.7,0,w*.5,.8,1.2,metal)
 inst(f,0,top+3.9,-.8,w*.45,.22,.25,white)
}
function architecture(id,w,c,inst,clear,rng){
 // Several skyline districts with real facades and stepped silhouettes.
 let skin=texture(256,512,d=>{
  d.fillStyle='#16213b';d.fillRect(0,0,256,512)
  for(let y=0;y<512;y+=8)for(let x=0;x<256;x+=8){
   d.fillStyle=rng()>.67?(rng()>.81?'#ffbd7c':'#a3dcff'):'#243551';d.fillRect(x,y,5,3)
  }
  for(let i=0;i<4;i++){d.fillStyle='#081124';d.fillRect(i*64,0,7,512);d.fillRect(0,i*128,256,13)}
 })
 const towers=[]
 for(let j=0;j<[80,160,250,390][quality];j++){
   let progress=(j%4+.14*rng())/4, f=frame(c.length*progress)
   let x=(rng()>.5?1:-1)*(135+rng()*770),h=50+rng()*(id===1?560:285),size=22+rng()*44
   let y=-170+h*.32
   if(!clear(f.point(x,y+12),Math.hypot(size,h/2)+55))continue
   towers.push(new T.Matrix4().compose(f.point(x,y),f.q,V(size,h,size*.82)))
   inst(f,x,y+h*.5+6,0,size*.7,12,size*.62,0x283955)
   inst(f,x,y+h*.5+13,0,size*.69,1.6,size*.62,themes[id])
   if(j%2===0)inst(f,x,y+h*.5+23,0,1.4,24,1.4,white)
 }
 const city=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({map:skin}),towers.length)
 towers.forEach((m,i)=>city.setMatrixAt(i,m));world.add(city)
}
function thrustFX(b,speed,boost,brake,t){
 for(let j of b.jets)j.scale.z=(boost?14:1.84+speed*.021)*(1+.075*sin(t*33))
 for(let m of b.burn)m.scale.setScalar((boost?3.6:1.5+speed*.0026)*(1+.08*sin(t*27)))
 for(let m of b.flaps)m.rotation.x=-brake*.83
 for(let m of b.hot)m.visible=brake>.1
}
function contrails(){
 const n=26,geo=new T.BufferGeometry(),v=new Float32Array(n*2*3),colors=[]
 for(let j=0;j<n;j++){
   const k=(1-j/n)**2
   colors.push(.07*k,.72*k,k,.03*k,.18*k,.95*k)
 }
 const attr=new T.BufferAttribute(v,3)
 geo.setAttribute('position',attr)
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setAttribute('normal',new T.Float32BufferAttribute(Array.from(v,(_,i)=>i%3===1?1:0),3))
 let m=mesh(world,geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.75,depthWrite:false,blending:T.AdditiveBlending}))
 const ix=[];for(let j=2;j<n*2;j+=2)ix.push(j-2,j-1,j,j-1,j+1,j)
 geo.setIndex(ix);m.frustumCulled=false
 return (p,s)=>{
  m.visible=!cfg.calm&&p.v>120&&cam!==3
  if(!m.visible)return
  let gap=[1.14,1.95,2.48][p.ship[0]-1]*s
  for(let i=0;i<n;i++){
   let u=i/(n-1),dist=3.4+u*(p.fire?37:12)*p.v/360
   let f=frame(p.s-dist),x=p.x+gap-p.dx*dist/max(100,p.v),h=1.62+lift(p)-p.dx*gap*.009
   f.point(x,h-.16).toArray(v,i*6);f.point(x,h+.16).toArray(v,i*6+3)
  }
  m.material.opacity=p.fire?.93:.48;attr.needsUpdate=true
 }
}
function feedbackFX(){
 const rng=random(927),n=[16,36,60,84][quality],v=new Float32Array(n*6),data=[]
 for(let i=0;i<n;i++)data.push([rng()*2-1,rng(),rng()])
 const geo=new T.BufferGeometry(),attr=new T.BufferAttribute(v,3)
 geo.setAttribute('position',attr)
 let m=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xffac49,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
 m.frustumCulled=false;world.add(m)
 let before=0,birth=-1
 return p=>{
  if(p.hits!==before){birth=game.t;before=p.hits}
  const age=game.t-birth
  m.visible=age<.58&&!cfg.calm
  if(!m.visible)return
  const f=frame(p.s);m.position.copy(f.point(p.x+Math.sign(p.x)*2,1.2));m.quaternion.copy(f.q)
  for(let i=0;i<n;i++){
   const [a,b,c]=data[i]
   for(let j=0;j<2;j++){
    const k=i*6+j*3,t=age+j*.028
    v[k]=a*11*t;v[k+1]=t*(b*15-14*t);v[k+2]=c*t*47
   }
  }
  attr.needsUpdate=true;m.material.opacity=1-age/.58
 }
}
// Freeze attachments by material while retaining animated subassemblies.
function batchHull(root){
 let batches=new Map()
 for(const m of root.children){
  if(!m.isMesh||m.isInstancedMesh||m.material.transparent||m.material.vertexColors)continue
  if(!batches.has(m.material))batches.set(m.material,[])
  batches.get(m.material).push(m)
 }
 for(const [material,list] of batches){
  if(list.length<2)continue
  const pos=[],normal=[],uv=[],ix=[]
  for(const m of list){
   m.updateMatrix()
   const g=m.geometry.applyMatrix4(m.matrix),base=pos.length/3
   pos.push(...g.attributes.position.array);normal.push(...g.attributes.normal.array);uv.push(...g.attributes.uv.array)
   if(g.index)for(const j of g.index.array)ix.push(base+j)
   else for(let j=0;j<g.attributes.position.count;j++)ix.push(base+j)
   root.remove(m);g.dispose()
  }
  const geo=new T.BufferGeometry()
  for(const [name,data,n] of [['position',pos,3],['normal',normal,3],['uv',uv,2]])geo.setAttribute(name,new T.Float32BufferAttribute(data,n))
  geo.setIndex(ix);mesh(root,geo,material)
 }
}
function bay(){
 const hull=solid(0x263555,.72),strut=solid(0x0b1429,.65),strip=lit(0x9cefff)
 const deck=texture(1024,1024,d=>{
  d.fillStyle='#1b2b44';d.fillRect(0,0,1024,1024)
  d.translate(512,512)
  for(let j=0;j<48;j++){
   d.rotate(TAU/48)
   d.fillStyle='#0b1221';d.fillRect(0,-500,4,365)
   for(let k=0;k<6;k++){d.fillStyle=k===5&&j%3===0?'#fed965':'#567393';d.fillRect(8,-465+k*13,26,5)}
   d.fillStyle='#313f54';d.fillRect(6,-375,29,76)
   d.fillStyle='#b3eaff';d.fillRect(7,-372,2,67)
  }
  d.fillStyle='#060d1c';d.beginPath();d.arc(0,0,217,0,TAU);d.fill()
 })
 let m=solid(0xffffff,.39,.55);m.map=deck
 mesh(world,new T.CircleGeometry(6.17,100),m,0,-1.335,0).rotation.x=-Math.PI/2
 for(let j=0;j<28;j++){
  const a=TAU*j/28
  let m=box(world,j%4?strut:hull,6.38*sin(a),-1.62,6.38*cos(a),1.32,.55,.64);m.rotation.y=a
  box(world,j%4?strip:lit(0xff8a28),6.67*sin(a),-1.55,6.67*cos(a),1.01,.067,.07).rotation.y=a
 }
 for(let s of [-1,1]){
  for(let k=0;k<5;k++){
   const z=-5-k*4
   box(world,hull,9*s,.16,z,1.45,12,2.3).rotation.z=s*.22
   box(world,strip,8.25*s,.16,z, .1,10,1).rotation.z=s*.22
   box(world,hull,6.2*s,6.3,z,7,1.5,2.9).rotation.z=-s*.52
   box(world,strip,6.2*s,5.48,z,6,.12,1.4).rotation.z=-s*.52
   for(let l=0;l<4;l++)box(world,strut,s*(9.5-l*.18),-2.3+l*.72,z+1.28,2.3,.46,.36)
  }
 }
 box(world,strut,0,-3.6,-4,40,.25,40)
 batchHull(world)
 const rotor=new T.Group();world.add(rotor)
 for(let j=0;j<16;j++){
  let a=TAU*j/16
  let m=mesh(rotor,new T.TorusGeometry(5.39,.047,6,14,.25),j%4?strip:lit(0xff9b58))
  m.rotation.z=a
 }
 rotor.rotation.x=1.57;rotor.position.y=-1.22
 batchHull(rotor)
 return rotor
}
function cityMotion(id,c,w){
 const movers=[]
 if(![0,1,4,6,7].includes(id))return ()=>{}
 let n=quality*3+3
 for(let i=0;i<n;i++){
  let g=new T.Group();world.add(g)
  const light=lit(i%2?cyan:0xff9823)
  const body=solid(0x8d9bad)
  mesh(g,new T.OctahedronGeometry(1),body).scale.set(5,2,15)
  for(let s of [-1,1]){
   box(g,body,s*3.5,.5,1,1.45,2.3,12)
   box(g,light,s*3.5,.5,9,1,1,5)
  }
  batchHull(g);movers.push(g)
 }
 return t=>movers.forEach((m,i)=>{
  const f=frame((t*(98+7*i)+i*c.length/n)%c.length)
  m.position.copy(f.point((w+57+i*3)*(i%2?1:-1),54+i*3));m.quaternion.copy(f.q)
  m.visible=m.position.distanceToSquared(camera.position)<1400**2
 })
}
function circuitCard(id){
 const c=course(id),points=c.points.filter((_,i)=>i%8===0)
 const path=points.map((a,i)=>(i?'L':'M')+(60+a.x*.019).toFixed(2)+' '+(48+a.z*.019).toFixed(2)).join('')+'Z'
 return '<div class="route"><svg viewBox="0 0 480 106" aria-label="Course plan"><path d="'+path+'" fill="none" stroke="#6dfbff" stroke-width="2.6" stroke-linejoin="round"/><circle fill="white" cx="'+(60+points[0].x*.019)+'" cy="'+(48+points[0].z*.019)+'" r="3"/><text x="130" y="43" fill="#a3dcff" font-size="11" letter-spacing="3">OUTPOST　/　0'+(id+1)+'</text><text x="130" y="74" fill="white" font-size="25" font-weight="900" font-style="italic">'+tracks[id]+'</text></svg></div>'
}
function tunnelWall(id){
 const t=texture(512,512,d=>{
  const paint=(x,y,w,h,c)=>{d.fillStyle=c;d.fillRect(x,y,w,h)}
  const color=id===6?'#b390ff':id===1?'#83c4ff':'#ff9348'
  paint(0,0,512,512,'#0c1126')
  for(let j=0;j<4;j++){
   let y=j*128
   const grad=d.createLinearGradient(0,0,512,0)
   for(let [u,c] of [[0,'#101932'],[.3,'#475671'],[.61,'#202e4b'],[.92,'#394968'],[1,'#111b38']])grad.addColorStop(u,c)
   paint(6,y+2,500,124,grad);paint(9,y+3,488,2,'#647790')
   paint(52,y+15,240,96,'#152139');paint(58,y+18,227,90,'#293853')
   for(let k=0;k<12;k++)paint(322+k*10,y+32,6,64,'#0c152b')
   for(let x of [78,218])paint(x,y+30,40,10,'#6c7a9b')
   paint(462,y,16,124,color);paint(466,y,4,124,'#fff')
   if(j%2===0){paint(68,y+75,200,12,color);paint(66,y+79,203,4,'#fff')}
  }
 })
 t.wrapT=T.RepeatWrapping
 return new T.MeshBasicMaterial({map:t,side:T.DoubleSide})
}
function skid(){
 const m=new T.MeshBasicMaterial({map:flare,color:0x00020a,transparent:true,opacity:.85,depthWrite:false})
 const a=mesh(world,new T.PlaneGeometry(11,15),m);return a
}

// Stratified sandstone and glacial prisms share a bounded unit footprint.
function formation(ice){
 const rng=random(ice?809:727),sides=ice?6:quality<2?8:13
 const profile=ice?[[0,1],[.12,.74],[.76,.59],[.87,.48],[1,.02]]:
 [[0,1],[.35,.78],[.4,.68],[.61,.65],[.66,.51],[.7,.54],[.9,.48],[.93,.41],[1,.33]]
 const rings=[],pos=[],rgb=[]
 for(let j=0;j<profile.length;j++){
  const [h,r]=profile[j],ring=[]
  for(let i=0;i<sides;i++){
   const a=i*TAU/sides,rad=r*(.78+.19*cos(5*a)+.03*rng())
   ring.push([cos(a)*rad+h*(ice?.21:.12),h-.5-h*(.035+.033*sin(3*a)),sin(a)*rad])
  }
  rings.push(ring)
 }
 function face(a,b,c,tint){
  pos.push(...a,...b,...c)
  const color=new T.Color(tint).multiplyScalar(.73+.27*rng())
  for(let i=0;i<3;i++)rgb.push(color.r,color.g,color.b)
 }
 const bands=ice?[0x274577,0x4294bf,0x88dbef,0xd8ffff]:[0x552e37,0x99513a,0x854338,0xffad66,0x553546,0xa85438,0xd77c46,0xfdbe7d]
 for(let j=1;j<rings.length;j++)for(let i=0;i<sides;i++){
  const a=rings[j-1],b=rings[j],k=(i+1)%sides
  face(a[i],b[i],a[k],bands[j-1]);face(a[k],b[i],b[k],bands[j-1])
  if(j===rings.length-1)face(b[k],b[i],[ice?.21:.12,.49,0],ice?0xedffff:0xd88055)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 geo.computeVertexNormals()
 return geo
}

// The two close passes share a crust. Deform by direction so the duplicate
// corners of neighbouring facets stay sealed at the UV seam.
function meteorCrust(){
 const geo=new T.IcosahedronGeometry(1,quality===0?4:8),pos=geo.attributes.position
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
  const fold=sin(6*x+3*y+2*z)*cos(4*z-5*y)+.53*sin(12*x-8*y+14*z)
  const r=6.2*(.956+.103*fold+.042*cos(21*y+30*x+5*z))
  pos.setXYZ(i,r*(x+y*.08),r*y*1.21,r*z)
 }
 geo.computeVertexNormals()
 const r=random(8712)
 const rock=texture(512,256,d=>{
  d.fillStyle='#454452';d.fillRect(0,0,512,256)
  for(let i=0;i<3800;i++){
   const a=1+12*r()**4
   d.fillStyle=['#0a0c19aa','#b1a8a02e','#080a1359','#67708069'][i%4]
   d.fillRect(r()*512,r()*256,a,a*.68)
  }
  for(let i=0;i<44;i++){
   let x=r()*512,y=r()*256,angle=r()*TAU
   d.beginPath();d.moveTo(x,y)
   for(let j=0;j<14;j++){
    angle+=(r()-.5)*1.65
    x+=cos(angle)*7;y+=sin(angle)*7
    d.lineTo(x,y)
   }
   for(const [w,c] of [[13,'#240f16aa'],[8,'#d0320c55'],[3,'#fa500c'],[1.2,'#ffca62']]){
    d.lineWidth=w*(i%3?.44:1);d.strokeStyle=c;d.stroke()
   }
  }
 })
 rock.wrapS=T.RepeatWrapping
 const mat=new T.MeshStandardMaterial({map:rock,roughness:.86,emissiveMap:rock,emissive:0xff630f,emissiveIntensity:1.24})
 if(quality>=2){mat.bumpMap=rock;mat.bumpScale=.13}
 return {geo,mat}
}
