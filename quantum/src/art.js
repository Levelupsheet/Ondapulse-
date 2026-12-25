const T=THREE,V=(...a)=>new T.Vector3(...a),cyan=0x43faff,white=0xe5faff,dark=0x101729
const renderer=platform?.renderer??new T.WebGLRenderer({antialias:quality>=2,powerPreference:'high-performance'})
$('view').append(renderer.domElement)
const camera=new T.PerspectiveCamera(62,1,.18,11000),scene=new T.Scene()
let barrier=null,deck=()=>0,overGap=()=>false,pits=[],ordnanceArt=()=>{},pods=[],spans,wellLens,shadows=[],rotor,traffic,envMap,paths=[],sparks,world,craft=[],stars,orb,ring,sky,beams=[],show,ghost,trail,frame,pad,spin=0
function mesh(parent,geo,material,x=0,y=0,z=0){
 let m=new T.Mesh(geo,material);m.position.set(x,y,z);parent.add(m);return m
}
const solid=(color,metalness=.48,roughness=.33)=>quality<2?new T.MeshPhongMaterial({color,shininess:44,side:T.DoubleSide}):new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide})
const lit=color=>new T.MeshBasicMaterial({color,side:T.DoubleSide})
function box(group,m,x,y,z,w,h,d){return mesh(group,new T.BoxGeometry(w,h,d),m,x,y,z)}
function hoop(g,r,t,m,x,y,z){return mesh(g,new T.TorusGeometry(r,t,6,80),m,x,y,z)}
function glow(parent,x,y,z,size,color){
 let s=new T.Sprite(new T.SpriteMaterial({map:flare,color,blending:T.AdditiveBlending,transparent:true,depthWrite:false}))
 s.scale.setScalar(size);s.position.set(x,y,z);parent.add(s);return s
}
// A canvas that is painted once and becomes a texture. In the game's race it is painted in memory
// (orbit slices.ts, CPU_CANVAS): the browser paints an ordinary canvas in its GPU process, later and
// all at once, and the tunnel that covers this page's load is drawn by that same process.
function texture(w,h,draw){
 let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d',platform?.wormhole?platform.slices?.CPU_CANVAS:undefined));let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
}
const flare=texture(128,128,c=>{let g=c.createRadialGradient(64,64,0,64,64,64);['#fff','#ffffff70','#ffffff20','#ffffff09','#ffffff00'].forEach((s,i)=>g.addColorStop(i/4,s));c.fillStyle=g;c.fillRect(0,0,128,128)})
// Symmetric polygonal cross sections, ordered from the nose to the nozzle.
function ship([num,color],detail=true,legacy=false){
 let root=new T.Group(),paint=solid(colors[color],.39,.22),steel=solid(0xbed1e3),gold=solid(0xf4ab48),body=solid(dark),edge=lit(cyan),glass=solid(0x14446c,.77,.1)
 world.add(root);root.detailLevel=quality;root.jets=[];root.burn=[]
 if(platform?.playerHull&&detail&&!legacy){
  const {group,mounts}=platform.playerHull
  root.flaps=[];root.hot=[];group.scale.set(.83,.66,.83);root.add(group)
  const span=mounts.span*.83,aft=mounts.aft*.83
  loft([[-2.34,0,.09,.19,.12],[-.89,0,.64,.42,.55],[.55,0,.62,.51,.62],[aft-.08,0,.2,.14,.22]],body)
  loft([[-1.84,0,.12,.44,.17],[-.72,0,.56,.71,.48],[.47,0,.5,.76,.4],[1.15,0,.33,.59,.24]],glass)
  for(let j=0;j<4;j++)box(root,j===3?edge:steel,0,.93-j*.078,1.02+j*.15,.55-j*.061,.032,.082)
  for(const side of [-1,1]){
   loft([[-1.78,.42,.044,.33,.09],[-.33,.65,.21,.61,.34],[.93,.69,.195,.6,.29],[aft,.52,.075,.26,.12]],paint,side)
   loft([[-1.65,span*.8,.084,.16,.11],[0,span,.46,.26,.46],[aft-.73,span,.52,.21,.46],[aft-.21,span,.41,.14,.3]],paint,side)
   loft([[-.85,span,.018,.52,.03],[0,span,.091,.72,.032],[aft-.74,span,.11,.665,.025]],gold,side)
  }
  // A ventral tail and layered cooling fins read from the rear at speed.
  loft([[.3,0,.34,.52,.12],[1.15,0,.36,.5,.35],[aft+.16,0,.14,.07,.13]],steel)
  for(const sign of [-1,1]){
   for(let j=0;j<5;j++)box(root,j===4?edge:body,.29*sign,.764-.061*j,1.03+.193*j,.22,.052,.11)
  }
  batchHull(root)
  platform.engines(root,span,aft,colors[color],[0x45eaff,0xc268ff,0x5affd8][num-1])
  for(const sign of [-1,1])jet(root,sign*span,aft+.117,null,num)
  return root
 }
 if(platform&&!legacy)return racingBody(root,num,color,detail)
 function loft(rows,m,side=1){
  let pos=[],idx=[],uv=[]
  for(let [z,x,w,y,h] of rows){
   for(let [a,b] of [[-1,0],[-.56,.82],[0,1],[.56,.82],[1,0],[.6,-.7],[-.6,-.7]])pos.push((x+a*w)*side,y+b*h,z)
  }
  for(let i=0;i<pos.length;i+=3)uv.push(.5+pos[i]/8,.5-pos[i+2]/10)
  for(let i=7;i<pos.length/3;i++){
   let j=i%7===6?i-6:i+1;idx.push(i-7,i,j,j,j-7,i-7)
  }
  for(let i=1,n=pos.length/3-7;i<6;i++)idx.push(0,i,i+1,n,n+i+1,n+i)
  let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();mesh(root,geo,m)
 }
 const fork=num===3,blade=num===2,nose=fork?-1.65:blade?-3.2:-4.5
 loft([[nose,0,.09,0,.1],[-1,0,.68,0,.5],[.85,0,.79,.04,.61],[fork?1.9:3.6,0,.19,0,.26]],blade?steel:paint)
 loft([[nose+.24,0,.04,.21,.04],[-.5,0,.49,.42,.53],[.38,0,.45,.57,.45],[1.42,0,.22,.49,.12]],glass)
 for(let s of [-1,1]){
  let engine=fork?2.48:blade?1.95:1.14
  if(fork){
   box(root,body,s*1.25,0,.55,2,.26,.62)
   loft([[-4.3,.58,.13,0,.11],[-2.1,1.03,.46,.04,.23],[.95,1.69,.51,.08,.46],[3.4,1.67,.16,.15,.25]],paint,s)
   loft([[-4.25,.62,.08,.13,.05],[.9,1.7,.25,.52,.06],[3.3,1.67,.06,.42,.04]],steel,s)
  }else if(blade){
   loft([[-4.5,.72,.025,.12,.04],[-1.2,1.83,.65,.1,.24],[1.3,2.17,.93,.08,.34],[3.85,2.74,.08,-.12,.15]],steel,s)
   loft([[-1.8,1.49,.09,.28,.1],[.5,1.39,1,.18,.31],[3.2,1.33,.52,.15,.37]],body,s)
   loft([[.52,2.92,.05,0,.1],[2.34,3.32,.34,.1,.19],[4.05,3.82,.02,.2,.02]],steel,s)
   loft([[-2,1.36,.04,.25,.06],[1,1.61,.46,.44,.09],[3.25,1.92,.1,.48,.06]],paint,s)
  }else{
   loft([[-2.16,.6,.12,.08,.1],[.6,1.18,1.1,0,.38],[2.64,1.7,1.62,0,.25],[3.13,1.34,.63,0,.14]],paint,s)
   loft([[.15,2.4,.03,.1,.08],[2.42,2.68,.85,.04,.27],[2.98,2.33,.25,.04,.12]],paint,s)
   for(let x of [.47,.62])loft([[-2.18,x,.04,.18,.06],[.69,1.2+x,.12,.29,.09],[2.64,2.37+x,.09,.19,.05]],gold,s)
  }
  let x=s*engine
  loft([[-.52,engine,.16,.1,.17],[1.36,engine,.62,.1,.6],[2.9,engine,.51,.1,.45]],fork?paint:body,s)
  loft([[.42,engine,.05,.53,.04],[2.76,engine+.27,.1,.91,.56],[3.28,engine+.33,.04,.85,.19]],paint,s)
  for(let j=0;j<(detail?5:2);j++){
   let m=mesh(root,new T.CylinderGeometry(.48-j*.023,.51-j*.02,.16,16),j===3?edge:j%2?body:steel,x,.08,2.72+j*.14);m.rotation.x=Math.PI/2
  }
  if(!legacy)jet(root,x,detail?3.49:3,edge,num)
  if(detail)for(let i=0;i<6;i++)box(root,i===0?edge:steel,x,.69,1.14+i*.16,.53,.026,.065)
  loft([[nose+.45,.09,.02,.21,.025],[-.6,.54,.054,.48,.065],[1.36,.52,.044,.54,.05]],num===1?gold:edge,s)
 }
 fittings(root,num,loft,paint,steel,body,edge,gold,detail)
 batchHull(root);return root
}
const themes=[0x258aff,0xaa36ff,0xff762f,0xff9355,0xff285e,0x54dfff,0x853eff,0xffb445]
function cosmos(id){
 let rng=random(68),tone=themes[id],land=!platform?.wormhole&&(id===3||id===5)
 scene.fog=new T.FogExp2(land?id===3?0xe6a880:0x93bfea:0x101738,land?.00118:.00046)
 let sun=new T.DirectionalLight(0xffeedc,3.1);sun.position.set(70,110,-38);world.add(sun,new T.HemisphereLight(0xdaeeff,0x7782c9,1.65))
 let rim=new T.DirectionalLight(0x6adfff,3);rim.position.set(-4,1,2);world.add(rim)
 let env=envMap??=platform?.radiance(0xffdeb0)??texture(512,256,c=>{let g=c.createLinearGradient(0,0,0,256);['#354579','#d8edff','#577394','#051330','#a0dfff','#0f1f37','#151831'].forEach((a,i)=>g.addColorStop(i/6,a));c.fillStyle=g;c.fillRect(0,0,512,256)})
 env.mapping=T.EquirectangularReflectionMapping;scene.environment=quality>=2&&platform?.lens?.capable!==false?env:null
 if(platform)scene.environmentIntensity=.64
 sky=mesh(world,new T.SphereGeometry(7800,36,22),platform?new T.MeshBasicMaterial({side:T.BackSide,color:0x061333}):new T.ShaderMaterial({side:T.BackSide,uniforms:{tint:{value:new T.Color(tone)},land:{value:+land},time:{value:0}},vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
 varying vec3 d;uniform vec3 tint;uniform float land,time;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
 float noise(vec2 p){vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){vec3 v=normalize(d);vec2 p=vec2(v.x+v.z*.63,v.y)*4.;float f=0.,a=.57;
 for(int i=0;i<5;i++){f+=noise(p)*a;p=p*2.21+f;a*=.51;}
 float h=abs(v.y+.35*v.x-.13+.25*(f-.5));
 vec3 col=vec3(.013,.022,.065)+(.14+tint)*pow(f,3.)*exp(-h*4.)*2.+vec3(.04,.09,.21)*exp(-abs(v.y)*6.);
 if(land>.5)col=mix(vec3(.12,.32,.59),.65+.32*tint,clamp(1.-v.y+f*.36,0.,1.));
 gl_FragColor=vec4(col,1.);}`}))
 if(platform?.wormhole){
  sky.material.map=platform.skyline(id,quality);sky.rotation.y=id*.93
  sky.material.color.setHex(0xffffff);sky.material.fog=false;sky.material.toneMapped=false
 }else skyPlate(id,sky)
 let xyz=[]
 for(let i=0;i<[900,3200,7400,13500][quality];i++){let v=V(rng()-.5,rng()-.5,rng()-.5).normalize().multiplyScalar(6100);xyz.push(...v.toArray())}
 stars=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(xyz,3)),new T.PointsMaterial({size:1.4,sizeAttenuation:false,fog:false,color:0xddefff}));world.add(stars)
 const hole=id===2||id===7
 let radius=hole?id===7?1030:790:1580
 orb=mesh(world,new T.SphereGeometry(radius,quality<2?40:72,quality<2?28:48),platform?platform.atmosphere(tone,hole):new T.ShaderMaterial({uniforms:{hole:{value:+hole},tint:{value:new T.Color(tone)}},vertexShader:`varying vec3 n;varying vec3 p;void main(){n=normalMatrix*normal;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
 varying vec3 n,p;uniform float hole;uniform vec3 tint;
 void main(){vec3 v=normalize(n);float rim=pow(1.-max(0.,v.z),3.);
 vec3 q=normalize(p)*7.;float a=0.;for(int i=0;i<6;i++){q=q.yzx*1.77+sin(q.zxy*1.2);a+=sin(q.x+sin(q.z)+q.y)/exp2(float(i));}
 float light=max(0.,dot(v,normalize(vec3(-.7,.7,.12))));
 vec3 c=(.18+tint)*(.06+light*(.66+.17*a))+.61*smoothstep(.65,1.4,a)*light+rim*vec3(.3,.79,1.);
 if(hole>.5)c=vec3(.004,.003,.016)+pow(rim,5.)*(.55+tint);
 if(hole>.5){float arc=abs(length(v.xy)-.947+.035*sin(v.x*4.));c+=vec3(1.,.6,.23)*.37*exp(-arc*82.);}
 gl_FragColor=vec4(c,1.);}`}))
 if(platform?.wormhole){
  orb.material.fog=false
  if(!hole&&quality){orb.material.dispose();orb.material=platform.orbitalWorld(id)}
 }
 if(hole){
  orb.position.set(0,360,0)
  ring=mesh(world,new T.RingGeometry(radius*1.02,radius*2.58,144,2),platform?platform.disk():new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{time:{value:0}},vertexShader:`varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 v;uniform float time;void main(){float r=length(v),a=atan(v.y,v.x)+time*.27;
 float f=.59+.19*sin(560.*r+3.*sin(a*5.+64.*r))+.18*sin(1240.*r+6.*sin(a*4.+r*94.));
 gl_FragColor=vec4(1.,.4+f*.4,.16+f*.39,(1.-smoothstep(.2,.5,r))*f*1.9);}`}),0,360,0)
  ring.rotation.set(1.34,.24,-.13);glow(world,0,360,0,radius*4,tone)
 }else orb.position.set(1900,1040,-4220)
}
// These two maps are owned by the renderer, including during asynchronous
// hull swaps. Dispose scene-local resources once, after detaching the group.
function retire(group){
 group.removeFromParent()
 const owned=new Set()
 group.traverse(o=>{
  if(o.isInstancedMesh)owned.add(o)
  if(o.geometry&&!o.isSprite)owned.add(o.geometry)
  const m=o.material
  if(!m)return
  owned.add(m)
  if(m.normalMap)owned.add(m.normalMap)
  if(m.roughnessMap)owned.add(m.roughnessMap)
  if(m.map&&m.map!==flare&&m.map!==plumeMap)owned.add(m.map)
 })
 for(const resource of owned)resource.dispose()
}
function dispose(){
 if(world)retire(world)
 scene.add(world=new T.Group());beams=[];craft=[];ring=ghost=show=null
}
function hangar(){
 if(show&&show.detailLevel===quality){
   retire(show)
   show=ship(selected);return
 }
 dispose();cosmos(0);show=ship(selected);orb.position.set(-950,320,-3440)
 let metal=solid(0x172544),blue=lit(cyan),hazardLamp=lit(0xffab61)
 mesh(world,new T.CylinderGeometry(6.2,6.5,.38,80),metal,0,-1.54,0)
 for(let i=0;i<6;i++)hoop(world,3.9+i*.48,i===2?.046:.015,i%3?blue:lit(0x7284ff),0,-1.33,0).rotation.x=1.57
 for(let i=0;i<52;i++){
  let a=i*TAU/52
  box(world,i%4?metal:blue,5.9*sin(a),-1.29,5.9*cos(a),.09,.05,.4).rotation.y=a
 }
 for(let i=0;i<3;i++){
  hoop(world,12,.42,metal,0,1,-6-i*5)
  hoop(world,11.56,.06,i===1?lit(0x9849ff):blue,0,1,-6-i*5)
 }
 for(let i=-16;i<=16;i++){
  let h=1+abs(sin(i*345))*8
  box(world,metal,i*2,-7+h/2,-23,1.85,h,2)
  if(platform)for(let j=0;j<h*2.6;j++){
   if((i*9+j*53)%8===1)continue
   box(world,j%11?blue:hazardLamp,i*2+.43,-7+j*.36,-21.94,.56,.053,.1)
  }
  box(world,blue,i*2,-7+h/2,-21.98,.065,h,.1)
 }
 rotor=bay()
}
// Crown district. Build the window atlas once and share it across the route.
// Batch the glass towers and keep the guideway clear, including crossovers.
function crownDistrict(c,w,inst,clear){
 const rng=random(4301+c.id),towers=[]
 const glass=texture(256,512,d=>{
  const sky=d.createLinearGradient(0,0,0,512)
  sky.addColorStop(0,'#465582');sky.addColorStop(.25,'#172341');sky.addColorStop(.78,'#070f23');sky.addColorStop(1,'#292455')
  d.fillStyle=sky;d.fillRect(0,0,256,512)
  for(let row=0;row<56;row++){
   const y=row*9+3,lit=rng()
   d.fillStyle='#010922aa';d.fillRect(0,y,256,2)
   for(let x=2;x<256;x+=12){
    d.fillStyle=rng()<lit*.45?(rng()<.25?'#ffd6a8':rng()<.55?'#86deff':'#5567a1'):'#031120a3'
    d.fillRect(x,y+2,10,4)
   }
  }
  for(let x=0;x<256;x+=48){d.fillStyle='#506489';d.fillRect(x,0,2,512)}
  d.fillStyle='#59eeff';d.fillRect(2,0,3,510);d.fillRect(0,8,256,3)
 })
 for(let j=0;j<5;j++)for(let i=0;i<22;i++){
  const f=frame(c.length*(.0005+j*.2)+i*76)
  for(const side of [-1,1]){
   const x=side*(w+59+rng()*103),width=30+rng()*39,h=108+rng()*176
   const center=f.point(x,h/2-104)
   if(!clear(center,width*.72))continue
   towers.push(new T.Matrix4().compose(center,f.q,V(width,h,55)))
   const color=i%4?0x69f9ff:0xa774ff
   inst(f,x,h-103,0,width+4,4,57,0x283148)
   inst(f,x,h-100,0,width+2,1.25,56,color)
   if(i%3===0){
    inst(f,x,h-90,0,3,23,3,0x2f456a)
    inst(f,x,h-77,0,2,3,2,0xff6347)
   }
   if(i%4===0){
    inst(f,side*(w+6),6,0,4,22,4,0x303859)
    inst(f,side*(w+2),15,0,12,1.6,3,color)
   }
  }
 }
 const block=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({map:glass}),towers.length)
 towers.forEach((m,i)=>block.setMatrixAt(i,m));world.add(block)
}

// Twin engine reflections break up across the deck seams. Project in the
// local bank frame so highlights stay on the road while the ship jumps.
function slipLights(){
 const map=texture(256,512,d=>{
  const rng=random(93)
  for(let y=0;y<512;y++){
   const t=y/512,r=10+27*t+rng()*16
   for(const x of [68,188]){
    const g=d.createLinearGradient(x-r,0,x+r,0)
    g.addColorStop(0,'transparent');g.addColorStop(.5,'#bcffff');g.addColorStop(1,'transparent')
    d.fillStyle=g;d.globalAlpha=Math.sin(t*Math.PI)**2*(.4+rng()*.6);d.fillRect(x-r,y,r*2,1)
   }
  }
 })
 const light=mesh(world,new T.PlaneGeometry(7,15),new T.MeshBasicMaterial({map,color:cyan,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 return (p,t)=>{
  const pose=frame(p.s-5.2)
  light.position.copy(pose.point(p.x,.17));light.quaternion.copy(pose.q);light.rotateX(-Math.PI/2)
  light.scale.y=p.fire?1.65:1
  light.material.opacity=(p.fire?.93:.6)*(1-.12*cos(t*17))/(1+lift(p))
 }
}

// Single local-space spray buffer. Droplets rise in the exhaust
// slipstream, then fall back towards the banked surface under gravity.
function ionMist(){
 const rng=random(87),count=quality>=2?280:116
 const xyz=new T.InstancedBufferAttribute(new Float32Array(3*count),3).setUsage(T.DynamicDrawUsage)
 const seeds=Array.from({length:count},()=>[rng(),rng(),rng()])
 const points=platform.spray(xyz,flare,0xa2eaff,.072,.46)
 world.add(points)
 return (p,t)=>{
  points.visible=!cfg.calm&&p.v>140&&!lift(p)&&cam!==3
  if(!points.visible)return
  const pose=frame(p.s)
  points.position.copy(pose.point(p.x,0));points.quaternion.copy(pose.q)
  for(let i=0;i<count;i++){
   const [phase,u,v]=seeds[i],age=(phase+t*(2+v))%1
   xyz.setXYZ(i,(i%2?1:-1)*(1.18+u*.73+age*(1+v*3))-.01*p.dx*age,.1+age*(1-age)*v*4,1+age*10)
  }
  xyz.needsUpdate=true
 }
}
let sprayWake,wash
const districts=[]
// The track is assembled by one routine in two ways. `circuit` runs it through in one go (the
// standalone game, a restored graphics context). `raise` runs the same steps a few milliseconds at a
// time for the game's race, which is built behind the flight's tunnel on the thread the tunnel and
// the flight share (directive 5.2, G-1): one long task there is one frozen stretch of the cover.
// `assemble` stops at each `yield`, between groups of objects; the label names the group just built.
// The order of construction, and so every random draw, is the same either way. `sweep` is true
// until a sliced warm-up has drawn every object: while it is, the frames before ready draw them all
// at once, as they always did (render, below).
let building=false,builds=0,sweep=true
function circuit(g){building=false;builds++;for(const piece of assemble(g));}
// What arrives after construction is waited for (rival hulls from their worker, the planets' and the
// sky's images), textures go to the GPU one a task, programs are built ahead a few at a time without
// blocking and every object is drawn once, a few at a time (warmParts), and only then does the frame
// loop draw. Until then `building` holds render(). `warm` (drive.js) is the loop's count of drawn
// frames before it reports ready: it is parked here and released at the end, so the race reports
// ready from the same place as before, after three frames at full size.
async function raise(g){
 const {slicer,nextTask,settled,log}=platform.slices,breathe=slicer(),job=++builds,began=performance.now()
 const stale=()=>builds!==job,nextFrame=()=>new Promise(done=>requestAnimationFrame(done))
 const note=(what,n)=>log?.push([Math.round(performance.now()-began),what,n])
 building=true;sweep=true;warm=-1e9
 await nextTask()
 if(stale())return false
 for(const piece of assemble(g)){await breathe(piece);if(stale())return false}
 note('assembled')
 await settled();await breathe('rival hulls',true)
 const maps=()=>{const list=new Set();world.traverse(o=>{for(const m of [o.material].flat())if(m)for(const v of Object.values(m))if(v?.isTexture)list.add(v)});return list}
 // An image still on its way holds the load for at most two and a half seconds; a timer lets its load event in.
 const until=performance.now()+2500
 do await new Promise(done=>setTimeout(done,0))
 while(performance.now()<until&&[...maps()].some(map=>!map.image||map.image.complete===false))
 if(stale())return false
 note('arrived')
 // The lens proves its output once by reading a frame back (optics.ts, draw), and that read waits
 // on this thread for everything the GPU still has queued: with the whole track's programs queued
 // it was the 3.5 seconds of the old load. It is skipped while the drawing buffer is at most 64 px
 // wide, so everything up to the first frames is drawn that small, the GPU is left to finish, and
 // the first frame at full size is read back with nothing queued.
 renderer.setPixelRatio(Math.min(.25,60/Math.max(1,innerWidth)));renderer.setSize(innerWidth,innerHeight)
 instruments();camera.fov=62
 // The item bay's states are shown once each while the cover is up (race-display.ts, prime), so
 // the browser builds what it paints them with now and not at the first item pad.
 const display=platform.wormhole.display
 const bay=display?.prime?(async()=>{
  try{for(let step=0;step<4;step++){display.prime(step);await new Promise(done=>setTimeout(done,110));await nextFrame()}}
  finally{display.prime(-1)}
 })():null
 try{
  await sendTextures(maps(),breathe,stale)
  if(stale())return false
  note('textures')
  const drawn=await warmParts(g,breathe,stale,note)
  if(stale())return false
  note('warmed',drawn)
  sweep=false
 }catch(error){console.warn('Race warm-up',error)}
 building=false
 for(let i=0;i<3;i++)await nextFrame()
 await bay
 await breathe('sound',true)
 soundAhead()
 await gpuIdle()
 if(stale())return false
 note('idle')
 resize();warm=2
 return true
}
// The page's AudioContext, made behind the cover. state.js makes it in sound(), which the release
// of the grid calls (racePicture): opening the sound device there was 42 to 58 ms of the first
// frame after GO. Made here it costs the same, where nothing is on screen to miss a frame, and it
// is held suspended until the release, so nothing of this page (the engine's hum, the score) is
// heard under the tunnel: sound() resumes a suspended context when the release calls it. Only
// inside the flight, and only where the pilot's gesture already counts for this frame, exactly
// as racePicture decides it; otherwise the first touch or key here starts the sound, as before.
function soundAhead(){
 if(!platform?.wormhole||audio||raceShown||!window.AudioContext)return
 let active=false
 try{active=!!navigator.userActivation?.hasBeenActive||!!parent.navigator.userActivation?.hasBeenActive}catch{}
 if(!active)return
 try{sound();if(audio&&!raceShown)audio.suspend().catch(()=>{})}catch(error){console.warn('Race sound',error)}
}
// Textures, one a task. An image element is decoded on this thread when the GPU copy reads it
// (measured: 74 ms for each 2048 px planet sheet, and as long through createImageBitmap(element)).
// The file is in the cache: decoded from there as a bitmap it is decoded off the thread, in the
// orientation and alpha form the backend reads, and the upload reads the bitmap. The texture keeps
// its element, and its version, so nothing is sent twice.
// Every image is asked for at once and sent as it comes, in the old order: decoded one after
// another the three large sheets were 250 ms of waiting with this thread idle (W-67).
async function sendTextures(maps,breathe,stale){
 const gl=!!renderer.backend?.isWebGLBackend,element=typeof HTMLImageElement!=='undefined'&&typeof createImageBitmap==='function'&&typeof fetch==='function'
 const list=[...maps].filter(map=>map.image&&map.image.complete!==false&&!map.isRenderTargetTexture&&!map.isCubeTexture)
 const decoded=list.map(map=>{
  const image=map.image
  return element&&image instanceof HTMLImageElement&&!map.mipmaps?.length&&/^https?:/.test(image.currentSrc||image.src)?
   fetch(image.currentSrc||image.src).then(file=>file.blob()).then(blob=>createImageBitmap(blob,{imageOrientation:gl&&map.flipY?'flipY':'from-image',premultiplyAlpha:map.premultiplyAlpha?'premultiply':'none',colorSpaceConversion:'none'})).catch(()=>null):null
 })
 // A load given up part way (a restored context builds again) leaves no bitmap open.
 const drop=from=>{for(let i=from;i<decoded.length;i++)decoded[i]?.then(bitmap=>bitmap?.close())}
 for(let i=0;i<list.length;i++){
  const map=list[i],image=map.image,bitmap=await decoded[i]
  if(stale()){bitmap?.close();drop(i+1);return}
  await breathe('texture decode',true)
  try{if(bitmap)map.source.data=bitmap;renderer.initTexture(map)}catch{}
  finally{if(bitmap){map.source.data=image;bitmap.close()}}
  await breathe('texture',true)
  if(stale()){drop(i+1);return}
 }
}
// Every drawable under `world`, hidden or far, is compiled and drawn once before the race reports
// ready, so that nothing is built on first use (directive 5.2). Done in one frame that was most of
// the old load's long task, and still 100 ms with every program ready (2,500 draws). Here a few
// objects are shown at a time, their programs are built without blocking (compileAsync), and they
// are drawn once: a draw is what creates an object's buffers and bindings. One object of each kind
// goes first, on its own, because a new kind is a new program and building one is the expensive
// step (20 ms and more); the rest follow in batches that grow while a batch stays cheap.
// The lens draws the track into its own target (optics.ts): programs must be built against that
// target, which only the lens can bind. Its own preparation is run on the sky alone, and the target
// it bound is read from the renderer inside the pause it is given; the batches are drawn into that.
async function warmParts(g,breathe,stale,note){
 const parts=[],hidden=new Set(),held=[]
 world.traverse(o=>{held.push(o,o.visible,o.frustumCulled);o.visible=true;o.frustumCulled=false;if(o!==sky&&(o.isMesh||o.isPoints||o.isLine||o.isSprite)){parts.push(o);hidden.add(o)}})
 for(const p of parts)p.visible=false
 let target=null,mrt=null,bound=false
 const peek=Object.assign((label,now)=>{if(!bound&&label==='compile yield'){bound=true;target=renderer.getRenderTarget();mrt=renderer.getMRT()}return breathe(label,now)},{budget:breathe.budget})
 let drawn=0
 try{
  await platform.lens.prepare(scene,camera,quality,'race'+g.c.id+'-'+cam,cfg.calm,peek)
  if(stale())return drawn
  // Two objects are of one kind when the renderer would build them one program: the same class of
  // object and of material, the same switches on the material (a number counts as zero or not, as
  // it does in the renderer's own key), textures in the same slots, the same vertex attributes.
  // An instanced mesh is to the renderer a kind of its own, but one that costs little once its
  // material's kind is built: those go second, a few at a time.
  const kind=o=>{
   const m=[o.material].flat()[0]||{},geo=o.geometry
   let key=o.type+'|'+!!o.isInstancedMesh+'|'+!!o.instanceColor+'|'+(m.isNodeMaterial?m.uuid:m.type)+'|'+m.side+'|'+m.blending
   for(const name in m){
    const v=m[name]
    if(name==='uuid'||name==='name'||name==='version'||name==='userData'||typeof v==='function')continue
    key+='|'+(v==null?'':typeof v==='number'?+(v!==0):typeof v==='object'?(v.isTexture?'t'+v.mapping:'o'):v)
   }
   return key+'|'+(geo?Object.keys(geo.attributes).join():'')+'|'+!!geo?.index+'|'+o.receiveShadow
  }
  const seen=new Set(),first=[],second=[],rest=[]
  for(const p of parts){const k=kind(p);if(!seen.has(k)){seen.add(k);first.push(p)}else if(p.isInstancedMesh||p.count>1)second.push(p);else rest.push(p)}
  // Unlit kinds first: what every program shares (camera, fog, the output) is then built apart
  // from what the first lit one adds (lights, the environment).
  const lit=o=>{const m=[o.material].flat()[0];return m?.isMeshStandardMaterial||m?.isMeshPhysicalMaterial||m?.isMeshStandardNodeMaterial||m?.lights?1:0}
  first.sort((a,b)=>lit(a)-lit(b))
  note('kinds',[first.length,second.length,rest.length])
  const show=(batch,on)=>{for(const p of batch)for(let a=p;a&&a!==world;a=a.parent)if(on||hidden.has(a))a.visible=on}
  renderer.setRenderTarget(target);renderer.setMRT(mrt)
  // Every batch is compiled ahead, the later ones too: the renderer still builds a pipeline for
  // most objects of a kind already seen (167 pipelines for 46 kinds on one track), and drawn
  // without compileAsync those were built at once and held the GPU process for 1.8 seconds.
  // The steps overlap (W-67). compileAsync does its work on this thread at once (the shader text,
  // the request to build) and then only waits, and where the renderer polls for the result once a
  // frame that wait was 16 to 40 ms a step, 2.1 of the load's 3.7 seconds, with this thread idle.
  // So the next batches are asked for while earlier ones are still being built, up to `AHEAD` of
  // them, and each is drawn when its own programs are ready. Draws keep the order of the requests:
  // a batch may reuse a program an earlier batch asked for, and that one is then finished first.
  const AHEAD=6,queue=[]
  let size=1,cap=1
  const draw=async all=>{
   while(queue.length&&(all||queue[0].ready||queue.length>AHEAD)){
    const step=queue.shift()
    if(!step.ready){await step.built;await breathe('compile wait',true)}
    if(stale())return false
    show(step.batch,true)
    const from=performance.now();renderer.render(scene,camera);const took=performance.now()-from
    show(step.batch,false);drawn+=step.batch.length
    if(took>20||step.build>20)note('long step',[step.batch.length,Math.round(step.build),Math.round(took),step.batch[0].material?.type])
    // A batch that was slow to draw holds the next ones to its own rate.
    if(took>8)size=Math.max(1,Math.min(size,Math.floor(step.batch.length*6/took)))
    await breathe('draw',true)
    if(stale())return false
   }
   return true
  }
  for(const [list,start,most] of [[first,1,1],[second,2,32],[rest,8,128]]){
   size=start;cap=most
   for(let i=0;i<list.length;){
    const batch=list.slice(i,i+size);i+=batch.length
    show(batch,true)
    // What is timed is the part of each call that holds this thread; the programs themselves are built off it.
    const from=performance.now(),step={batch,ready:false,built:null,build:0}
    step.built=renderer.compileAsync(scene,camera).then(()=>{step.ready=true},()=>{step.ready=true})
    step.build=performance.now()-from
    show(batch,false);queue.push(step)
    // Aim for six milliseconds a step, and never grow by more than half: one object may hold a whole district.
    size=Math.max(1,Math.min(cap,Math.ceil(size*1.5),Math.floor(size*6/Math.max(.5,step.build))))
    await breathe('compile',true)
    if(stale()||!await draw(false))return drawn
   }
  }
  await draw(true)
  return drawn
 }finally{
  if(bound){renderer.setMRT(null);renderer.setRenderTarget(null)}
  for(let i=0;i<held.length;i+=3){held[i].visible=held[i+1];held[i].frustumCulled=held[i+2]}
 }
}
// Resolves when the GPU has done what it was sent, or after `limit` milliseconds.
function gpuIdle(limit=4000){
 const queue=renderer.backend?.device?.queue,gl=renderer.backend?.gl
 const finished=queue?.onSubmittedWorkDone?queue.onSubmittedWorkDone().catch(()=>{}):gl?.fenceSync?new Promise(done=>{
  const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush()
  const poll=()=>{if(gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED)setTimeout(poll,8);else{gl.deleteSync(sync);done()}}
  poll()
 }):Promise.resolve()
 return Promise.race([finished,new Promise(done=>setTimeout(done,limit))])
}
function* assemble(g){
 dispose();let c=g.c,id=c.id,w=c.w,rng=random(id+74)
 cosmos(id)
 yield 'sky'
 let n=Math.ceil(c.length/(g.wormhole?[19,15,12,10]:[15,10,8,6])[quality]),frames=[],last=V(0,1,0)
 const vec=s=>{let p=c.at(s);return V(p.x,p.y,p.z)}
 for(let i=0;i<=n;i++){
  let s=i/n*c.length,f=vec(s+6).sub(vec(s-6)).normalize(),r=f.clone().cross(last).normalize()
  last=r.clone().cross(f).normalize();frames.push({s,f,r,o:vec(s)})
 }
 let end=frames[n],first=frames[0],twist=Math.atan2(end.r.clone().cross(first.r).dot(end.f),end.r.dot(first.r))
 for(let {s,r,f} of frames)r.applyAxisAngle(f,twist*s/c.length+c.at(s).bank)
 frame=s=>{
  let u=(s%c.length+c.length)%c.length*n/c.length,i=min(n-1,floor(u)),a=frames[i],b=frames[i+1],t=u-i
  let f=a.f.clone().lerp(b.f,t).normalize(),r=a.r.clone().lerp(b.r,t).normalize(),up=r.clone().cross(f).normalize(),o=a.o.clone().lerp(b.o,t)
  return {o,r,f,up,point:(x,y,z=0)=>o.clone().addScaledVector(r,x).addScaledVector(up,y).addScaledVector(f,z),q:new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(r,up,f.clone().negate()))}
 }
 // Jump-wells, second version (directive V2.0 G-6): a ramp that rises to each lip and nothing at all
 // across the gap. `deck(s)` is how far the driving surface (and, over the gap, the line a jump is
 // measured from) stands above the track's own line; ships, shadows and the camera ride it. The
 // rules know nothing of it: where a ship is along and across the track is theirs alone.
 const RAMP={length:52,rise:2.4,depth:72}
 const gaps=g.wormhole?c.zones.filter(z=>z.kind==='jumpwell').map(z=>[z.s,z.s+JUMP.gap]):[]
 pits=[]
 // A desktop-class window on High or Ultra gets more at the track side (detail.js, trackside).
 const dressed=g.wormhole&&quality>=2&&!!finePointer?.matches&&innerWidth>=960
 let gantries=0
 deck=s=>{
  s=(s%c.length+c.length)%c.length
  for(const [lip,far] of gaps){
   const d=s-lip
   if(d>-RAMP.length&&d<=0){const k=1+d/RAMP.length;return RAMP.rise*k*k}
   if(d>0&&d<far-lip)return RAMP.rise*(1-d/(far-lip))
  }
  return 0
 }
 overGap=s=>{s=(s%c.length+c.length)%c.length;return gaps.some(([lip,far])=>s>lip&&s<far)}
 yield 'frames'
 let tex=roadSurface(id)
 yield 'deck texture'
 let road=solid(id===0?0xa8c0df:0xffffff,.42,g.wormhole?.23:.36);road.map=tex
 if(g.wormhole&&quality<2)road.shininess=72
 if(quality>1&&!platform?.wormhole){road.bumpMap=tex;road.bumpScale=.055;road.roughnessMap=tex}
 if(platform?.wormhole&&quality>0)road=platform.mirrorDeck(tex,sky.material.map,quality,id,c.length)
 if(platform&&quality>1){
  Object.assign(road,platform.finishMaps(3))
  road.normalScale.setScalar(.22)
 }
 function strip(x,y,X,Y,m,from=0,to=n){
  const span=Math.ceil(n/8)
  if(to-from>span){
    for(let j=from;j<to;j+=span)strip(x,y,X,Y,m,j,min(to,j+span))
    return
  }
  let a=[],uv=[],ix=[]
  // A strip that lies on the deck stops at a jump-well's lip and starts again at the far rim,
  // exactly: the pieces either side of the gap are added after the regular rows.
  const flat=gaps.length&&Math.max(abs(y),abs(Y))<.5,ends=[]
  for(let i=from;i<=to;i++){
   let {r,o,f,s}=frames[i],up=r.clone().cross(f),j=(i-from)*2
   for(let [u,v] of [[x,y],[X,Y]])a.push(...o.clone().addScaledVector(r,u).addScaledVector(up,v).toArray())
   uv.push(0,s/68,1,s/68)
   if(!j)continue
   const before=frames[i-1].s,gap=flat&&gaps.find(([lip,far])=>s>lip&&before<far)
   if(!gap)ix.push(j-2,j-1,j,j,j-1,j+1)
   else{if(before<gap[0])ends.push([before,gap[0]]);if(s>gap[1])ends.push([gap[1],s])}
  }
  for(const [s0,s1] of ends){
   const base=a.length/3
   for(const at of [s0,s1]){
    const fr=frame(at)
    a.push(...fr.point(x,y).toArray(),...fr.point(X,Y).toArray());uv.push(0,at/68,1,at/68)
   }
   ix.push(base,base+1,base+2,base+2,base+1,base+3)
  }
  let geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(a,3)).setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals();mesh(world,geo,m)
 }
 pods=[]
 // Live race items: seeker shots, mines with their trigger ring, and the EMP wave.
 // First-version shapes from the rules' own state (g.shots, g.mines, g.fx).
 ordnanceArt=()=>{}
 if(g.wormhole){
  // Power-ups, second version (directive V2.0 G-5). Everything is built here, once, and pooled:
  // nothing is created while the race runs.
  const glow=(color,opacity)=>new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,fog:false})
  const tones={EMP:0xff61ce,Hyperdrive:0xffbf50,Aegis:0x56fff6,Seeker:0xff8a5c,Mine:0xc8ff62}
  const shotGeo=new T.ConeGeometry(.6,3.6,8).rotateX(-Math.PI/2),shotMat=lit(0xffd9c4),haloGeo=new T.SphereGeometry(1.7,10,8),haloMat=glow(0xff8a5c,.5)
  const mineGeo=new T.OctahedronGeometry(1.3,0),mineMat=lit(0xc8ff62),idleMat=lit(0x5f7f38),ringGeo=new T.TorusGeometry(1,.05,6,40).rotateX(Math.PI/2),ringMat=glow(0xc8ff62,.6)
  // Seekers: four missiles, each with a smoke ribbon that follows where it has been.
  const TRAIL=22,shots=Array.from({length:4},()=>{
   const m=mesh(world,shotGeo,shotMat);mesh(m,haloGeo,haloMat);m.visible=false
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(TRAIL*3),3))
   const ribbon=new T.Line(geo,new T.LineBasicMaterial({color:0xffc7a8,transparent:true,opacity:.75,fog:false}));ribbon.frustumCulled=false;ribbon.visible=false;world.add(ribbon)
   return {m,ribbon,of:null,n:0}
  })
  // Mines: nine, the most two overcharged drops and one more can leave on the track.
  const mines=Array.from({length:9},()=>{
   const m=new T.Group();world.add(m);m.visible=false
   mesh(m,mineGeo,idleMat);mesh(m,ringGeo,ringMat,0,-1.25,0)
   for(let k=0;k<3;k++){const leg=mesh(m,new T.BoxGeometry(.18,.18,1.7),idleMat);leg.rotation.y=k*TAU/3;leg.position.set(sin(k*TAU/3)*.9,-.9,cos(k*TAU/3)*.9)}
   return {m,of:null,born:0}
  })
  // Bursts: a ring and a flash, for a pickup, a strike, a mine going off, a shield breaking.
  const burstGeo=new T.TorusGeometry(1,.06,6,48).rotateX(Math.PI/2),bursts=Array.from({length:8},()=>{
   const ring=mesh(world,burstGeo,glow(0xffffff,0));ring.visible=false
   const flash=glow_(ring);return {ring,flash,at:-9,life:.5,size:10}
  })
  function glow_(parent){const sp=new T.Sprite(new T.SpriteMaterial({map:flare,color:0xffffff,blending:T.AdditiveBlending,transparent:true,depthWrite:false,fog:false}));parent.add(sp);return sp}
  let nextBurst=0
  function burst(s,x,color,size=10,life=.5,y=1.4){
   const b=bursts[nextBurst++%bursts.length],f=frame(s)
   b.ring.position.copy(f.point(x,y));b.ring.quaternion.copy(f.q);b.ring.material.color.setHex(color);b.flash.material.color.setHex(color)
   b.at=g.t;b.life=life;b.size=size
  }
  // Aegis: a faceted shell for each racer that forms, flares when it stops something and breaks.
  const shellGeo=new T.IcosahedronGeometry(4.3,1),shells=g.cars.map(()=>{
   const m=mesh(world,shellGeo,glow(tones.Aegis,0));m.visible=false
   const wire=new T.LineSegments(new T.EdgesGeometry(shellGeo),new T.LineBasicMaterial({color:0xcffffb,transparent:true,opacity:0,fog:false}));m.add(wire)
   return {m,wire,on:0,flare:-9,was:false}
  })
  // A jammed drive crackles.
  const sparkGeo=new T.IcosahedronGeometry(2.6,0),jams=g.cars.map(()=>{
   const m=new T.LineSegments(new T.EdgesGeometry(sparkGeo),new T.LineBasicMaterial({color:tones.EMP,transparent:true,opacity:.9,fog:false}));m.visible=false;world.add(m);return m
  })
  // EMP: a sphere that swells from the ship, with a ring on the deck.
  const wave=mesh(world,new T.TorusGeometry(1,.02,6,72).rotateX(Math.PI/2),glow(tones.EMP,0)),dome=mesh(world,new T.SphereGeometry(1,24,12),glow(0xd9c2ff,0))
  wave.visible=dome.visible=false
  // Hyperdrive: a tube of streaks round the pilot's ship.
  const streakMap=texture(64,256,d=>{d.fillStyle='#000';d.fillRect(0,0,64,256);for(let i=0;i<46;i++){const x=(i*37)%64,y=(i*91)%256,l=30+(i*53)%90,v=d.createLinearGradient(0,y,0,y+l);v.addColorStop(0,'#0000');v.addColorStop(.5,'#fff');v.addColorStop(1,'#0000');d.fillStyle=v;d.fillRect(x,y,1.4,l)}})
  streakMap.wrapS=streakMap.wrapT=T.RepeatWrapping
  const tube=mesh(world,new T.CylinderGeometry(9,15,150,20,1,true).rotateX(Math.PI/2),new T.MeshBasicMaterial({map:streakMap,color:tones.Hyperdrive,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,side:T.BackSide,fog:false}))
  tube.visible=false;tube.frustumCulled=false
  // Slipstream: a narrow cone of streaks ahead of the ship while it drafts. Flow: a halo on the engines.
  const slip=mesh(world,new T.CylinderGeometry(1.2,4.6,46,14,1,true).rotateX(Math.PI/2),new T.MeshBasicMaterial({map:streakMap,color:0x9fe8ff,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false}))
  slip.visible=false;slip.frustumCulled=false
  const halo=new T.Sprite(new T.SpriteMaterial({map:flare,color:0xbfe6ff,blending:T.AdditiveBlending,transparent:true,opacity:0,depthWrite:false,fog:false}));halo.visible=false;world.add(halo)
  let drafting=0,flowing=0
  // Pods: a light beam over each, in its item's colour.
  const beamGeo=new T.CylinderGeometry(.5,1.5,24,8,1,true),beamMats=new Map(),podBeams=c.items.map(item=>{
   let mat=beamMats.get(item.kind);if(!mat)beamMats.set(item.kind,mat=glow(tones[item.kind],.22))
   return place(mesh(world,beamGeo,mat),frame(item.s),item.x,14)
  })
  let waved=g.t,seen=g.t,waveAt=-9,waveRange=1,hyper=0
  const taken={}
  ordnanceArt=(p,dt,calm)=>{
   const t=g.t
   // What happened since the last frame.
   for(const e of g.fx||[])if(e.t>seen){
    if(e.kind==='EMP-wave'){waved=e.t;waveAt=t;waveRange=e.range;const f=frame(e.s);wave.position.copy(f.point(e.x,1.2));wave.quaternion.copy(f.q);dome.position.copy(f.point(e.x,2))}
    else if(e.blocked&&!e.final){shells[e.to].flare=t;burst(e.s,e.x,tones.Aegis,9,.35)}
    else if(e.kind==='Seeker'&&!e.blocked)burst(e.s,e.x,tones.Seeker,16,.6)
    else if(e.kind==='Mine'&&!e.blocked)burst(e.s,e.x,tones.Mine,20,.7)
    else if(e.kind==='EMP'&&!e.blocked)burst(e.s,e.x,tones.EMP,8,.4)
    else if(e.kind==='jump-clear')burst(e.s,e.x,0x9fd0ff,14,.5)
   }
   if(g.fx?.length)seen=max(seen,g.fx[g.fx.length-1].t)
   for(let i=0;i<podBeams.length;i++){
    const gone=g.taken?.[i]>t
    if(gone&&!taken[i])burst(c.items[i].s,c.items[i].x,tones[c.items[i].kind],12,.45,3.3)
    taken[i]=gone;podBeams[i].visible=!gone&&c.items[i].s>p.s-5&&c.items[i].s<p.s+860
   }
   for(const b of bursts){
    const k=(t-b.at)/b.life;b.ring.visible=k>=0&&k<1
    if(b.ring.visible){b.ring.scale.setScalar(1+b.size*(1-(1-k)*(1-k)));b.ring.material.opacity=.9*(1-k);b.flash.scale.setScalar(b.size*.9*(1-k)+.01);b.flash.material.opacity=calm?0:.8*(1-k)*(1-k)}
   }
   // Seekers and their ribbons.
   const live=g.shots||[]
   for(let i=0;i<shots.length;i++){
    const o=shots[i],shot=live[i]
    if(!shot){o.m.visible=o.ribbon.visible=false;o.of=null;continue}
    const f=frame(shot.s),at=f.point(shot.x,1.7+deck(shot.s)),pos=o.ribbon.geometry.attributes.position
    if(o.of!==shot){o.of=shot;for(let k=0;k<TRAIL;k++)pos.setXYZ(k,at.x,at.y,at.z)}
    else{for(let k=TRAIL-1;k>0;k--)pos.setXYZ(k,pos.getX(k-1),pos.getY(k-1)+.012,pos.getZ(k-1));pos.setXYZ(0,at.x,at.y,at.z)}
    pos.needsUpdate=true;o.m.visible=o.ribbon.visible=true;o.m.position.copy(at);o.m.quaternion.copy(f.q);o.m.rotateZ(t*9)
   }
   // Mines unfold, arm with a quickening blink, and glow.
   const laid=g.mines||[]
   for(const o of mines)if(o.of&&!laid.includes(o.of)){o.of=null;o.m.visible=false}
   for(const mine of laid){
    let o=mines.find(q=>q.of===mine)
    if(!o){o=mines.find(q=>!q.of);if(!o)continue;o.of=mine;o.born=t;o.m.position.copy(frame(mine.s).point(mine.x,1.5+deck(mine.s)));o.m.quaternion.copy(frame(mine.s).q);o.m.children[1].scale.setScalar(mine.r)}
    const armed=t>=mine.arm,core=o.m.children[0],open=clamp((t-o.born)/.35,0,1),left=mine.arm-t
    o.m.visible=mine.s>p.s-40&&mine.s<p.s+760
    core.material=armed||sin(t*(18+60*clamp(1-left/.6,0,1)))>0?mineMat:idleMat;core.rotation.y+=dt*(armed?4:1);core.scale.setScalar((armed?1+.2*sin(t*9):.7)*open)
    for(let k=2;k<5;k++)o.m.children[k].scale.setScalar(open)
    o.m.children[1].visible=armed
   }
   // Shields and jams ride on the ships.
   g.cars.forEach((a,i)=>{
    const sh=shells[i],up=a.active?.kind==='Aegis'&&a.active.until>t&&!a.out&&!a.done&&!a.fall
    if(up&&!sh.was)sh.on=t
    if(!up&&sh.was)burst(a.s,a.x,tones.Aegis,11,.45,1.8)
    sh.was=up;sh.m.visible=up&&craft[i].visible
    if(sh.m.visible){
     const form=clamp((t-sh.on)/.35,0,1),flare=max(0,1-(t-sh.flare)/.3),ending=clamp((a.active.until-t)/.6,0,1)
     sh.m.position.copy(craft[i].position);sh.m.quaternion.copy(craft[i].quaternion);sh.m.rotateY(t*.6)
     sh.m.scale.setScalar(.6+.4*form+.12*flare);sh.m.material.opacity=(.1+.3*flare)*ending;sh.wire.material.opacity=(.35+.6*flare)*form*(ending<1&&sin(t*40)>0?.4:1)
    }
    const jam=jams[i];jam.visible=a.jam>t&&!a.out&&!a.done&&craft[i].visible&&(calm||sin(t*47+i)>-.2)
    if(jam.visible){jam.position.copy(craft[i].position);jam.rotation.set(t*7+i,t*11,t*5);jam.scale.setScalar(.7+.5*abs(sin(t*23+i)))}
   })
   // EMP.
   const k=(t-waveAt)/.6
   wave.visible=dome.visible=k>=0&&k<1
   if(wave.visible){wave.scale.setScalar(4+waveRange*.28*k);wave.material.opacity=.95*(1-k);dome.scale.setScalar(3+waveRange*.2*k);dome.material.opacity=(calm?.05:.11)*(1-k)}
   // Hyperdrive tunnel round the ship being watched.
   const want=p.active?.kind==='Hyperdrive'&&p.active.until>t?1:0
   hyper+=(want-hyper)*(1-Math.exp(-6*dt))
   tube.visible=hyper>.02&&!calm
   if(tube.visible){const f=frame(p.s+52);tube.position.copy(f.point(p.x,3));tube.quaternion.copy(f.q);tube.material.opacity=.55*hyper}
   streakMap.offset.y=t*3.2
   drafting+=((p.draft&&!p.fall?1:0)-drafting)*(1-Math.exp(-7*dt));flowing+=((p.flow||0)-flowing)*(1-Math.exp(-4*dt))
   slip.visible=drafting>.03&&!calm
   if(slip.visible){const f=frame(p.s+24);slip.position.copy(f.point(p.x,1.9));slip.quaternion.copy(f.q);slip.material.opacity=.5*drafting}
   halo.visible=flowing>.5&&craft[p.i].visible
   if(halo.visible){halo.position.copy(frame(p.s-2.6).point(p.x,1.7+lift(p)));halo.scale.setScalar(5+3*flowing+(calm?0:.5*sin(t*14)));halo.material.opacity=.5*(flowing-.5)*2}
  }
 }
 yield 'items'
 spans=g.wormhole?platform.viaduct(world,frame,c.length,w,quality===0):null
 wellLens=g.wormhole?platform.raceLens(T):null
 if(wellLens)world.add(wellLens.root)
 const instances=[]
 if(g.wormhole){
  const glass=new T.MeshPhysicalMaterial({color:0x51cafa,transparent:true,opacity:.23,metalness:.43,roughness:.14,depthWrite:false,side:T.DoubleSide})
  for(let k=0;k<20;k++){
   const a=floor(k*n/20),b=floor((k+1)*n/20)
   if(k%4===1){
    strip(-w,0,-w*.72,0,road,a,b);strip(w*.72,0,w,0,road,a,b)
    strip(-w*.72,0,w*.72,0,glass,a,b)
    for(let j=a;j<b;j+=4)if(!overGap(j*c.length/n))inst(frame(j*c.length/n),0,-.74,0,2*w,.85,1.1,0x3682b0)
   }else strip(-w,0,w,0,road,a,b)
   yield 'deck'
  }
 }else strip(-w,0,w,0,road)
 let rail=solid(0x263457),neon=lit(cyan),pink=lit(0xff40ae)
 for(let s of [-1,1]){
  strip(w*s,-4,w*s,2.4,rail);yield 'rail'
  strip(w*s,2.4,(w+1)*s,2.6,s>0?pink:neon);yield 'rail'
  strip((w-1.4)*s,.09,(w-.72)*s,.09,s>0?pink:neon);yield 'rail'
 }
 function place(m,f,x,y){m.position.copy(f.point(x,y));m.quaternion.copy(f.q);return m}
 // The pieces of every jump-well share three materials, made on the first one.
 let wellKit=null
 function jumpWell(z){
  const K=wellKit??={
   // The ramp's plate: dark, with amber arrows up the slope and a hazard edge at the top.
   plate:new T.MeshBasicMaterial({side:T.DoubleSide,map:(()=>{
    const m=texture(256,256,d=>{
     d.fillStyle='#10182c';d.fillRect(0,0,256,256)
     d.fillStyle='#1b2947';for(let x=0;x<256;x+=32)d.fillRect(x,0,2,256)
     d.strokeStyle='#ffb11f';d.lineWidth=13;d.lineJoin='miter'
     for(const y of [70,150,230]){d.beginPath();d.moveTo(34,y);d.lineTo(128,y-58);d.lineTo(222,y);d.stroke()}
     d.fillStyle='#ffb11f';d.fillRect(0,0,7,256);d.fillRect(249,0,7,256)
    })
    m.wrapT=T.RepeatWrapping;m.anisotropy=4;return m})()}),
   // The shaft: panels with light bands that thin out and dim on the way down.
   shaft:new T.MeshBasicMaterial({side:T.DoubleSide,map:(()=>{
    const m=texture(64,512,d=>{
     const fade=d.createLinearGradient(0,0,0,512);fade.addColorStop(0,'#181238');fade.addColorStop(.5,'#0b0720');fade.addColorStop(1,'#020106')
     d.fillStyle=fade;d.fillRect(0,0,64,512)
     d.fillStyle='#00000066';d.fillRect(0,0,3,512)
     ;[[.012,'#fff3d6',7],[.07,'#c59bff',6],[.15,'#9a5cff',5],[.25,'#7a3df0',5],[.37,'#5a2bc4',4],[.51,'#43209a',4],[.66,'#301772',3],[.82,'#200f50',3]].forEach(([v,colour,h])=>{d.fillStyle=colour;d.fillRect(0,v*512,64,h)})
    })
    m.wrapS=T.RepeatWrapping;return m})()}),
   // The singularity's disc at the bottom, and the dark under it.
   disc:new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,map:texture(256,256,d=>{
    const glow=d.createRadialGradient(128,128,26,128,128,128)
    ;[[0,'#000000'],[.1,'#fff1c9'],[.24,'#ff9a3d'],[.5,'#a445ff'],[.8,'#3b1a8c'],[1,'#000000']].forEach(([at,colour])=>glow.addColorStop(at,colour))
    d.fillStyle=glow;d.fillRect(0,0,256,256)
    d.strokeStyle='#00000088';d.lineWidth=5
    for(let arm=0;arm<9;arm++){d.beginPath();for(let k=0;k<=40;k++){const r=30+k*2.5,a=arm*.7+k*.09;d[k?'lineTo':'moveTo'](128+r*cos(a),128+r*sin(a))}d.stroke()}
   })}),
   floor:new T.MeshBasicMaterial({color:0x010104,side:T.DoubleSide,fog:false})
  }
  const flatMesh=(at,uv,ix,material)=>{
   const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(at,3)).setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   geo.setIndex(ix);return mesh(world,geo,material)
  }
  // The ramp: rows across the track from where it leaves the deck to the lip.
  {
   const at=[],uv=[],ix=[],rows=13
   for(let i=0;i<=rows;i++){
    const along=z.s-RAMP.length+RAMP.length*i/rows,f=frame(along),h=max(.03,deck(along))
    at.push(...f.point(-w,h).toArray(),...f.point(w,h).toArray());uv.push(0,i/rows*3,1,i/rows*3)
    if(i)ix.push(i*2-2,i*2-1,i*2,i*2,i*2-1,i*2+1)
   }
   flatMesh(at,uv,ix,K.plate)
  }
  // The shaft: two long walls under the rails, the face under the lip and the face under the far rim.
  {
   const at=[],uv=[],ix=[],D=RAMP.depth,rows=20
   const quad=()=>{const b=at.length/3-4;ix.push(b,b+1,b+2,b+2,b+1,b+3)}
   for(const side of [-1,1])for(let i=0;i<rows;i++){
    for(const k of [i,i+1]){
     const f=frame(z.s+JUMP.gap*k/rows)
     at.push(...f.point(side*w,-3.9).toArray(),...f.point(side*w,-D).toArray());uv.push(k*1.5,.055,k*1.5,1)
    }
    quad()
   }
   for(const [along,top] of [[z.s,RAMP.rise],[z.s+JUMP.gap,0]]){
    const f=frame(along)
    at.push(...f.point(-w,top).toArray(),...f.point(-w,-D).toArray(),...f.point(w,top).toArray(),...f.point(w,-D).toArray())
    uv.push(0,0,0,1,w/4,0,w/4,1);quad()
   }
   flatMesh(at,uv,ix,K.shaft)
  }
  // The bottom: the dark, and the disc turning on it.
  const mid=frame(z.s+JUMP.gap*.5),bed=place(new T.Group(),mid,0,-RAMP.depth+1);world.add(bed)
  mesh(bed,new T.PlaneGeometry(2*w,JUMP.gap).rotateX(-Math.PI/2),K.floor)
  const disc=mesh(bed,new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),K.disc,0,1.5,0)
  disc.scale.set(min(2*w,JUMP.gap)*1.25,1,min(2*w,JUMP.gap)*1.25)
  pits.push(disc)
 }
 function inst(f,x,y,z,width,height,depth,color,angle=0){
  let q=f.q.clone().multiply(new T.Quaternion().setFromAxisAngle(V(0,0,1),angle))
  instances.push([new T.Matrix4().compose(f.point(x,y,z),q,V(width,height,depth)),color])
 }
 if(c.items){
  // One texture per power, shared across all 18 track placements.
  const plates=new Map()
  for(const item of c.items){
   const f=frame(item.s),x=item.x,color={EMP:0xff61ce,Hyperdrive:0xffbf50,Aegis:0x56fff6,Seeker:0xff8a5c,Mine:0xc8ff62}[item.kind]
   const core=place(new T.Group(),f,x,3.3);world.add(core)
   let plate=plates.get(item.kind)
   if(!plate){
    const emblem=texture(128,128,d=>platform.wormhole.display.drawInsignia(d,item.kind))
    plate={geometry:new T.PlaneGeometry(6.4,6.4),rim:new T.TorusGeometry(3.65,.17,6,40,5.48),
     trim:lit(color),material:new T.MeshBasicMaterial({map:emblem,transparent:true,depthWrite:false,side:T.DoubleSide})}
    plates.set(item.kind,plate)
   }
   mesh(core,plate.rim,plate.trim)
   const icon=place(mesh(world,plate.geometry,plate.material),f,x,3.3)
   pods.push({core,icon,s:item.s})
   for(const sign of [-1,1]){
    inst(f,x+sign*6,.12,0,.4,.24,19,color)

   }
  }
  yield 'pods'
  // Ribbed transit galleries with recessed light strips and service panels.
  for(let bay=0;bay<6;bay++)for(let row=0;row<18;row++){
   const f=frame(c.length*(.065+bay*.16)+row*17),lit=row%3===0
   const lamp=bay%2?0xff8061:0x65ebff
   for(const side of [-1,1]){
    inst(f,side*(w+3),10,0,4,23,16,0x344465)
    inst(f,side*w,10,0,.7,lit?16:1,lit?2:17,lamp)
    inst(f,side*(w-5),25,0,18,3,16,0x4b6075,side*-.75)
    inst(f,side*(w-13),30,0,2,1,16,lamp)
   }
   if(lit)inst(f,0,32,0,2*w,3,4,0x597086)
  }
  yield 'galleries'
 }
 for(let s=0;s<c.length;s+=42){
  if(s%840===0)yield 'trackside'
  let f=frame(s)
  if(abs(c.at(s+72).k)>.18){
   let side=-Math.sign(c.at(s+72).k)
   for(let sign of [-1,1])inst(f,(w+1)*side,8+sign*1.25,0,4,.88,1.2,0xffd22b,side*sign*.74)
  }
  for(let k of [-1,1]){
   if(g.wormhole){
    emitter(f,w,k,s,inst)
    if(dressed&&s%84===42&&!gaps.some(([lip,far])=>s>lip-130&&s<far+50)){trackside(f,w,k,s,id,inst);gantries++}
   }
   else{
    inst(f,(w+.7)*k,2,0,1.8,5,3,0x647892)
    inst(f,w*k,4.6,0,1.8,.65,3,k>0?0xff3093:cyan)
   }
   if(!g.wormhole&&s%168===0){
    inst(f,(w+6)*k,9,0,2,24,4,0x475570,-k*.26)
    inst(f,(w+6)*k,9,-2.1,1,23,.3,cyan,-k*.26)
    inst(f,(w+6)*k,9,2.1,1,23,.3,cyan,-k*.26)
   }
  }
  // Nothing overhead on the approach to a jump-well.
  const jumpAhead=g.wormhole&&c.zones.some(z=>z.kind==='jumpwell'&&s>z.s-560&&s<z.s+JUMP.gap+80)
  if(g.wormhole){if(s%504===0&&!jumpAhead)arch(f,w,s,id,inst)}
  else if(s%504===0||id===2&&s%210===0)station(f,w,s,id,inst)
  else if(id===1&&s<c.length*.2){
   inst(f,0,21,0,w*2+20,2,5,0x465d83);inst(f,0,20,2.6,w*2,.7,.2,themes[id])
  }
 }
 if(g.wormhole){
  // The energy barrier: one translucent ribbon a side above the wall, between the emitter
  // posts, pulsing in the direction of travel and broken where a hazard is near.
  const map=texture(64,64,d=>{
   const fade=d.createLinearGradient(0,0,0,64);fade.addColorStop(0,'#ffffff');fade.addColorStop(.18,'#8a8a8a');fade.addColorStop(.75,'#3a3a3a');fade.addColorStop(1,'#d0d0d0')
   d.fillStyle=fade;d.fillRect(0,0,64,64)
   d.fillStyle='#000000aa';for(let x=0;x<64;x+=16)d.fillRect(x,0,2,64)
   d.fillStyle='#ffffff';d.fillRect(0,30,40,2)
  })
  map.wrapS=T.RepeatWrapping;barrier=map
  const hazards=c.zones.filter(z=>['well','jumpwell','meteor','beam'].includes(z.kind)),from=(c.start||0)-800,to=c.length+700
  for(const k of [-1,1]){
   const at=[],uv=[],tint=[],index=[]
   for(let s=from,n=0;s<=to;s+=14,n++){
    const f=frame(s),low=f.point((w+.6)*k,2.7),high=f.point((w+1.1)*k,6.1)
    const near=hazards.some(z=>abs(z.s-s)<150),lit=near?(n%5<2?0:.45):1
    at.push(low.x,low.y,low.z,high.x,high.y,high.z);uv.push(s/28,0,s/28,1);tint.push(lit,lit,lit,lit,lit,lit)
    if(n)index.push(n*2-2,n*2-1,n*2,n*2-1,n*2+1,n*2)
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(at,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(tint,3));geo.setIndex(index)
   const field=mesh(world,geo,new T.MeshBasicMaterial({map,color:k>0?0xff3093:cyan,vertexColors:true,transparent:true,opacity:.5,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false}))
   field.frustumCulled=false;field.renderOrder=3
   yield 'barrier'
  }
 }
 if(id===0)gateway(c,w,inst)
 yield 'gateway'
 if(id===2||id===7){
  // Deep-space observatories spanning the inside of each long bank.
  for(const u of [.052,.298,.587,.864]){
    const start=c.length*u
    for(let j=0;j<6;j++){
      const f=frame(start+j*30),rad=w+6
      place(hoop(world,rad,j%5?1.3:2.2,rail),f,0,0)
      place(hoop(world,rad-1.29,.2,lit(j%5?0xff8348:0xffe1a1)),f,0,0)
      for(let k=0;k<12;k++){
       let a=k*TAU/12
       inst(f,cos(a)*(rad+2),sin(a)*(rad+2),0,4,4,13,0x36435a,a)
      }
    }
  }
 }
 if(id===0||id===1||id===4||id===6){
  let a=floor(n*(id===0?.195:.08)),b=floor(n*(id===0?.263:.2)),tiles=tunnelWall(id)
  for(let j=a;j<b;j+=5){
   const f=frame(frames[j].s)
   for(let k of [-1,1]){
    inst(f,(w+1)*k,8,0,.75,11,1.6,themes[id],k*.3)
    inst(f,w*.58*k,21,0,.65,12,2,j%2?white:cyan,k*.96)
   }
  }
  for(let i=0;i<12;i++){
   let p=i*Math.PI/12,q=(i+1)*Math.PI/12
   strip((w+3)*cos(p),3+24*sin(p),(w+3)*cos(q),3+24*sin(q),tiles,a,b)
  }
 }
 yield 'tunnels'
 for(let i=0;i<16;i++)inst(firstFrame(),(i-7.5)*w/8,.1,0,w/8,.1,2,i%2?white:dark)
 function firstFrame(){return frame(0)}
 if(g.wormhole){
  // The exit (directive V2.0 G-7, first version): a gate across the line with the far mouth of
  // the wormhole behind it, seen from well before the last 300 m.
  const line=frame(c.length-1),ringMat=lit(white),edge=lit(cyan)
  place(hoop(world,w+7,1.1,ringMat,0,0,0),line,0,4)
  place(hoop(world,w+10,.5,edge,0,0,0),line,0,4)
  for(const side of [-1,1])place(box(world,edge,0,0,0,1.6,26,1.6),line,side*(w+7),11)
  for(let k=1;k<=6;k++)place(hoop(world,w+7+k*6,.35,lit(k%2?cyan:0xb98cff),0,0,0),frame(c.length+k*85),0,4+k*2)
  const mouth=place(mesh(world,new T.CircleGeometry(w*5,48),new T.MeshBasicMaterial({color:0xeafcff,transparent:true,opacity:.94,side:T.DoubleSide,fog:false})),frame(c.length+600),0,22)
  glow(mouth,0,0,0,w*22,0x9ad8ff).material.opacity=.75
  for(let back=60;back<=300;back+=60)for(const side of [-1,1])place(box(world,edge,0,0,0,.5,.12,9),frame(c.length-back),side*(w-3),.2)
 }
 yield 'finish gate'
 let crust
 for(let z of c.zones){
  yield 'zone'
  let f=frame(z.s),color={pad:0xffba25,heal:0x27ff95,danger:0xff1843,ice:white,warp:0xbb56ff,jump:0x69acff,beam:0xff1228,gate:cyan}[z.kind]
  if(z.kind==='well'){
   wellLens.add(z,f.point(z.x,5))
  }else if(z.kind==='meteor'){
   crust??=meteorCrust()
   const rock=place(mesh(world,crust.geo,crust.mat),f,z.x,4)
   rock.rotateZ(.45);rock.rotateY(z.s*.3)
   glow(rock,0,0,0,28,0xff4912).material.opacity=.44
  }else if(z.kind==='beam'&&g.wormhole){
   for(let k=0;k<3;k++){
    const m=place(mesh(world,new T.CylinderGeometry(.58,.58,42,10),lit(k===1?white:0xff207b)),f,z.x+(k-1)*6,15)
    beams.push(m)
   }
  }else if(z.kind==='jumpwell'){
   // A jump-well (directive V2.0 G-2, G-6): boost chevrons on the charging strip, a ramp up to a
   // lit lip, an open shaft under the gap with the singularity at the bottom, and a landing bar.
   const amber=0xffb11f,chevron=lit(amber),lip=lit(white)
   for(let back=JUMP.charge[1];back<=JUMP.charge[0];back+=34){
    const a=frame(z.s-back)
    for(const side of [-1,1]){const m=place(box(world,chevron,0,0,0,w*.42,.1,2.2),a,side*w*.2,.2);m.rotateY(-side*.5)}
   }
   jumpWell(z)
   place(box(world,lip,0,0,0,w*2,.5,1.2),frame(z.s-.6),0,RAMP.rise+.1)
   place(box(world,lip,0,0,0,w*2,.3,1.2),frame(z.s+JUMP.gap+.6),0,.3)
   // The singularity sweeps the sky on the approach, as before, and then settles down the shaft,
   // small enough to sit between its walls.
   wellLens.add({...z,s:z.s+JUMP.gap*.5,b:min(z.b,w)*.2},frame(z.s+JUMP.gap*.5).point(0,-RAMP.depth+18))
  }else if(['warp','gate'].includes(z.kind)){
   place(hoop(world,w+2,.6,lit(color),0,0,0),f,0,2)
   if(z.kind==='warp')for(let j=1;j<=10;j++)place(hoop(world,w+1,.25,lit(j%2?cyan:color)),frame(z.s+j*7),0,2)
  }else{
   for(let j=0;j<4;j++){
    let a=frame(z.s-j*5)
    for(let side of [-1,1]){
     let m=place(box(world,lit(color),0,0,0,z.b,.12,1.8),a,z.x+side*z.b*.46,.21)
     m.rotateY(-side*.32)
    }
   }
   if(['danger','beam'].includes(z.kind)){
    let m=place(box(world,lit(color),0,0,0,15,2.6,1),f,z.x,1.42);if(z.kind==='beam')beams.push(m)
   }
  }
 }
 yield 'zone'
 let land=!platform?.wormhole&&(id===3||id===5)
 // Reject scenery whose bounding volume would cover the racing corridor.
 function clear(v,radius){
  for(let j=0;j<2048;j+=4)if(v.distanceToSquared(c.points[j])<(radius+w+36)**2)return false
  return true
 }
 let count=(land?420:260)*[.42,.82,1.45,2][quality]|0
 let rocks=new T.InstancedMesh(land?formation(id===5):new T.IcosahedronGeometry(1,quality<2?0:1),solid(land?0xffffff:0x526183,.15,id===3?.94:.35),count)
 rocks.material.vertexColors=land
 for(let i=0;i<count;i++){
  if(i%32===0)yield 'rocks'
  let f=frame(rng()*c.length),side=rng()<.5?-1:1,h=70+rng()*480,x=(180+rng()*850)*side
  if((id===1||id===4||id===0||id===7)&&i%5===0){
   let tall=id===1?h:100+rng()*100
   if(clear(f.point(x,-85),tall*.52+32)){inst(f,x,-85,0,56,tall,52,0x283956)
   for(let j=0;j<5;j++)inst(f,x,-85+tall*(j/5-.43),0,57,2,53,j%3?themes[id]:cyan)}
  }
  let size=land?min(abs(x)*.42,h*.5):3+rng()*(id===0||id===1?6:28)
  let pos=f.point(x,land?-125:rng()*640-320)
  if(!clear(pos,land?Math.hypot(size,h/2):size))pos.y-=2000
  let orientation=f.q
  if(land){
   orientation=new T.Quaternion().setFromAxisAngle(V(0,1,0),rng()*TAU)
   rocks.setColorAt(i,new T.Color().setScalar(.48+.48*rng()))
  }
  rocks.setMatrixAt(i,new T.Matrix4().compose(pos,orientation,V(size,land?h:size,land?size*(.45+.55*rng()):size)))
 }
 world.add(rocks)
 yield 'rocks'
 districts.length=0; sprayWake=null;wash=null
 if(g.wormhole){
  const globe=mesh(world,new T.SphereGeometry(4350,64,36),quality?platform.orbitalWorld(id+1):platform.atmosphere(id%2?0xa36cff:0x2d88ef,false))
  if(!ring){
   const start=frame(40)
   orb.userData.offset=start.f.clone().multiplyScalar(3900).addScaledVector(start.r,-740)
   orb.userData.offset.y=1430
  }
  globe.material.fog=false;globe.position.set(0,-6650,0)
  for(let i=0;i<38;i++){
   const f=frame(i*c.length/38),x=(i%2?-1:1)*(w+52)
   inst(f,x,0,0,4,76,6,0x475276)
   for(let y of [-30,30])inst(f,x,y,0,5,3,8,i%3?cyan:0xff7947)
  }
  wash=slipLights();if(quality>0)sprayWake=ionMist()
  scene.fog=new T.FogExp2(0x0e1739,quality===0?.0016:.00084)
 }
 yield 'horizon'
 if(!g.wormhole&&[0,1,4,7].includes(id))architecture(id,w,c,inst,clear,rng)
 // Keep instance bounds local so distant districts and the rear half of the circuit can be culled.
 const blocks=new Map(),blockGeo=new T.BoxGeometry(),blockPaint=new T.MeshBasicMaterial()
 const envelope=platform?new T.MeshLambertMaterial({map:servicePanel()}):blockPaint
 for(const item of instances){
   const e=item[0].elements,col=item[1],litPanel=Math.max(col>>16,(col>>8)&255,col&255)>159
   const key=(floor(e[12]/800)+32*floor(e[14]/800))*2+Number(litPanel)
   if(!blocks.has(key))blocks.set(key,[])
   blocks.get(key).push(item)
 }
 for(const [id,group] of blocks){
   const batch=new T.InstancedMesh(blockGeo,id%2?blockPaint:envelope,group.length)
   group.forEach(([m,col],i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,new T.Color(col))})
   batch.computeBoundingSphere();world.add(batch)
   if(g.wormhole)districts.push(batch)
   yield 'blocks'
 }
 const streaks=[]
 for(let i=0;i<32*(quality+1);i++){
  let a=rng()*TAU,r=5+rng()*13,z=-rng()*90
  streaks.push(r*cos(a),r*sin(a),z,r*cos(a),r*sin(a),z-2-rng()*5)
 }
 trail=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(streaks,3)),new T.LineBasicMaterial({color:cyan,transparent:true,opacity:g.wormhole?.14:.38,depthWrite:false,blending:T.AdditiveBlending}))
 world.add(trail)
 shadows=g.cars.map(skid)
 craft=[]
 for(const p of g.cars){yield 'ship';craft.push(ship(p.ship,p.i===me))}
 yield 'ship'
 // What was built, for a test to read.
 if(renderer.domElement.dataset)renderer.domElement.dataset.kit='ramps '+gaps.length+' gantries '+gantries
 traffic=cityMotion(id,c,w)
 paths=[contrails(),contrails()];sparks=feedbackFX()
 if(playback?.length){ghost=ship(selected,false);ghost.traverse(o=>{if(o.material){o.material.transparent=true;o.material.opacity=.27;o.material.depthWrite=false}})}
}
// Height above the deck: an arc while airborne, and a drop into the hole during a fall.
function lift(p){
 if(p.fall){const k=clamp((game.t-p.fall.at)/(p.fall.until-p.fall.at),0,1);return -1.2*k-44*k*k}
 const air=p.air||.94
 return p.jump>game.t?(air>1?19:13)*sin(Math.PI*(p.jump-game.t)/air):0
}
// A desktop-class window (wide, with a mouse) races through a wider lens (directive J-3): `extra`
// degrees more, up and down. The lens across is then held inside `across` degrees, so an
// ultrawide picture is more track to either side and never a stretched one (without this a 32:9
// window at speed passed 140 degrees). A phone, in either orientation, is given back what it asked.
const WIDE={extra:7,across:126},finePointer=typeof matchMedia==='function'?matchMedia('(pointer:fine)'):null
function wideLens(wanted,aspect,fine=!!finePointer?.matches,width=innerWidth,height=innerHeight){
 if(!fine||width<960||height<540||aspect<1.3)return wanted
 return min(wanted+WIDE.extra,2*Math.atan(Math.tan(WIDE.across*Math.PI/360)/aspect)*180/Math.PI)
}
// Screen shake is the flight's setting (Off / Reduced / Full in abyss.settings.v1; SheeT
// src/settings.js, and seam.js shakeScale for the multipliers). In the game's race it scales the
// camera's kicks: the rattle while the ship reels from a hit and the lens punch of a boost. Read
// again whenever the store changes, as the sound's levels are (state.js). The standalone game has
// no such setting and keeps all of both.
const SHAKE={off:0,reduced:.4,full:1}
let shakeGain=null
function shakeScale(){
 if(shakeGain===null){
  shakeGain=1
  if(platform?.wormhole)try{
   const level=JSON.parse(localStorage.getItem('abyss.settings.v1')||'{}')?.shake
   if(typeof level==='string'&&Object.hasOwn(SHAKE,level))shakeGain=SHAKE[level]
  }catch{}
  // For whoever shows or checks it: the share in force (racing.ts keeps the field).
  if(platform?.wormhole)platform.wormhole.shake=shakeGain
 }
 return shakeGain
}
if(platform?.wormhole&&typeof window!=='undefined'&&typeof window.addEventListener==='function')window.addEventListener('storage',e=>{if(e.key===null||e.key==='abyss.settings.v1'){shakeGain=null;shakeScale()}})
function render(t){
 // The game's race is still being assembled and warmed behind the tunnel (raise, above).
 if(building)return
 if(show){
  rotor.rotation.z=cfg.calm?0:t*.28
  thrustFX(show,0,previewUntil>t,0,t)
  show.rotation.y=spin-1.02+(cfg.calm?0:.24*sin(t*.46));show.position.y=cfg.calm?0:.13*sin(t*1.8)
  camera.up.set(0,1,0);camera.fov=43
  let narrow=innerWidth<=720&&innerHeight>innerWidth,dist=narrow?max(15,11/camera.aspect):max(13,21/camera.aspect)
  camera.position.set(0,dist*.35,dist);camera.lookAt(narrow?0:-dist*camera.aspect*.154,narrow?-dist*.208:0,0)
 }else{
  // Smooth the server's two-pilot snapshots in render space only.
  let cars=game.cars
  if(platform?.wormhole?.ships&&game.t){
   cars=cars.map((a,i)=>{
    const pose=craft[i].userData.sample??={s:a.s,x:a.x}
    const blend=1-Math.exp(-16*cameraDt)
    pose.s+=blend*(a.s-pose.s+a.v*.056)
    pose.x+=blend*(a.x-pose.x)
    return {...a,s:pose.s,x:pose.x}
   })
  }
  let p=cars[watch],f=frame(p.s),reduced=cfg.calm
  if(barrier&&!reduced)barrier.offset.x=-t*.8
  cars.forEach((a,i)=>{
   // A falling ship is carried out over the gap as it drops and winds in toward the middle of the
   // hole: a spiral that opens and closes again (a straight drop under reduced motion).
   const sink=a.fall?clamp((game.t-a.fall.at)/(a.fall.until-a.fall.at),0,1):0
   let b=craft[i],pose=frame(a.s+(sink?sink**.8*JUMP.gap*.44:0)),ground=deck(a.s)
   let shadow=shadows[i];shadow.visible=!a.out
   shadow.position.copy(pose.point(a.x,.115+ground));shadow.quaternion.copy(pose.q);shadow.rotateX(-Math.PI/2)
   const up=max(0,lift(a));shadow.visible=shadow.visible&&!a.fall&&!overGap(a.s)
   shadow.material.opacity=.92/(1+up*.47)
   shadow.scale.setScalar(.79+up*.12)
   b.visible=!a.out&&!(cam===3&&watch===i)&&(i===watch||pose.o.distanceToSquared(f.o)<900**2)
   if(a.fall){
    const k=sink,ease=k*k*(3-2*k),wide=reduced?0:min(game.c.w-3,8.5)*4*k*(1-k),turn=10*k**1.5
    b.position.copy(pose.point(a.x*(1-ease)+wide*cos(turn),1.58+ground*(1-k)+lift(a),wide*sin(turn)));b.quaternion.copy(pose.q)
    b.rotateX(-.9*k);if(!reduced){b.rotateY(-turn);b.rotateZ(.9*sin(Math.PI*k))}
    b.scale.setScalar(1-.62*k)
   }else{
    b.position.copy(pose.point(a.x,1.58+ground+lift(a)+.085*sin(t*6+i)));b.quaternion.copy(pose.q);b.rotateZ(-a.dx*.009);b.rotateY(-a.dx*.002)
    // Nose up on the ramp.
    if(ground&&!(a.jump>game.t))b.rotateX(Math.atan2(deck(a.s+2)-deck(a.s-2),4))
    if(b.scale.x!==1)b.scale.setScalar(1)
   }
   thrustFX(b,a.v,a.fire,i===me?max(lastInput[2]||0,abs(lastInput[4]||0)):0,t)
  })
  // Beyond three optical depths the towers disappear into the fog.
  // Skip those batches without shortening the far plane of the sky.
  if(game.wormhole)for(const group of districts){
   const bounds=group.boundingSphere
   group.visible=bounds.center.distanceToSquared(f.o)<(bounds.radius+3/scene.fog.density)**2
  }
  for(let i=0;i<pods.length;i++){
   const {core,icon,s}=pods[i]
   // A pod just taken is gone from the track until it returns.
   core.visible=icon.visible=s>p.s-5&&s<p.s+860&&!(game.taken?.[i]>game.t)
   if(core.visible&&!reduced)core.rotateZ(cameraDt*1.6)
  }
  if(game.wormhole)ordnanceArt(p,cameraDt,reduced)
  if(sprayWake)sprayWake(p,t)
  if(wash)wash(p,reduced?0:t)
  traffic(game.t);paths[0](p,-1);paths[1](p,1);sparks(p)
  if(ghost){let a=playback[floor(game.t*10)];ghost.visible=!!a;if(a){let b=frame(a[0]);ghost.position.copy(b.point(a[1],1.62));ghost.quaternion.copy(b.q)}}
  let [dist,y]=[[11.9,4.65],[10,4.2],[20,9],[0,2.5],[19,6]][cam]
  let intro=cfg.calm||online||cam!==0?0:clamp((count-.65)/2.35,0,1)
  if(game.wormhole&&cam===0){
   const speed=clamp((p.v-130)/220,0,1)
   dist=(camera.aspect<.9?14.8:12.9)+speed*.85;y=(camera.aspect<.9?5.68:4.93)-speed*.32
  }
  dist+=intro*18;y+=intro*8
  let back=frame(p.s-dist),aim=frame(p.s+clamp(26+p.v*.058,26,51))
  // The camera rides the ramp behind the ship, and looks along it.
  const rise=p.fall?deck(p.s):deck(p.s-dist),ahead=p.fall?deck(p.s):deck(p.s)
  camera.position.copy(back.point(clamp(p.x+intro*7+(cam===4?6:0)-clamp(p.dx*.046,-1.6,1.6),2-game.c.w,game.c.w-2),y+rise+(p.fall?0:lift(p)*.63)+(p.immune>.4&&!reduced?.1*shakeScale()*sin(t*78):0)))
  camera.up.copy(f.up)
  const look=aim.point(p.x*.94+clamp(p.dx*.07,-2,2),(cam===3?2.3:game.wormhole&&cam===0?3.1:1.05)+ahead)
  // The fall (directive G-6): the picture is pulled toward the hole. The camera goes to the lip,
  // tips over it and turns with the ship's spiral; the lens opens. Reduced motion keeps the tip
  // (it is what shows where the ship went) and drops the turn and the lens.
  let pull=0
  if(p.fall){
   const k=clamp((game.t-p.fall.at)/(p.fall.until-p.fall.at),0,1),ease=k*k*(3-2*k)
   pull=reduced?0:k
   camera.position.lerp(frame(p.s-5+16*ease).point(p.fall.x*.4,rise+5+6*ease),ease)
   look.lerp(frame(p.s+JUMP.gap*(.2+.3*ease)).point(0,-18-40*ease),min(1,ease*1.5))
  }
  camera.lookAt(look)
  if(pull)camera.rotateZ(-1.25*pull*pull)
  else if(game.wormhole&&!reduced&&cam===0)camera.rotateZ(clamp(p.dx*.0015,-.06,.06))
  camera.fov+=(wideLens((cam===2?75:60)+max(0,.85-camera.aspect)*59+(reduced?0:p.v*.036+(p.fire?9*shakeScale():0)),camera.aspect)+pull*20-camera.fov)*(1-Math.exp(-10*cameraDt))
  if(!reduced)for(const disc of pits)disc.rotation.y=t*.55
  if(spans)spans(p.s)
  if(wellLens)wellLens.update(camera,p.s,game.t,reduced)
  trail.visible=(p.fire||p.v>223)&&!reduced
  trail.material.opacity=clamp((p.v-190)/510,.05,.36);trail.quaternion.copy(camera.quaternion);trail.position.copy(camera.position);trail.translateZ((p.s*.52)%19)
  if(game.c.id===6&&sky.material.map)sky.material.color.lerp(new T.Color([0x958bc5,0x69d3ff,0xff848c,0xde87ff][floor(p.zone/5)%4]),.035)
  if(game.c.id===6&&sky.material.uniforms)sky.material.uniforms.tint.value.setHex(themes[[6,0,2,1][floor(p.zone/5)%4]])
  if(game.c.id===7&&p.lap===game.laps-1)ring.rotation.y=.24+.18*sin(t*.6)
  for(let b of beams)b.visible=sin(game.t*2)>0
  if(!ring)orb.position.copy(camera.position).add(orb.userData.offset||V(1200,1030,-4170))
  orb.rotation.y=t*.008
 }
 sky.position.copy(camera.position);stars.position.copy(camera.position)
 if(ring?.material.uniforms)ring.material.uniforms.time.value=t
 camera.updateProjectionMatrix()
 // Behind the tunnel, before the race reports ready: draw every object once, hidden or far, so each
 // program and buffer exists before the count. Nothing is then built on first use (directive 5.2).
 // The sliced warm-up (warmParts) has normally done this already, a few objects at a time.
 const warming=typeof arming!=='undefined'&&arming&&platform?.wormhole&&world&&sweep
 let held
 if(warming){held=[];world.traverse(o=>{held.push(o,o.visible,o.frustumCulled);o.visible=true;o.frustumCulled=false})}
 if(platform?.lens)platform.lens.draw(scene,camera,quality,cfg.calm,show?'bay':'race'+game.c.id+'-'+cam)
 else renderer.render(scene,camera)
 if(held)for(let i=0;i<held.length;i+=3){held[i].visible=held[i+1];held[i].frustumCulled=held[i+2]}
}
