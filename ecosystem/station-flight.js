import * as THREE from './three.module.min.js';
import {dockGalaxy,launchGate} from './galaxy-map.js';

// The camera, animated lights and rocks share one canvas. The sky behind it is
// the same licensed still as the entrance. It needs no second video decoder.
const lanes = {abyss:0xffb469,quantum:0x60eaff,gaming:0xbb9bff,ascension:0xff92b6,onda:0x6dffcc};
const TAU = Math.PI * 2;

function buildStation(scene, destinations) {
  const batches = new Map();
  const box = new THREE.BoxGeometry();
  const cylinder = new THREE.CylinderGeometry(1,1,1,48);
  const bevel = new THREE.CylinderGeometry(.83,1,1,48);
  const tapered = new THREE.CylinderGeometry(.42,1,1,8);
  const metal = new THREE.MeshStandardMaterial({metalness:.45,roughness:.46});
  const lit = new THREE.MeshBasicMaterial();
  const steel=0x8694a5, carbon=0x243043, silver=0xc1cbd1, dark=0x101825, copper=0xbc7746;
  const warm=0xffce8b, cold=0xb7f6ff;
  const pose = new THREE.Object3D();
  function part(geo,mat,tint,x,y,z,w,h,d,angle=0) {
    const key=geo.id+'-'+mat.id;
    if (!batches.has(key)) batches.set(key,{geo,mat,parts:[]});
    pose.position.set(x,y,z);
    pose.rotation.set(0,angle,0);
    pose.scale.set(w,h,d);
    pose.updateMatrix();
    batches.get(key).parts.push({transform:pose.matrix.clone(),tint});
  }
  function deck(x,z,y,r,h,color,geo=cylinder,mat=metal) {
    part(geo,mat,color,x,y,z,r,h,r);
  }
  // Radial placements keep antennae, windows and hull plates tangent to each deck.
  function belt(x,z,y,r,n,w,h,d,color,mat=metal,skip=0) {
    for(let i=0;i<n;i++){
      if(skip && i%skip===0) continue;
      const a=i*TAU/n;
      part(box,mat,color,x+Math.sin(a)*r,y,z+Math.cos(a)*r,w,h,d,a);
    }
  }
  const rings = new Map();
  function hoop(x,z,y,r,thickness,color,material=lit) {
    const key=r+':'+thickness;
    if(!rings.has(key)) rings.set(key,new THREE.TorusGeometry(r,thickness,5,96).rotateX(Math.PI/2));
    part(rings.get(key),material,color,x,y,z,1,1,1);
  }
  // A recessed habitation belt between the upper armour and the lower keel.
  deck(0,0,-7.2,10,5,carbon,bevel);
  deck(0,0,-5.5,15.1,1.35,steel);
  deck(0,0,-3.2,16,3.6,dark);
  belt(0,0,-3.4,16,120,.36,.36,.18,warm,lit,5);
  belt(0,0,-2.35,16,100,.59,.18,.18,cold,lit,4);
  belt(0,0,-3.3,16,24,1.46,3.9,1.05,carbon);
  deck(0,0,-1.2,17.2,.65,copper);
  deck(0,0,-.28,17.9,1.45,steel,bevel);
  belt(0,0,.4,15.4,48,1.85,.8,2.7,silver,metal,4);
  belt(0,0,.8,15.1,48,1.32,.15,1.8,carbon);
  belt(0,0,.89,15.65,48,.87,.12,.28,warm,lit,3);
  belt(0,0,.93,14.73,48,1.05,.24,.49,steel,metal,4);
  deck(0,0,.4,13,1.7,dark);
  hoop(0,0,1.17,12.8,.115,warm);
  deck(0,0,1.85,13.85,1.4,steel,bevel);
  belt(0,0,2.6,10.2,44,1.2,.42,3.7,carbon);
  belt(0,0,2.86,10.9,44,.77,.17,1.94,steel,metal,3);
  hoop(0,0,2.8,8.1,.12,cold);
  for(let i=0;i<9;i++) {
    const a=i*TAU/9+.34;
    const x=10.4*Math.sin(a),z=10.4*Math.cos(a);
    const height=i%3===0?2.8:1.44;
    part(box,metal,carbon,x,3.2,z,2.45,height,2.6,a);
    part(box,metal,silver,x,3.2+height/2,z,2.52,.28,2.7,a);
    part(box,lit,warm,x+1.34*Math.sin(a),3.56,z+1.34*Math.cos(a),1.85,.24,.18,a);
    if(i%3===0)deck(x,z,5.85,.085,2.5,steel);
  }
  deck(0,0,3.55,7.67,2.8,dark);
  belt(0,0,3.9,7.7,50,.62,.41,.08,warm,lit,9);
  deck(0,0,5.1,8.1,1.2,silver,bevel);
  deck(0,0,6.3,5.7,2,carbon,bevel);
  hoop(0,0,6.6,5.45,.12,cold);

  // Asymmetric relay towers with lit windows and a central navigation beacon.
  for (const [x,z,h,r] of [[-1,-1,19,2.5],[3,-2,11,1.5],[-4,1,10,1.25],[-4,-4,7,1.65],[1,3,5,1.5]]) {
    deck(x,z,6+h/2,r,h,steel,tapered);
    deck(x,z,6+h,r*.55,.66,copper);
    deck(x,z,7+h,.13,3.9,silver);
    deck(x,z,9+h,.16,.48,cold,cylinder,lit);
    for(let j=0;j<4;j++){
      const a=j*Math.PI/2;
      part(box,metal,carbon,x+Math.sin(a)*r*.77,6+h*.31,z+Math.cos(a)*r*.77,r*.52,h*.78,r*.45,a);
      part(box,lit,j%2?warm:cold,x+Math.sin(a)*r,6+h*.42,z+Math.cos(a)*r,.11,h*.5,.06,a);
    }
  }
  // Light is additive and depth-tested so the close side of the ring occludes it.
  const lightMap=document.createElement('canvas');
  lightMap.width=lightMap.height=96;
  const ctx=lightMap.getContext('2d');
  const gradient=ctx.createRadialGradient(48,48,0,48,48,48);
  for (const [offset,alpha] of [[0,1],[.09,.67],[.24,.3],[.56,.09],[1,0]]) gradient.addColorStop(offset,'rgba(255,255,255,'+alpha+')');
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,96,96);
  const glowTexture=new THREE.CanvasTexture(lightMap);
  function beacon(x,y,z,size,color,intensity) {
    const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture,color,opacity:intensity,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));
    glow.scale.set(size,size,1);
    glow.position.set(x,y,z);
    scene.add(glow);
    return glow;
  }
  beacon(-1,28,-1,5,cold,.95);
  const padGeometry=new THREE.CylinderGeometry(7.5,7.5,12,16);
  const invisible=new THREE.MeshBasicMaterial({visible:false});
  const column=new THREE.CylinderGeometry(3.45,4.5,8,32,1,true);
  const pads=destinations.map((trigger,i)=>{
    const id=trigger.closest('article').id.slice('destination-'.length);
    const color=lanes[id];
    const a=TAU*i/destinations.length;
    const x=32*Math.sin(a), z=32*Math.cos(a);
    for(const side of [-1,1]){
      const cx=x*.665+Math.cos(a)*1.6*side,cz=z*.665-Math.sin(a)*1.6*side;
      part(box,metal,steel,cx,-1.8,cz,1.1,1.55,16.1,a);
      part(box,lit,warm,cx,-.98,cz,.16,.1,15.8,a);
    }
    part(box,metal,carbon,x*.67,-2,z*.67,3.7,1.6,16,a);
    for(let j=0;j<7;j++){
      const v=(18+1.2*j)/32;
      part(box,metal,steel,x*v,-1.1,z*v,1.88,.32,.8,a);
    }
    // A segmented industrial ring with five docking platforms.
    deck(x,z,-6.8,2.8,7.7,carbon);
    deck(x,z,-9,3.5,1.1,steel,bevel);
    deck(x,z,-4.7,5.8,1.65,steel);
    deck(x,z,-2.9,6.3,2.4,dark);
    belt(x,z,-3,6.35,42,.56,.39,.12,warm,lit,4);
    deck(x,z,-1.36,6.9,1.1,steel);
    deck(x,z,-.07,6.6,1.5,carbon,bevel);
    belt(x,z,.39,5.91,16,1.67,1.04,1.1,silver);
    belt(x,z,.89,5.91,16,.87,.28,.46,carbon);
    deck(x,z,1,5.3,.55,dark);
    hoop(x,z,1.31,4.94,.17,color);
    hoop(x,z,1.32,3.95,.055,color);
    belt(x,z,1.34,3.55,20,.1,.03,.64,color,lit,5);
    deck(x,z,1.34,2.42,.1,steel);
    const light=beacon(x,2.22,z,12,color,.78);
    // Dock markers taper off with altitude above each landing pad.
    const shaft=new THREE.Mesh(column,new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      uniforms:{tint:{value:new THREE.Color(color)},intensity:{value:1}},
      vertexShader:`varying vec2 point;
        void main(){point=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 point;uniform vec3 tint;uniform float intensity;
        void main(){
          float a=1.-point.y;
          float edge=.28+.14*cos(50.2655*point.x);
          gl_FragColor=vec4(tint,intensity*a*a*edge);
        }`
    }));
    shaft.position.set(x,5.39,z);
    scene.add(shaft);
    const galaxy=dockGalaxy(id,i);
    galaxy.position.set(x,3.4,z);
    scene.add(galaxy);
    const target=new THREE.Mesh(padGeometry,invisible);
    target.position.set(x,0,z);
    scene.add(target);
    return {trigger,light,target,shaft,galaxy};
  });
  for(const [radius,y,tint] of [[23,-2.15,steel],[24.2,-2.1,carbon],[23.6,-1.8,warm]]) {
    hoop(0,0,y,radius,tint===warm?.06:.48,tint,tint===warm?lit:metal);
  }
  belt(0,0,-2,23.55,90,.48,1.1,2.4,carbon);
  belt(0,0,-1.34,23.55,30,1.2,.4,2.18,silver);
  belt(0,0,-1.02,23.55,30,.72,.15,1.2,copper);
  // No separate draw per window or panel.
  for(const {geo,mat,parts} of batches.values()){
    const mesh=new THREE.InstancedMesh(geo,mat,parts.length);
    parts.forEach(({transform,tint},i)=>{
      mesh.setMatrixAt(i,transform);
      mesh.setColorAt(i,new THREE.Color(tint));
    });
    scene.add(mesh);
  }
  return pads;
}

