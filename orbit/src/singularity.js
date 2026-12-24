// Shared with Ondapulse-/orbit/src/singularity.js. A unit is the capture
// radius. The field is a polar mesh with inverse, point-lens UVs: a source
// has two images which join into an Einstein ring as alignment approaches.
// Only transforms and texture offsets change between frames. No scene copy,
// post-processing buffer or per-frame texture upload on mobile GPUs.
const tau=Math.PI*2;
const unit=x=>Math.min(1,Math.max(0,x));
const smooth=x=>{x=unit(x);return x*x*(3-2*x);};
export const lensSource=r=>r-3.8/r;

export function transit(u,side=1,calm=false) {
 const phase=calm?.22:unit(u);
 const tilt=smooth((phase-.1)/.45)-smooth((phase-.62)/.36);
 return {
  light:side*(.56-phase)*15, rise:.53+.15*Math.cos(phase*tau),
  angle:side*(.12-.45*tilt-.12*phase), inclination:.57-.49*tilt,
  intensity:calm?.64:smooth(u*8)*smooth((1-u)*8)
 };
}

function surface(size){
 const c=document.createElement('canvas');
 c.width=c.height=size;
 return c.getContext('2d');
}
function glow(g,r,stops){
 const gradient=g.createRadialGradient(0,0,0,0,0,r);
 for(const [stop,color] of stops)gradient.addColorStop(stop,color);
 g.fillStyle=gradient;g.fillRect(-r,-r,2*r,2*r);
}
function seeded(){
 let seed=4139;
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}

let stream,source,shadow,polar;
export function jetImage(){
 if(polar)return polar;
 const g=surface(256);
 g.translate(128,128);
 for(const sign of [1,-1]){
  g.save();g.scale(1,sign);
  for(const [width,color] of [[35,'#3069db63'],[13,'#55acff77'],[3,'#e6faffbb']]){
   const beam=g.createLinearGradient(0,28,0,128);
   beam.addColorStop(0,color);beam.addColorStop(1,'#4e83ea00');
   g.fillStyle=beam;g.beginPath();
   g.moveTo(-1,24);g.lineTo(-width,128);g.lineTo(width,128);g.lineTo(1,24);g.fill();
  }
  g.restore();
 }
 return polar=g.canvas;
}
// Differential rotation is carried by two layers of spiral gas at different
// orbital rates. The inner filaments are much hotter than the outer dust.
export function diskImage(){
 if(stream)return stream;
 const g=surface(768),rand=seeded();
 g.translate(384,384);
 glow(g,384,[[0,'#b0deff00'],[.2,'#a7d9ff55'],[.35,'#627eea9c'],[.65,'#314bbd4d'],[1,'#243ca400']]);
 g.globalCompositeOperation='lighter';g.lineCap='round';
 const palette=['#303f9d','#456bd3','#6d9cec','#b3dfff','#edf7ff'];
 for(let i=0;i<3600;i++){
  const a=rand()*tau,t=rand(),r=78+t*288;
  const phase=3*a+17*Math.log(r/80);
  const cloud=.5+.23*Math.cos(phase)+.2*Math.cos(phase*2.3+a)+.07*Math.cos(a*17);
  const width=rand()**3;
  g.lineWidth=.68+width*8;
  g.strokeStyle=palette[Math.floor(unit(.85-t+.35*rand())*4)];
  g.globalAlpha=(1-t)**1.35*(.04+.42*cloud)*(.36+.64*(1-width));
  const length=.06+rand()**2*.89;
  g.beginPath();
  for(let j=0;j<=9;j++){
   const p=length*j/9,angle=a+p;
   const d=r*(1-.155*p)+Math.sin(angle*9+t*41)*1.7;
   g.lineTo(Math.cos(angle)*d,Math.sin(angle)*d);
  }
  g.stroke();
 }
 return stream=g.canvas;
}
export function sunImage(){
 if(source)return source;
 const g=surface(768),rand=seeded();
 g.translate(384,384);
 // The same starfield is sampled on both sides of the critical curve.
 for(let i=0;i<2050;i++){
  const x=rand()*768-384,y=rand()*768-384,w=.35+rand()**5*1.65;
  g.fillStyle=i%4?'#c0daff':'#fff3da';g.globalAlpha=.2+.75*rand();
  g.fillRect(x,y,w,w*.85);
 }
 g.globalAlpha=1;
 glow(g,230,[[0,'#fffbf3'],[.163,'#fffaf0'],[.19,'#fff1ddfd'],[.201,'#ffe4bcbf'],[.29,'#ffc98271'],[.48,'#ffb56534'],[.74,'#ffaf6015'],[1,'#ffbb7700']]);
 g.scale(1,.045);glow(g,170,[[0,'#ffffffaa'],[1,'#ffeaca00']]);
 return source=g.canvas;
}
export function horizonImage(){
 if(shadow)return shadow;
 const g=surface(512);
 g.translate(256,256);
 glow(g,256,[[0,'#000008'],[.43,'#01020b'],[.487,'#040822'],[.496,'#456dca'],[.5,'#f3fdff'],[.509,'#91c9ffef'],[.525,'#6ba9ff90'],[.58,'#4471e344'],[.76,'#345bda0e'],[1,'#13207200']]);
 return shadow=g.canvas;
}

