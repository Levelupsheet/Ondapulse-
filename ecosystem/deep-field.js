import * as THREE from './three.module.min.js';

// One fixed canvas behind the whole hub. The station above keeps its own canvas; this one
// carries the page below it: a star field with real depth that the visitor travels through
// while scrolling, drifting rock, and a 3D set piece for each `.scene-slot` in the page.
// Nothing here is interactive or announced: every control and every fact stays in the HTML.
const TAU=Math.PI*2;
function seeded(seed){return()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);}

const starVertex=`attribute vec3 tint;attribute vec2 extra;
 uniform float travel,rise,clock,pixelRatio,depth,height;varying vec3 vTint;varying float vAlpha;
 void main(){
  vec3 p=position;
  // Wrap along the line of travel and vertically, so the field never runs out.
  p.z=mod(p.z+travel*extra.y,depth)-depth;
  p.y=mod(p.y+rise*extra.y+height*.5,height)-height*.5;
  vec4 mv=modelViewMatrix*vec4(p,1.);
  float near=smoothstep(-depth,-depth*.72,mv.z)*(1.-smoothstep(-9.,-1.5,mv.z));
  vTint=tint;
  vAlpha=near*(.62+.38*sin(clock*(1.+extra.x*2.)+extra.x*60.));
  gl_PointSize=clamp((1.1+extra.x*2.6)*pixelRatio*34./-mv.z,1.,5.5*pixelRatio);
  gl_Position=projectionMatrix*mv;
 }`;
const starFragment=`varying vec3 vTint;varying float vAlpha;
 void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vTint,(1.-smoothstep(.08,.5,d))*vAlpha);}`;

function stars(){
 const random=seeded(4177),count=1500,position=[],tint=[],extra=[];
 const palette=[[1,.93,.82],[.78,.9,1],[1,.8,.62],[.82,.78,1]];
 for(let i=0;i<count;i++){
  position.push((random()-.5)*170,(random()-.5)*150,-random()*150);
  const c=palette[i%4],b=.55+random()*.45;
  tint.push(c[0]*b,c[1]*b,c[2]*b);
  extra.push(random(),.35+random()*.9);
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
 geometry.setAttribute('tint',new THREE.Float32BufferAttribute(tint,3));
 geometry.setAttribute('extra',new THREE.Float32BufferAttribute(extra,2));
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  uniforms:{travel:{value:0},rise:{value:0},clock:{value:0},pixelRatio:{value:1},depth:{value:150},height:{value:150}},
  vertexShader:starVertex,fragmentShader:starFragment});
 const points=new THREE.Points(geometry,material);
 points.frustumCulled=false;
 return points;
}

function glowTexture(stops){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(64,64,0,64,64,64);
 for(const [offset,color] of stops)gradient.addColorStop(offset,color);
 ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 return texture;
}
// Prebake a translucent dust lane at four scales. All clouds share this small
// texture, so the cost per frame is still just one texture sample per pixel.
function dustLane(){
 const canvas=document.createElement('canvas'),random=seeded(792);
 canvas.width=384;canvas.height=192;
 const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(384,192);
 const layers=[8,19,46,112].map(size=>{
  const stride=size*2+1;
  const grid=Float32Array.from({length:(size+1)*stride},()=>random()-.5);
  return (x,y)=>{
   const u=x*size*2,v=y*size,i=Math.floor(v)*stride+Math.floor(u);
   const a=u%1,b=v%1;
   return (grid[i]*(1-a)+grid[i+1]*a)*(1-b)+(grid[i+stride]*(1-a)+grid[i+stride+1]*a)*b;
  };
 });
 for(let i=0;i<pixels.data.length;i+=4){
  const u=(i/4%384)/384,v=Math.floor(i/1536)/192;
  const grain=layers[0](u,v)+.65*layers[1](u,v)+.34*layers[2](u,v)+.2*layers[3](u,v);
  const h=v-.52+.11*Math.sin(6*u)+.21*grain;
  const edge=Math.max(0,1-4*((u-.5)**2+(v-.5)**2));
  pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=255;
  pixels.data[i+3]=255*edge*edge*Math.exp(-h*h*26)*(.45+grain);
 }
 ctx.putImageData(pixels,0,0);
 return new THREE.CanvasTexture(canvas);
}
function nebulae(scene){
 const soft=glowTexture([[0,'rgba(255,255,255,.55)'],[.3,'rgba(255,255,255,.2)'],[.7,'rgba(255,255,255,.04)'],[1,'rgba(255,255,255,0)']]);
 const clouds=[],dust=dustLane();
 for(const [x,y,z,size,color,opacity] of [[-34,26,-120,90,0x8a5cff,.2],[42,-8,-135,110,0xff8f4a,.14],[-12,-44,-128,96,0x2fc6d8,.13],[30,52,-140,120,0xb86bd6,.11]]){
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:dust,color,opacity:opacity*1.45,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
  sprite.position.set(x,y,z);sprite.scale.set(size*1.85,size,1);sprite.material.rotation=x>0?.56:-.65;
  sprite.userData={y,opacity:sprite.material.opacity};
  scene.add(sprite);clouds.push(sprite);
 }
 return {soft,clouds};
}