function debris(scene) {
  // A repeatable orbit keeps the poster and the first WebGL frame aligned.
  let seed=110;
  const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const orbit=new THREE.Group();
  const stone=new THREE.MeshStandardMaterial({roughness:1,flatShading:true});
  const pose=new THREE.Object3D();
  for(let n=0;n<3;n++){
    const geo=new THREE.IcosahedronGeometry(1,n===0?1:0);
    const v=geo.attributes.position;
    for(let i=0;i<v.count;i++){
      const x=v.getX(i),y=v.getY(i),z=v.getZ(i);
      const scale=1+.18*Math.sin(8*x+6*y+4*z+n);
      v.setXYZ(i,x*scale,y*scale,z*scale);
    }
    const group=new THREE.InstancedMesh(geo,stone,92);
    for(let j=0;j<group.count;j++){
      const a=next()*TAU,r=44+next()*14;
      const size=.14+Math.pow(next(),6)*(n?1.25:2.8);
      pose.position.set(Math.sin(a)*r,-7+Math.sin(a*2+1)*2+next()*7,Math.cos(a)*r);
      pose.scale.set(size,size*(.4+.65*next()),size*.84);
      pose.rotation.set(next()*3,next()*4,next()*2);
      pose.updateMatrix();
      group.setMatrixAt(j,pose.matrix);
      group.setColorAt(j,new THREE.Color().setScalar(.09+.22*next()));
    }
    orbit.add(group);
  }
  scene.add(orbit);
  const sky=new THREE.BufferGeometry(),points=[];
  for(let i=0;i<1024;i++) points.push((next()-.5)*420,(next()-.5)*180+74,-60-160*next());
  sky.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  scene.add(new THREE.Points(sky,new THREE.PointsMaterial({color:0xffe4bd,size:.36,transparent:true,opacity:.42,depthWrite:false})));
  return orbit;
}

