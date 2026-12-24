import * as THREE from './three.module.min.js';
import {dockGalaxy} from './galaxy-map.js';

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
  float near=smoothstep(-depth,-depth*.72,mv.z)*smoothstep(-1.5,-9.,mv.z);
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
function nebulae(scene){
 const soft=glowTexture([[0,'rgba(255,255,255,.55)'],[.3,'rgba(255,255,255,.2)'],[.7,'rgba(255,255,255,.04)'],[1,'rgba(255,255,255,0)']]);
 const clouds=[];
 for(const [x,y,z,size,color,opacity] of [[-34,26,-120,90,0x8a5cff,.2],[42,-8,-135,110,0xff8f4a,.14],[-12,-44,-128,96,0x2fc6d8,.13],[30,52,-140,120,0xb86bd6,.11]]){
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:soft,color,opacity,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
  sprite.position.set(x,y,z);sprite.scale.set(size,size,1);sprite.userData={y,opacity};
  scene.add(sprite);clouds.push(sprite);
 }
 return {soft,clouds};
}

function rocks(scene){
 const random=seeded(907),geometry=new THREE.IcosahedronGeometry(1,1),v=geometry.attributes.position;
 for(let i=0;i<v.count;i++){
  const x=v.getX(i),y=v.getY(i),z=v.getZ(i),s=1+.24*Math.sin(7*x+5*y+3*z)+.1*Math.sin(13*y+9*z);
  v.setXYZ(i,x*s,y*s*.82,z*s);
 }
 geometry.computeVertexNormals();
 const material=new THREE.MeshStandardMaterial({color:0x8d8378,roughness:.92,metalness:.08,flatShading:true});
 const mesh=new THREE.InstancedMesh(geometry,material,44);
 mesh.frustumCulled=false;
 const items=[],color=new THREE.Color();
 for(let i=0;i<mesh.count;i++){
  // Keep the middle clear: the page's text sits there. Rock passes down the margins.
  const side=i%2?1:-1,x=side*(5.5+random()*21),size=.2+Math.pow(random(),3)*1.25;
  items.push({x,y:(random()-.5)*96,z:-9-random()*46,size,spin:[random()*TAU,random()*TAU,random()*TAU],rate:[(random()-.5)*.5,(random()-.5)*.6,(random()-.5)*.4],drift:.25+random()*.9,slide:.6+random()*.8});
  mesh.setColorAt(i,color.setScalar(.5+random()*.5));
 }
 scene.add(mesh);
 return {mesh,items};
}