// Crater bowls, raised rims and fracture ridges are baked into the mesh once.
// Keep the small belt instanced. Screen coverage is bounded at every depth.
function rocks(scene,mobile){
 const random=seeded(907);
 const geometry=new THREE.SphereGeometry(1,mobile?36:66,mobile?24:48);
 const v=geometry.attributes.position,albedo=[],p=new THREE.Vector3();
 const pits=Array.from({length:mobile?17:32},(_,i)=>{
  const y=random()*2-1,r=Math.sqrt(1-y*y),a=TAU*random();
  return {x:Math.cos(a)*r,y,z:Math.sin(a)*r,radius:i<4?.27+random()*.13:.055+random()*.14};
 });
 for(let i=0;i<v.count;i++){
  p.fromBufferAttribute(v,i).normalize();
  const {x,y,z}=p;
  const broad=Math.sin(3*x+2*y)*Math.sin(4*y-3*z)+.55*Math.cos(6*z+2*x);
  const ridge=Math.abs(Math.sin(9*x-7*z+Math.sin(y*9))*Math.sin(12*y+z*8));
  const grain=Math.sin(34*x+22*y)*Math.sin(39*z-13*x);
  let radius=.99+.106*broad+.065*ridge+.024*grain;
  let dust=.78+.19*ridge+.17*grain;
  for(const pit of pits){
   const d2=((x-pit.x)**2+(y-pit.y)**2+(z-pit.z)**2)/(pit.radius*pit.radius);
   if(d2>1.55)continue;
   const rim=Math.max(0,1-Math.abs(d2-.88)*2.4),bowl=Math.max(0,.86-d2);
   radius+=pit.radius*(.17*rim-.42*bowl);
   dust+=.19*rim-.48*bowl;
  }
  v.setXYZ(i,x*radius,y*radius,z*radius);
  albedo.push(.35*dust,.335*dust,.32*dust);
 }
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(albedo,3));
 geometry.computeVertexNormals();
 // Stitch duplicated UV meridian vertices so rotation never exposes a seam.
 const normals=geometry.attributes.normal,stride=geometry.parameters.widthSegments+1;
 for(let i=0;i<v.count;i+=stride){
  const n=p.fromBufferAttribute(normals,i).add(new THREE.Vector3().fromBufferAttribute(normals,i+stride-1)).normalize();
  normals.setXYZ(i,n.x,n.y,n.z);normals.setXYZ(i+stride-1,n.x,n.y,n.z);
 }
 const material=new THREE.ShaderMaterial({
  vertexColors:true,
  vertexShader:`
   varying vec3 normalV,stone,localP,eye;
   void main(){
    mat3 model=mat3(instanceMatrix);
    vec3 scale2=vec3(dot(model[0],model[0]),dot(model[1],model[1]),dot(model[2],model[2]));
    normalV=normalMatrix*model*(normal/scale2);
    vec4 view=modelViewMatrix*instanceMatrix*vec4(position,1.);
    eye=-view.xyz;
    localP=position;
    stone=color*instanceColor;
    gl_Position=projectionMatrix*view;
   }`,
  fragmentShader:`
   varying vec3 normalV,stone,localP,eye;
   float hash(vec3 p){
    p=fract(p*.1031);p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
   }
   float noise(vec3 p){
    vec3 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    vec2 b=vec2(0.,1.);
    return mix(mix(mix(hash(a),hash(a+b.yxx),f.x),mix(hash(a+b.xyx),hash(a+b.yyx),f.x),f.y),
      mix(mix(hash(a+b.xxy),hash(a+b.yxy),f.x),mix(hash(a+b.xyy),hash(a+b.yyy),f.x),f.y),f.z);
   }
   void main(){
    vec3 N=normalize(normalV),V=normalize(eye);
    float grit=noise(localP*18.)*.62+noise(localP*48.)*.38;
    float sun=max(0.,dot(N,normalize(vec3(.84,.55,-.24))));
    float bounce=max(0.,dot(N,normalize(vec3(-.46,-.34,.5))));
    float edge=pow(1.-max(0.,dot(N,V)),3.);
    vec3 light=vec3(.018,.025,.052)+vec3(1.,.68,.43)*sun*(.84+edge*.8)+vec3(.11,.2,.37)*bounce;
    gl_FragColor=vec4(stone*light*(.4+1.04*grit),1.);
    #include <colorspace_fragment>
   }`
 });
 const mesh=new THREE.InstancedMesh(geometry,material,mobile?9:24);
 mesh.frustumCulled=false;
 const items=[],color=new THREE.Color();
 for(let i=0;i<mesh.count;i++){
  const side=i%2?1:-1;
  items.push({x:side*(.7+random()*.32),y:(random()-.5)*64,z:-14-random()*26,
   size:i<4?1.35+random()*.68:.28+random()*.78,
   shape:[.75+random()*.46,.53+random()*.39,.61+random()*.41],
   spin:[random()*TAU,random()*TAU,random()*TAU],
   rate:[(random()-.5)*.19,(random()-.5)*.16,(random()-.5)*.12],
   drift:.22+random()*.5,slide:.5+random()*.5});
  mesh.setColorAt(i,color.setScalar(.38+random()*.48));
 }
 scene.add(mesh);
 return {mesh,items};
}