function fieldGeometry(T){
 const geo=new T.RingGeometry(.96,7.6,112,60);
 const {position,uv}=geo.attributes,rgba=[];
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i),r=Math.hypot(x,y);
  const k=lensSource(r)/(18*r);
  uv.setXY(i,.5+x*k,.5+y*k);
  rgba.push(1,1,1,(1-smooth((r-5.2)/2.4))*.87);
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
 return geo;
}

export function blackHole(T){
 const root=new T.Group();
 const texture=image=>{
  const map=new T.CanvasTexture(image);
  map.colorSpace=T.SRGBColorSpace;map.center.set(.5,.5);
  return map;
 };
 const layer=(geo,map,order,extra={})=>{
  const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,fog:false,...extra});
  const mesh=new T.Mesh(geo,material);
  mesh.renderOrder=order;root.add(mesh);
  return mesh;
 };
 const sky=texture(sunImage());
 sky.wrapS=sky.wrapT=T.RepeatWrapping;
 const light=layer(fieldGeometry(T),sky,-5,{vertexColors:true});
 const jet=layer(new T.PlaneGeometry(7,7),texture(jetImage()),-4,{blending:T.AdditiveBlending});
 const disc=texture(diskImage());
 const gas=new T.RingGeometry(1.06,4.65,112,1);
 const far=layer(gas,disc,-4);
 const shade=layer(new T.PlaneGeometry(4,4),texture(horizonImage()),-3);
 // A second image of the far side wraps up around the shadow. Map a
 // semi-annulus to a compressed series of arcs over the photon rim.
 const arch=new T.RingGeometry(1,4.65,96,14,0,Math.PI);
 const pos=arch.attributes.position;
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),r=Math.hypot(x,y);
  pos.setXYZ(i,x*(.51+.49/r),y*(.18+.82/r),0);
 }
 const echo=layer(arch,disc,-2,{blending:T.AdditiveBlending});
 const hot=layer(new T.RingGeometry(1,4.65,112,1,Math.PI,Math.PI),texture(stream),-1,{blending:T.AdditiveBlending});
 const spin=hot.material.map;
 return {root,update(u,side,time,calm=false,dust=smooth((1-u)*10)){
  const view=transit(u,side,calm);
  const t=calm?0:time;
  sky.offset.set(-view.light/18,-view.rise/18);
  light.material.opacity=view.intensity*dust;
  const glow=dust*smooth(u*10);
  far.material.opacity=glow;
  jet.material.opacity=glow*(.46-.4*view.inclination);
  jet.rotation.z=view.angle;
  shade.material.opacity=1;
  disc.rotation=-t*.68;
  spin.rotation=-t*1.42-1.7;
  for(const sheet of [hot,far]){
   sheet.rotation.z=view.angle;
   sheet.scale.y=view.inclination;
  }
  echo.rotation.z=view.angle;
  echo.material.opacity=glow*(.56-.52*view.inclination);
  hot.material.opacity=glow*(.19+.16*(1-view.inclination));
 }};
}

// Derive the light transit from the same center that applies gravity.
// The Warden has a separate, combat-driven path and turns in place.
export function flightPass(core,width,time){
 const side=core.side||1;
 const span=width+(core.sweep?270:core.radius*2.6);
 return core.side ? .5-side*(core.x-width*.5)/span : .5-.41*Math.cos(time*.72);
}
