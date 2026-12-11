import * as THREE from './three.module.min.js';

export function stationFlight(button) {
  const hero = button.closest('.observatory');
  const renderer = new THREE.WebGLRenderer({alpha:true,antialias:true, powerPreference:'low-power'});
  const canvas = renderer.domElement;
  canvas.className = 'station-view';
  canvas.setAttribute('aria-hidden','true');
  canvas.hidden = true;
  hero.append(canvas);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x080e1e);
  scene.fog = new THREE.FogExp2(0x15213b,.0042);
  const camera = new THREE.PerspectiveCamera(49,1,.2,850);
  const hull = new THREE.MeshStandardMaterial({color:0x38475c,roughness:.62,metalness:.35});
  const armor = new THREE.MeshStandardMaterial({color:0x627387,roughness:.58,metalness:.42});
  const gold = new THREE.MeshBasicMaterial({color:0xffc07a});
  const ice = new THREE.MeshBasicMaterial({color:0x80ebed});
  const box = new THREE.BoxGeometry(1,1,1);
  const drum = new THREE.CylinderGeometry(1,1,1,12);
  const spire = new THREE.CylinderGeometry(.4,1,1,5);
  const batches = new Map();
  function part(geometry,material,x,y,z,sx,sy,sz,angle=0) {
    const key=geometry.uuid+material.uuid;
    if (!batches.has(key)) batches.set(key,{geometry,material,matrices:[]});
    const pose=new THREE.Object3D();
    pose.position.set(x,y,z);pose.scale.set(sx,sy,sz);pose.rotation.y=angle;pose.updateMatrix();
    batches.get(key).matrices.push(pose.matrix);
  }
  // Build the station in decks. Window belts follow the faces of each drum.
  function deck(x,y,z,r,height) {
    part(drum,hull,x,y,z,r,height,r);
    part(drum,armor,x,y+height*.42,z,r*1.03,height*.1,r*1.03);
    for(let i=0;i<12;i++){
      const a=(i+.5)*Math.PI/6;
      const face=r*.971;
      for(const offset of [-.12,0,.12]){
        part(box,gold,x+face*Math.sin(a)+offset*r*Math.cos(a),y,z+face*Math.cos(a)-offset*r*Math.sin(a),r*.074,.42,.15,a);
      }
    }
  }
  deck(0,-4,0,19,6);deck(0,.3,0,15,3);deck(0,3.7,0,11,4);
  part(spire,armor,-4,15,-2,5,25,6);
  part(spire,hull,-8,12,-3,3,22,4);
  part(box,ice,-4,29,-2,.18,4,.18);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3,x=32*Math.sin(a),z=32*Math.cos(a);
    part(box,hull,x*.67,-1,z*.67,3.2,1.9,18,a);
    part(box,ice,x*.67,.02,z*.67,.12,.1,16,a);
    deck(x,-1,z,6,5);deck(x,2.2,z,4.3,2);
    part(spire,hull,x,-9,z,3.8,12,3.8);
  }
  // An open receiving dish, with a mast and feed suspended above the bowl.
  const profile=[];
  for(let i=0;i<=18;i++){const r=i*.42;profile.push(new THREE.Vector2(r,r*r*.052));}
  const bowl=new THREE.Mesh(new THREE.LatheGeometry(profile,48),new THREE.MeshStandardMaterial({color:0x8996a5,roughness:.49,metalness:.44,side:THREE.DoubleSide}));
  bowl.position.set(8,9,0);bowl.rotation.z=-.53;scene.add(bowl);
  part(drum,hull,8,6.5,0,1.4,6,1.4);
  const mast=new THREE.Mesh(new THREE.CylinderGeometry(.12,.19,6,8),hull);
  mast.position.y=3;bowl.add(mast);
  for(const {geometry,material,matrices} of batches.values()){
    const mesh=new THREE.InstancedMesh(geometry,material,matrices.length);
    matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));scene.add(mesh);
  }
  scene.add(new THREE.HemisphereLight(0xcadfff,0x27304a,2.1));
  const sun=new THREE.DirectionalLight(0xffce94,3.8);
  sun.position.set(-42,33,-18);scene.add(sun);
  let seed=103;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const positions=[];
  for(let i=0;i<1600;i++){
    const a=random()*Math.PI*2,y=random()*2-1,r=Math.sqrt(1-y*y);
    positions.push(390*r*Math.sin(a),390*y,390*r*Math.cos(a));
  }
  const stars=new THREE.BufferGeometry();
  stars.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  scene.add(new THREE.Points(stars,new THREE.PointsMaterial({color:0xd2e2ff,size:.55,fog:false})));
  const video=hero.querySelector('video');
  const arrivalVideo=document.querySelector('#horizon-video');
  const textures=[arrivalVideo,video].map(source=>source?new THREE.VideoTexture(source):null);
  const horizonMaterial=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{footage:{value:null},decoded:{value:0},clock:{value:0}},
    vertexShader:`varying vec2 coord;
      void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 coord;uniform sampler2D footage;uniform float decoded,clock;
      void main(){
        vec2 p=(coord-.5)*vec2(1.75,1.);
        float r=length(p);
        float arc=exp(-36.*abs(r-.19));
        vec2 tilted=mat2(.98,-.20,.20,.98)*p;
        float band=exp(-23.*abs(tilted.y))*exp(-2.3*abs(tilted.x));
        float dust=.76+.24*sin(155.*length(tilted*vec2(1.,3.))+clock*.28);
        vec3 gas=vec3(1.,.65,.31)*(arc+band*dust);
        gas*=smoothstep(.135,.186,r);
        vec3 film=texture2D(footage,coord).rgb;
        vec3 color=mix(gas,film,decoded);
        float fade=1.-smoothstep(.32,.55,length((coord-.5)*vec2(.95,1.)));
        gl_FragColor=vec4(color,fade);
      }`
  });
  const horizon=new THREE.Mesh(new THREE.PlaneGeometry(1,1),horizonMaterial);
  horizon.scale.set(340,194,1);scene.add(horizon);
  const shuttleMap=new THREE.TextureLoader().load('/dock-shuttle.png');
  shuttleMap.colorSpace=THREE.SRGBColorSpace;
  const shuttle=new THREE.Mesh(new THREE.PlaneGeometry(3.4,3.4),new THREE.MeshBasicMaterial({
    map:shuttleMap,transparent:true,alphaTest:.15,side:THREE.DoubleSide
  }));
  shuttle.rotation.x=-Math.PI/2;scene.add(shuttle);
  const entrance=document.querySelector('#entrance');
  const main=hero.closest('main');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const quality=document.querySelector('#universe-quality');
  const preview=document.querySelector('#project-preview');
  const destinations=[...main.querySelectorAll('.grid .preview-open')];
  const colors=[0x64eee1,0xfac775,0xb6a2ff,0x8cd8ff,0xf3a3dc,0xe7bb82];
  const hitTargets=[];
  const markers=destinations.map((trigger,i)=>{
    const a=i*Math.PI/3;
    const anchor=new THREE.Vector3(32*Math.sin(a),5,32*Math.cos(a));
    const ring=new THREE.Mesh(new THREE.TorusGeometry(4.5,.15,6,48),new THREE.MeshBasicMaterial({color:colors[i]}));
    ring.rotation.x=Math.PI/2;ring.position.copy(anchor);scene.add(ring);
    const target=new THREE.Mesh(new THREE.CylinderGeometry(6.3,6.3,8,12),new THREE.MeshBasicMaterial({visible:false}));
    target.position.copy(anchor);target.position.y=0;scene.add(target);hitTargets.push(target);
    const label=document.createElement('button');
    label.type='button';label.className='pod-label';label.textContent=trigger.textContent;
    label.style.setProperty('--pod-color','#'+colors[i].toString(16));
    hero.append(label);
    function open(){
      if(preview.open)return;
      trigger.click();
      preview.addEventListener('close',()=>button.focus({preventScroll:true}),{once:true});
    }
    label.addEventListener('click',open);
    return {anchor,label,open};
  });
  const ray=new THREE.Raycaster();
  canvas.addEventListener('click',event=>{
    if(!entrance.hidden)return;
    const r=canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((event.clientX-r.left)/r.width*2-1,1-(event.clientY-r.top)/r.height*2),camera);
    const hit=ray.intersectObjects(hitTargets,false)[0];
    if(hit)markers[hitTargets.indexOf(hit.object)].open();
  });
  let paused=motion.matches, angle=.38,frame=0,previous=0,host,visible=true;
  const point=new THREE.Vector3();
  function resize(){
    const {width,height}=host.getBoundingClientRect();
    if(!width||!height)return;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(width,height,false);
    camera.aspect=width/height;camera.updateProjectionMatrix();
  }
  function draw(now){
    frame=0;
    const dt=previous?Math.min((now-previous)/1000,.08):0;
    previous=now;
    if(!paused&&!preview.open&&!document.activeElement?.matches('.pod-label'))angle+=dt*.12;
    const splash=host===entrance;
    const radius=Math.max(60,96/Math.min(camera.aspect,1.35))+(splash?15:0);
    camera.position.set(radius*Math.sin(angle),radius*.54+3*Math.sin(angle),radius*Math.cos(angle));
    camera.lookAt(0,splash?-1:4,0);
    // Keep the distant accretion disk in the sky as the foreground docks pass the camera.
    const skyAngle=angle+Math.PI-.24;
    horizon.position.set(245*Math.sin(skyAngle),splash?87:69,245*Math.cos(skyAngle));
    horizon.quaternion.copy(camera.quaternion);
    const source=splash?arrivalVideo:video;
    horizonMaterial.uniforms.footage.value=textures[splash?0:1];
    horizonMaterial.uniforms.decoded.value=source?.readyState>=2?1:0;
    horizonMaterial.uniforms.clock.value=angle*8;
    shuttle.position.set(24*Math.sin(angle*2),7,24*Math.cos(angle*2));
    shuttle.rotation.z=-angle*2;
    renderer.render(scene,camera);
    for(const {anchor,label} of markers){
      point.copy(anchor).project(camera);
      label.hidden=splash||Math.abs(point.x)>.96||Math.abs(point.y)>.91;
      label.style.left=((point.x+1)*50)+'%';label.style.top=((1-point.y)*50)+'%';
    }
    if(!paused&&!document.hidden&&visible)frame=requestAnimationFrame(draw);
  }
  function sync(){
    cancelAnimationFrame(frame);previous=0;
    const low=quality?.value==='low';
    host=entrance.hidden?hero:entrance;
    if(canvas.parentElement!==host)host.prepend(canvas);
    scene.background=new THREE.Color(0x080e1e);
    renderer.setClearColor(0x080e1e,host===entrance?0:1);
    canvas.hidden=low;hero.classList.toggle('in-flight',!low&&host===hero);
    button.hidden=low;button.textContent=paused?'Resume orbit':'Pause orbit';
    button.setAttribute('aria-pressed',String(paused));
    if(low||host===entrance)markers.forEach(m=>m.label.hidden=true);
    const bounds=host.getBoundingClientRect();visible=bounds.bottom>0&&bounds.top<innerHeight;
    if(!low&&!document.hidden&&visible){resize();frame=requestAnimationFrame(draw);}
  }
  button.addEventListener('click',()=>{paused=!paused;sync();});
  new MutationObserver(sync).observe(entrance,{attributes:true,attributeFilter:['hidden']});
  const observer=new ResizeObserver(sync);observer.observe(hero);observer.observe(entrance);
  const intersection=new IntersectionObserver(sync);intersection.observe(hero);intersection.observe(entrance);
  motion.addEventListener('change',()=>{paused=motion.matches;sync();});
  quality?.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  sync();
}