// A short-lived ion trail with a hotter core, kept in the sky behind the rocks.
// Animate one narrow quad, with no full-screen filter or particle allocation.
function meteor(scene){
 const fade={value:0};
 const streak=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{fade},
  vertexShader:`varying vec2 st;
   void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 st;uniform float fade;
   void main(){
    vec2 p=vec2((st.x-.94)*14.,st.y-.5);
    float plume=exp(-abs(p.y)*15.)*smoothstep(.0,.94,st.x)*exp(min(0.,-p.x*80.));
    float head=exp(-length(p)*16.);
    float trail=plume*.5+head;
    gl_FragColor=vec4(mix(vec3(.6,.79,1.),vec3(1.,.94,.8),head),fade*trail);
   }`
 }));
 scene.add(streak);
 return (t,aspect,moving)=>{
  const cycle=Math.floor(t/9),phase=t%9-3;
  streak.visible=moving&&phase>=0&&phase<1.25;
  if(!streak.visible)return;
  const side=cycle%2?1:-1;
  const span=Math.min(1,aspect);
  streak.scale.set(8*span,.57*span,1);
  streak.rotation.z=side*.46;
  streak.position.set(side*(18*aspect-phase*13*span),10-6*phase+3*Math.sin(cycle*2.7),-36);
  if(side>0)streak.rotation.z+=Math.PI;
  fade.value=.85*Math.sin(Math.PI*phase/1.25)**2;
 };
}