export function stationFlight(button) {
  const hero=button.closest('.observatory');
  const main=hero.closest('main');
  const destinations=[...main.querySelectorAll('.card .preview-open')];
  const quality=document.getElementById('universe-quality');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const preview=document.getElementById('project-preview');
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  const canvas=renderer.domElement;
  canvas.className='station-view';
  canvas.setAttribute('aria-hidden','true');
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(39,1,.5,500);
  const pads=buildStation(scene,destinations);
  const rocks=debris(scene);
  scene.add(new THREE.HemisphereLight(0xfff3e1,0x8197c5,.86));
  const sun=new THREE.DirectionalLight(0xffb66d,5.4);
  sun.position.set(44,18,-32);
  const fill=new THREE.DirectionalLight(0x90cfff,1.06);
  fill.position.set(-44,13,25);
  scene.add(sun,fill);
  hero.append(canvas);

  let frame=0,previous=0,seconds=0,angle=.28,paused=false,lost=false,visible=false;
  let transit=null;
  let active=-1,drag,ignoreClick=false;
  const eye=new THREE.Vector3();
  const focus=new THREE.Vector3();
  const ray=new THREE.Raycaster();
  const targets=pads.map(pad=>pad.target);
  function hit(event) {
    const r=canvas.getBoundingClientRect();
    ray.setFromCamera({x:(event.clientX-r.left)/r.width*2-1,y:1-2*(event.clientY-r.top)/r.height},camera);
    const match=ray.intersectObjects(targets,false)[0];
    return match?targets.indexOf(match.object):-1;
  }
  // Horizontal touch gestures turn the scene. Vertical scroll and pinch zoom
  // stay native. Every pad also has an ordinary labelled HTML button.
  canvas.addEventListener('pointerdown',event=>{
    if (!event.isPrimary||event.button!==0) return;
    drag={id:event.pointerId,x:event.clientX,angle};
    ignoreClick=false;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event=>{
    if(drag?.id===event.pointerId){
      const dx=event.clientX-drag.x;
      if(Math.abs(dx)>6)ignoreClick=true;
      if(ignoreClick){angle=drag.angle-dx*3.6/canvas.clientWidth;requestDraw();}
    }else if(event.pointerType==='mouse'){
      active=hit(event);
      canvas.classList.toggle('over-pad',active>=0);
      requestDraw();
    }
  });
  function release(){drag=null;active=-1;requestDraw();}
  canvas.addEventListener('lostpointercapture',release);
  canvas.addEventListener('pointerleave',()=>{if(!drag)release();});
  canvas.addEventListener('click',event=>{
    if(ignoreClick||preview.open)return;
    const pad=pads[hit(event)];
    if(pad){
      pad.trigger.click();
      if(preview.open)preview.addEventListener('close',()=>hero.focus({preventScroll:true}),{once:true});
    }
  });
  for(const [i,pad] of pads.entries()){
    const card=pad.trigger.closest('article');
    for(const type of ['focusin','pointerenter'])card.addEventListener(type,()=>{active=i;requestDraw();});
    for(const type of ['focusout','pointerleave'])card.addEventListener(type,release);
  }

  function resize(){
    const w=hero.clientWidth,h=hero.clientHeight;
    if(!w||!h||lost||transit)return;
    const limit=quality.value==='high'?1800000:900000;
    const ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(limit/(w*h)));
    renderer.setDrawingBufferSize(w,h,ratio);
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    requestDraw();
  }
  function canDraw(){
    return !transit&&visible&&!lost&&!document.hidden&&!main.hidden&&quality.value!=='low'&&!document.querySelector('dialog[open]');
  }
  function requestDraw(){
    if(!frame&&canDraw())frame=requestAnimationFrame(draw);
  }
  function draw(now) {
    frame=0;
    if(!canDraw())return;
    const moving=!paused&&!reduced.matches&&!drag;
    // Limit cost on phones, resume without a jump after leaving the page.
    if(moving&&previous&&now-previous<32){requestDraw();return;}
    const dt=previous&&moving?Math.min((now-previous)/1000,.075):0;
    previous=now;
    seconds+=dt;
    angle+=dt*.067;
    const reach=Math.max(107,125/camera.aspect);
    eye.set(Math.sin(angle)*reach,reach*.57+Math.sin(seconds*.24)*1.6,Math.cos(angle)*reach);
    camera.position.copy(eye);
    camera.lookAt(focus.set(0,6.2,0));
    rocks.rotation.y=seconds*.018;
    pads.forEach((pad,i)=>{
      const pulse=.9+.13*Math.cos(seconds*2+i);
      pad.galaxy.rotation.y=seconds*(i%2?.31:-.24);
      const u=pad.galaxy.material.uniforms;
      u.clock.value=seconds;
      u.glow.value=i===active?.96:0;
      u.pixelRatio.value=renderer.getPixelRatio();
      pad.light.material.opacity=i===active?1.9:pulse;
      pad.shaft.material.uniforms.intensity.value=i===active?2.4:pulse;
    });
    renderer.render(scene,camera);
    if(!hero.classList.contains('in-flight'))hero.classList.add('in-flight');
    if(moving)requestDraw();
  }
  // Launch effects belong only to secondary links. Play Abyss is a native link.
  // Reusing the canvas avoids reserving another full-screen WebGL context.
  const gate=launchGate(renderer,new THREE.Camera());
  function finishTransit(){
    if(!transit)return;
    cancelAnimationFrame(transit.frame);
    transit=null;
    document.body.classList.remove('warp-active');
    canvas.className='station-view';
    hero.append(canvas);
    sync();
  }
  addEventListener('universe:launch',({detail})=>{
    if(!detail||lost||paused||reduced.matches||quality.value==='low'||transit||main.hidden)return;
    cancelAnimationFrame(frame);
    frame=0;
    transit={start:performance.now(),frame:0};
    gate.start(detail);
    canvas.className='space-backdrop';
    document.body.prepend(canvas);
    document.body.classList.add('warp-active');
    renderer.setDrawingBufferSize(innerWidth,innerHeight,Math.min(1,Math.sqrt(750000/(innerWidth*innerHeight))));
    function warp(now){
      if(!transit)return;
      if(lost||reduced.matches||document.hidden||now-transit.start>detail.duration+80){
        finishTransit();
        return;
      }
      gate.draw(now);
      transit.frame=requestAnimationFrame(warp);
    }
    transit.frame=requestAnimationFrame(warp);
  });
  addEventListener('pagehide',finishTransit);
  addEventListener('pageshow',finishTransit);

  function sync(){
    cancelAnimationFrame(frame);frame=previous=0;
    const disabled=lost||quality.value==='low';
    const label=paused?'Resume orbit':'Pause orbit';
    button.hidden=disabled||reduced.matches;
    button.title=label;
    button.setAttribute('aria-label',label);
    button.classList.toggle('paused',paused);
    if(disabled)hero.classList.remove('in-flight');
    if(canDraw())resize();
  }
  button.addEventListener('click',()=>{paused=!paused;sync();});
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();lost=true;sync();});
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;sync();});
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(hero);
  new ResizeObserver(resize).observe(hero);
  const dialogs=new MutationObserver(sync);
  for(const dialog of document.querySelectorAll('dialog'))dialogs.observe(dialog,{attributes:true,attributeFilter:['open']});
  reduced.addEventListener('change',sync);
  quality.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  sync();
}
