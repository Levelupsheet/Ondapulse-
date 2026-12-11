import * as THREE from './three.module.min.js';

export function stationFlight(button) {
  const hero = button.closest('.observatory');
  const renderer = new THREE.WebGLRenderer({antialias:true, powerPreference:'low-power'});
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
  if(video){
    const texture=new THREE.VideoTexture(video);
    texture.colorSpace=THREE.SRGBColorSpace;
    const sky=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,fog:false,blending:THREE.AdditiveBlending,depthWrite:false}));
    sky.position.set(-100,85,-270);sky.scale.set(330,186,1);scene.add(sky);
  }
  let active=false, visible=true, angle=.38, frame=0,previous=0;
  function resize(){
    const {width,height}=hero.getBoundingClientRect();
    if(!width||!height)return;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(width,height,false);
    camera.aspect=width/height;camera.updateProjectionMatrix();
  }
  function draw(now){
    const dt=previous?Math.min((now-previous)/1000,.08):0;
    previous=now;angle+=dt*.14;
    const radius=(camera.aspect<1.3?70:57)+5*Math.cos(angle*2);
    camera.position.set(radius*Math.sin(angle),16+8*Math.sin(angle*.95),radius*Math.cos(angle));
    camera.lookAt(0,6,0);renderer.render(scene,camera);
    frame=requestAnimationFrame(draw);
  }
  function sync(){
    cancelAnimationFrame(frame);previous=0;
    if(active&&visible&&!document.hidden){resize();frame=requestAnimationFrame(draw);}
  }
  function setActive(value){
    active=value;canvas.hidden=!active;hero.classList.toggle('in-flight',active);
    button.textContent=active?'Return to observatory':'Fly around the station';
    button.setAttribute('aria-pressed',String(active));sync();
  }
  new ResizeObserver(()=>{if(active)resize();}).observe(hero);
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();}).observe(hero);
  document.addEventListener('visibilitychange',sync);
  canvas.addEventListener('webglcontextlost',()=>{setActive(false);button.disabled=true;hero.querySelector('.flight-status').textContent='3D flight is unavailable on this device.';});
  return {toggle(){setActive(!active);}};
}