// --- Set pieces. Each is built around the origin with a radius of about one unit. ---
function communityGlobe(glow){
 const group=new THREE.Group();
 // Sunlit atmosphere over a fine lattice of points. This is ornamental, with
 // no one-to-one correspondence to members or their geographic locations.
 const core=new THREE.Mesh(new THREE.SphereGeometry(.71,36,24),new THREE.ShaderMaterial({
  vertexShader:`varying vec3 n;
   void main(){n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 n;
   void main(){
    vec3 N=normalize(n);
    float edge=pow(1.-clamp(N.z,0.,1.),2.);
    float sun=max(0.,dot(N,normalize(vec3(-.82,.57,-.13))));
    vec3 base=mix(vec3(.035,.075,.15),vec3(.14,.32,.43),sun);
    gl_FragColor=vec4(base+mix(vec3(.23,.63,.89),vec3(1.,.64,.3),sun)*(edge+sun*sun*.72),1.);
   }`
 }));
 const shell=new THREE.Group();
 const marks=[];
 for(let i=0;i<420;i++){
  const y=(i+.5)/210-1,r=Math.sqrt(1-y*y),a=i*2.39996;
  marks.push(.72*r*Math.cos(a),.72*y,.72*r*Math.sin(a));
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(marks,3));
 shell.add(new THREE.Points(geometry,new THREE.PointsMaterial({
  size:1.5,sizeAttenuation:false,color:0xa5f2ff,transparent:true,opacity:.72
 })));
 group.add(core,shell);
 const rings=[];
 for(const [color,tilt,radius] of [[0xffc890,1.19,1.06],[0x8ae8ff,-1.15,.98]]){
  const ring=new THREE.Mesh(new THREE.TorusGeometry(radius,.015,6,88),new THREE.MeshBasicMaterial({color}));
  ring.rotation.set(tilt,tilt*.42,.25);
  const bead=new THREE.Mesh(new THREE.SphereGeometry(.07,12,8),new THREE.MeshBasicMaterial({color}));
  bead.position.x=radius;ring.add(bead);
  group.add(ring);rings.push(ring);
 }
 const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,color:0xffb05a,opacity:.5,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
 halo.scale.set(3.1,3.1,1);group.add(halo);
 return {group,radius:1.12,update(t,k){
  shell.rotation.y=t*.2;
  core.position.y=shell.position.y=Math.sin(t*1.1)*.05;
  rings[0].rotation.z=t*.8;rings[1].rotation.z=-t*.62;
  group.rotation.x=.18+(k-.5)*.5;
 }};
}
function spiral(glow){
 // A dense amber bulge, then hot blue clusters separated by dark dust lanes.
 // All stars share one draw call. Positions are generated only once.
 const coarseGalaxy=matchMedia('(pointer:coarse)').matches;
 const group=new THREE.Group(),random=seeded(238),position=[],tint=[],size=[];
 for(let i=0;i<7300;i++){
  const r=.98*Math.pow(random(),.8),arm=i%2*Math.PI;
  const cloud=random()<.24;
  const angle=arm+Math.log(1+5*r)*3.14+(random()-random())*(cloud?2.2:.49);
  const altitude=(random()-random())*(.06+.17*Math.exp(-8*r));
  position.push(r*Math.cos(angle),altitude,r*Math.sin(angle));
  const b=(.32+.68*random())*(1-.81*r*r);
  const blue=r>.28&&Math.sin(23*r+arm+random()*2)>.06;
  tint.push((blue?.52:1)*b,(blue?.72:.64)*b,(blue?1:.38)*b);
  size.push(.85+random()**5*3.2);
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
 geometry.setAttribute('tint',new THREE.Float32BufferAttribute(tint,3));
 geometry.setAttribute('size',new THREE.Float32BufferAttribute(size,1));
 const disc=new THREE.Points(geometry,new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{pixel:{value:1}},
  vertexShader:`attribute vec3 tint;attribute float size;uniform float pixel;varying vec3 col;
   void main(){
    col=tint;gl_PointSize=max(1.,size*pixel);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`varying vec3 col;
   void main(){
    vec2 p=gl_PointCoord-.5;
    gl_FragColor=vec4(col,exp(-dot(p,p)*17.)*.86);
   }`
 }));
 const core=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,color:0xffc98a,opacity:.9,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
 core.scale.set(.94,.94,1);
 const haze=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,color:0x826ad8,opacity:.36,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
 haze.scale.set(3.6,2.6,1);
 group.add(haze,disc,core);
 group.rotation.z=-.33;
 return {group,radius:.65,update(t,k,ratio){
  disc.rotation.y=t*.045;
  disc.rotation.x=.63+(k-.5)*.34;
  disc.material.uniforms.pixel.value=ratio*(coarseGalaxy?1:1.48);
 }};
}
function ringedPlanet(glow){
 const group=new THREE.Group(),canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
 const ctx=canvas.getContext('2d'),random=seeded(331);
 const base=ctx.createLinearGradient(0,0,0,128);
 for(const [o,c] of [[0,'#2b2a5a'],[.2,'#5b4a9a'],[.38,'#c98a5a'],[.5,'#f0c38a'],[.64,'#b7684a'],[.82,'#4a3a86'],[1,'#22204a']])base.addColorStop(o,c);
 ctx.fillStyle=base;ctx.fillRect(0,0,256,128);
 for(let i=0;i<70;i++){
  ctx.fillStyle='rgba('+(random()>.5?'255,236,200':'40,30,90')+','+(.05+random()*.12)+')';
  ctx.fillRect(0,random()*128,256,1+random()*5);
 }
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.wrapS=THREE.RepeatWrapping;
 const planet=new THREE.Mesh(new THREE.SphereGeometry(.66,40,28),new THREE.MeshStandardMaterial({map,roughness:.85,metalness:0}));
 const ringCanvas=document.createElement('canvas');ringCanvas.width=256;ringCanvas.height=4;
 const rc=ringCanvas.getContext('2d'),band=rc.createLinearGradient(0,0,256,0);
 for(const [o,c] of [[0,'rgba(255,220,170,0)'],[.08,'rgba(255,220,170,.75)'],[.3,'rgba(190,170,255,.35)'],[.42,'rgba(255,255,255,.05)'],[.5,'rgba(150,235,245,.6)'],[.78,'rgba(255,200,150,.4)'],[1,'rgba(255,200,150,0)']])band.addColorStop(o,c);
 rc.fillStyle=band;rc.fillRect(0,0,256,4);
 const ringMap=new THREE.CanvasTexture(ringCanvas);ringMap.colorSpace=THREE.SRGBColorSpace;
 const ringGeometry=new THREE.RingGeometry(.82,1.34,96,1),uv=ringGeometry.attributes.uv,pos=ringGeometry.attributes.position;
 for(let i=0;i<uv.count;i++)uv.setXY(i,(Math.hypot(pos.getX(i),pos.getY(i))-.82)/.52,.5);
 const ring=new THREE.Mesh(ringGeometry,new THREE.MeshBasicMaterial({map:ringMap,transparent:true,side:THREE.DoubleSide,depthWrite:false}));
 ring.rotation.x=Math.PI/2;
 const moon=new THREE.Mesh(new THREE.SphereGeometry(.09,16,12),new THREE.MeshStandardMaterial({color:0xcfd6e6,roughness:.9}));
 const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,color:0x8f7cff,opacity:.28,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
 halo.scale.set(3.4,3.4,1);
 const tilt=new THREE.Group();tilt.add(planet,ring,moon);tilt.rotation.set(.42,0,.3);
 group.add(halo,tilt);
 return {group,radius:1.36,update(t,k){
  planet.rotation.y=t*.12;ring.rotation.z=t*.03;
  moon.position.set(Math.cos(t*.5)*1.55,.05,Math.sin(t*.5)*1.55);
  tilt.rotation.x=.42+(k-.5)*.5;
 }};
}
const builders={crystal:communityGlobe,galaxy:spiral,planet:ringedPlanet};

export function deepField(main){
 const quality=document.getElementById('universe-quality');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const coarse=matchMedia('(pointer: coarse)');
 const renderer=new THREE.WebGLRenderer({alpha:true,antialias:!coarse.matches,powerPreference:'low-power'});
 const canvas=renderer.domElement;
 canvas.className='deep-field';canvas.setAttribute('aria-hidden','true');
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(52,1,.1,400);
 const field=stars(),{soft,clouds}=nebulae(scene),belt=rocks(scene,coarse.matches),shoot=meteor(scene);
 scene.add(field);
 scene.add(new THREE.HemisphereLight(0xfff0dc,0x33406e,.8));
 const sun=new THREE.DirectionalLight(0xffb974,4.2);sun.position.set(30,22,18);
 const fill=new THREE.DirectionalLight(0x7fc8ff,1.1);fill.position.set(-28,-6,14);
 scene.add(sun,fill);

 const slots=[...main.querySelectorAll('.scene-slot[data-scene]')].map(element=>{
  const piece=builders[element.dataset.scene]?.(soft);
  if(!piece)return null;
  piece.group.visible=false;scene.add(piece.group);
  return {element,...piece};
 }).filter(Boolean);
 main.prepend(canvas);
 document.body.classList.add('deep-space');

 let frame=0,previous=0,clock=0,travel=0,target=scrollY,lost=false,width=0,height=0,ratio=1;
 const pose=new THREE.Object3D(),at=new THREE.Vector3();
 function resize(){
  width=innerWidth;height=innerHeight;
  if(!width||!height)return;
  const limit=quality?.value==='high'?1950000:coarse.matches?820000:1280000;
  ratio=Math.min(devicePixelRatio||1,coarse.matches?1.5:2,Math.sqrt(limit/(width*height)));
  renderer.setDrawingBufferSize(width,height,ratio);
  camera.aspect=width/height;camera.updateProjectionMatrix();
  request();
 }
 const active=()=>!lost&&!document.hidden&&!main.hidden&&quality?.value!=='low'&&document.body.classList.contains('inside');
 function request(){if(!frame&&active())frame=requestAnimationFrame(draw);}
 function draw(now){
  frame=0;
  if(!active())return;
  const moving=!reduced.matches&&!paused;
  // Thirty frames a second is plenty for slow drift and keeps phones cool.
  if(moving&&previous&&now-previous<31){request();return;}
  const dt=previous?Math.min((now-previous)/1000,.08):0;
  previous=now;
  if(moving)clock+=dt;
  shoot(clock,camera.aspect,moving);
  target=scrollY;
  // Ease toward the scroll position: the field glides instead of ticking with each wheel step.
  travel+=moving?(target-travel)*Math.min(1,dt*7):target-travel;
  const settled=Math.abs(target-travel)<.5;
  const u=field.material.uniforms;
  u.travel.value=travel*.028;u.rise.value=travel*.012;u.clock.value=clock;u.pixelRatio.value=ratio;
  for(const cloud of clouds){
   cloud.position.y=cloud.userData.y+travel*.004;
   cloud.material.opacity=cloud.userData.opacity*(.85+.15*Math.sin(clock*.2+cloud.userData.y));
  }
  const span=64;
  // On a phone the page's text runs edge to edge and a far rock placed in world units lands on it.
  // Hold every rock at the edge of the view at its own depth there, and make it smaller.
  const narrow=width<700,reach=Math.tan(camera.fov*Math.PI/360)*camera.aspect;
  belt.items.forEach((rock,i)=>{
   const y=((rock.y+travel*.018*rock.slide+clock*rock.drift*.35+span/2)%span+span)%span-span/2;
   const side=Math.sign(rock.x);
   const edge=narrow?.96:Math.abs(rock.x);
   const x=side*(-rock.z*reach*edge)+Math.sin(clock*.09+i)*.35;
   pose.position.set(x,y,rock.z);
   pose.rotation.set(rock.spin[0]+clock*rock.rate[0],rock.spin[1]+clock*rock.rate[1],rock.spin[2]+clock*rock.rate[2]);
   const size=Math.min(rock.size*(narrow?.49:1),-rock.z*(narrow?.035:.072));
   pose.scale.fromArray(rock.shape).multiplyScalar(size);
   pose.updateMatrix();
   belt.mesh.setMatrixAt(i,pose.matrix);
  });
  belt.mesh.instanceMatrix.needsUpdate=true;
  // Park each set piece exactly behind its slot in the page, at a fixed distance from the eye.
  const distance=14,tall=2*distance*Math.tan(camera.fov*Math.PI/360);
  for(const slot of slots){
   const r=slot.element.getBoundingClientRect();
   const seen=r.width>0&&r.bottom>-height*.3&&r.top<height*1.3;
   slot.group.visible=seen;
   if(!seen)continue;
   const size=Math.min(r.width,r.height);
   at.set(((r.left+r.width/2)/width-.5)*tall*camera.aspect,(.5-(r.top+r.height/2)/height)*tall,-distance);
   slot.group.position.copy(at);
   slot.group.scale.setScalar(size/height*tall/(2*slot.radius));
   // 0 as the slot enters at the bottom of the screen, 1 as it leaves at the top.
   slot.update(clock,Math.min(1,Math.max(0,1-(r.top+r.height/2)/height)),ratio);
  }
  renderer.render(scene,camera);
  if(moving||!settled)request();
 }
 function sync(){
  cancelAnimationFrame(frame);frame=previous=0;
  canvas.hidden=lost||quality?.value==='low';
  document.body.classList.toggle('deep-space',!canvas.hidden);
  if(active())resize();
 }
 addEventListener('scroll',request,{passive:true});
 addEventListener('resize',resize);
 document.addEventListener('visibilitychange',sync);
 reduced.addEventListener('change',sync);
 quality?.addEventListener('change',sync);
 const pauseButton=main.querySelector('.flight-switch');
 let paused=pauseButton?.classList.contains('paused');
 if(pauseButton)new MutationObserver(()=>{
  paused=pauseButton.classList.contains('paused');
  sync();
 }).observe(pauseButton,{attributes:true,attributeFilter:['class']});
 new MutationObserver(sync).observe(main,{attributes:true,attributeFilter:['hidden']});
 new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});
 canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();lost=true;sync();});
 canvas.addEventListener('webglcontextrestored',()=>{lost=false;sync();});
 sync();
}