// --- Set pieces. Each is built around the origin with a radius of about one unit. ---
function factionCrystal(glow){
 const group=new THREE.Group();
 const core=new THREE.Mesh(new THREE.OctahedronGeometry(.62,0).scale(1,1.45,1),
  new THREE.MeshStandardMaterial({color:0xffd9a0,emissive:0xff9a3a,emissiveIntensity:.55,roughness:.18,metalness:.55,flatShading:true}));
 const shell=new THREE.Mesh(new THREE.OctahedronGeometry(.78,0).scale(1,1.4,1),
  new THREE.MeshBasicMaterial({color:0xffe6bf,wireframe:true,transparent:true,opacity:.28}));
 group.add(core,shell);
 const rings=[];
 for(const [color,tilt,radius] of [[0x5fe3f2,.9,1.02],[0xb48cff,-.85,.9]]){
  const ring=new THREE.Mesh(new THREE.TorusGeometry(radius,.022,6,72),new THREE.MeshBasicMaterial({color}));
  ring.rotation.set(tilt,0,.25);
  const bead=new THREE.Mesh(new THREE.SphereGeometry(.07,12,8),new THREE.MeshBasicMaterial({color}));
  bead.position.x=radius;ring.add(bead);
  group.add(ring);rings.push(ring);
 }
 const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,color:0xffb05a,opacity:.5,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
 halo.scale.set(3.1,3.1,1);group.add(halo);
 return {group,radius:1.12,update(t,k){
  core.rotation.y=shell.rotation.y=t*.5;
  core.position.y=shell.position.y=Math.sin(t*1.1)*.05;
  rings[0].rotation.z=t*.8;rings[1].rotation.z=-t*.62;
  group.rotation.x=.18+(k-.5)*.5;
 }};
}
function spiral(glow){
 // Three overlaid arms of the same galaxy give it body; a ring galaxy turns at its heart.
 const group=new THREE.Group(),disc=new THREE.Group(),arms=[dockGalaxy('abyss',7),dockGalaxy('abyss',19),dockGalaxy('gaming',4)];
 const gate=dockGalaxy('quantum',3);
 arms.forEach((arm,i)=>{arm.scale.setScalar(1-i*.06);arm.rotation.y=i*1.3;disc.add(arm);});
 gate.scale.setScalar(.3);disc.add(gate);
 const core=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,color:0xffc98a,opacity:.5,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
 core.scale.set(1.5,1.5,1);
 const haze=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,color:0x7a5cff,opacity:.2,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
 haze.scale.set(4.6,4.6,1);
 disc.rotation.set(1.02,0,-.3);
 group.add(haze,disc,core);
 return {group,radius:.86,update(t,k,ratio){
  disc.rotation.y=t*.06;gate.rotation.y=-t*.6;
  // The galaxy assembles as it scrolls into view and holds its shape while it is on screen.
  const formed=Math.min(1,Math.max(0,k*2.6-.12));
  for(const p of [...arms,gate]){
   const u=p.material.uniforms;
   u.formed.value=formed;u.clock.value=t;u.pixelRatio.value=ratio;u.scale.value=p===gate?44:76;
  }
  core.material.opacity=.5*formed;
  disc.rotation.x=1.02+(k-.5)*.36;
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
const builders={crystal:factionCrystal,galaxy:spiral,planet:ringedPlanet};

export function deepField(main){
 const quality=document.getElementById('universe-quality');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const coarse=matchMedia('(pointer: coarse)');
 const renderer=new THREE.WebGLRenderer({alpha:true,antialias:!coarse.matches,powerPreference:'low-power'});
 const canvas=renderer.domElement;
 canvas.className='deep-field';canvas.setAttribute('aria-hidden','true');
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(52,1,.1,400);
 const field=stars(),{soft,clouds}=nebulae(scene),belt=rocks(scene);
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
  const limit=quality?.value==='high'?1700000:820000;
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
  const moving=!reduced.matches;
  // Thirty frames a second is plenty for slow drift and keeps phones cool.
  if(moving&&previous&&now-previous<31){request();return;}
  const dt=previous?Math.min((now-previous)/1000,.08):0;
  previous=now;
  if(moving)clock+=dt;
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
  const span=96;
  // On a phone the page's text runs edge to edge and a far rock placed in world units lands on it.
  // Hold every rock at the edge of the view at its own depth there, and make it smaller.
  const narrow=width<700,reach=Math.tan(camera.fov*Math.PI/360)*camera.aspect;
  belt.items.forEach((rock,i)=>{
   const y=((rock.y+travel*.018*rock.slide+clock*rock.drift*.35+span/2)%span+span)%span-span/2;
   const sway=Math.sin(clock*.11+i)*.6,edge=narrow?-rock.z*reach*.94+rock.size*.6:0;
   pose.position.set(Math.sign(rock.x)*Math.max(Math.abs(rock.x+sway),edge),y,rock.z);
   pose.rotation.set(rock.spin[0]+clock*rock.rate[0],rock.spin[1]+clock*rock.rate[1],rock.spin[2]+clock*rock.rate[2]);
   pose.scale.setScalar(narrow?rock.size*.6:rock.size);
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
 new MutationObserver(sync).observe(main,{attributes:true,attributeFilter:['hidden']});
 new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});
 canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();lost=true;sync();});
 canvas.addEventListener('webglcontextrestored',()=>{lost=false;sync();});
 sync();
}
