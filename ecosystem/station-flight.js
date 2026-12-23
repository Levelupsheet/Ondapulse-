import * as THREE from './three.module.min.js';

export function stationFlight(button) {
  const hero = button.closest('.observatory');
  const destinations=[...hero.closest('main').querySelectorAll('.card .preview-open')];
  const renderer = new THREE.WebGLRenderer({alpha:true,antialias:!matchMedia("(pointer: coarse)").matches, powerPreference:'low-power'});
  const canvas = renderer.domElement;
  canvas.className = 'station-view';
  canvas.setAttribute('aria-hidden','true');
  canvas.hidden = true;
  hero.append(canvas);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x03050b);
  scene.fog = new THREE.FogExp2(0x101a30,.0036);
  const camera = new THREE.PerspectiveCamera(49,1,.2,1400);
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
  for(let i=0;i<destinations.length;i++){
    const a=i*2*Math.PI/destinations.length,x=32*Math.sin(a),z=32*Math.cos(a);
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
  // Layered starfield: near, mid and far shells give parallax as the camera orbits,
  // and a denser band reads as the galactic plane. Each star twinkles on its own phase.
  let seed=103;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const starPositions=[],starData=[];
  const tints=[[.75,.85,1],[1,.95,.88],[1,.82,.62],[.86,.9,1]];
  for(let i=0;i<3400;i++){
    const band=i>=2200;
    let a=random()*Math.PI*2,y=random()*2-1;
    if(band)y=(random()+random()+random()-1.5)*.16;
    const r=Math.sqrt(Math.max(0,1-y*y)),d=360+random()*460;
    const v=new THREE.Vector3(r*Math.sin(a),y,r*Math.cos(a)).applyAxisAngle(new THREE.Vector3(1,0,.35).normalize(),band?.52:0);
    starPositions.push(v.x*d,v.y*d,v.z*d);
    const t=tints[Math.floor(random()*tints.length)],bright=band?.35+random()*.5:.45+random()*.55;
    starData.push(t[0]*bright,t[1]*bright,t[2]*bright,(band?.9:1.2)+random()*random()*3.4,random()*6.283);
  }
  const starGeometry=new THREE.BufferGeometry();
  starGeometry.setAttribute('position',new THREE.Float32BufferAttribute(starPositions,3));
  const packed=new Float32Array(starData);
  starGeometry.setAttribute('tint',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(packed,5),3,0));
  starGeometry.setAttribute('size',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(packed,5),1,3));
  starGeometry.setAttribute('phase',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(packed,5),1,4));
  const pixelRatio={value:1};
  const starMaterial=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{clock:{value:0},pixelRatio},
    vertexShader:`attribute vec3 tint;attribute float size,phase;uniform float clock,pixelRatio;varying vec3 vTint;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        float twinkle=.72+.28*sin(clock*(1.3+fract(phase)*2.2)+phase*7.);
        vTint=tint*twinkle;
        gl_PointSize=clamp(size*pixelRatio*(760./-mv.z),1.2,8.*pixelRatio);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`varying vec3 vTint;
      void main(){float d=length(gl_PointCoord-.5);float core=smoothstep(.5,.0,d);vec3 c=vTint*core*core*2.2;gl_FragColor=vec4(c,max(c.r,max(c.g,c.b)));}`
  });
  const starfield=new THREE.Points(starGeometry,starMaterial);
  starfield.renderOrder=-2;starfield.frustumCulled=false;scene.add(starfield);

  // Drifting dust that catches the black hole's light, close enough to stream past the lens.
  const dustPositions=[];
  for(let i=0;i<420;i++)dustPositions.push((random()-.5)*260,(random()-.4)*120,(random()-.5)*260,random()*6.283);
  const dustGeometry=new THREE.BufferGeometry();
  const dustBuffer=new THREE.InterleavedBuffer(new Float32Array(dustPositions),4);
  dustGeometry.setAttribute('position',new THREE.InterleavedBufferAttribute(dustBuffer,3,0));
  dustGeometry.setAttribute('phase',new THREE.InterleavedBufferAttribute(dustBuffer,1,3));
  const dustMaterial=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{clock:{value:0},pixelRatio},
    vertexShader:`attribute float phase;uniform float clock,pixelRatio;varying float glow;
      void main(){
        vec3 p=position;
        p.y+=mod(clock*1.6+phase*20.,120.)-60.;
        p.x+=sin(clock*.3+phase*4.)*6.;p.z+=cos(clock*.27+phase*3.)*6.;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        glow=(.45+.55*sin(clock*1.7+phase*9.))*smoothstep(260.,40.,-mv.z);
        gl_PointSize=clamp(pixelRatio*(150./-mv.z)*(1.+fract(phase)),1.,9.*pixelRatio);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`varying float glow;
      void main(){float d=length(gl_PointCoord-.5);vec3 c=vec3(1.,.66,.34)*glow*smoothstep(.5,0.,d);gl_FragColor=vec4(c,max(c.r,c.g));}`
  });
  // Add light without writing opaque alpha, so the page's shared starfield shows through.
  for(const material of [dustMaterial,starMaterial]){
    material.blending=THREE.CustomBlending;material.blendSrc=material.blendDst=THREE.OneFactor;
    material.blendSrcAlpha=THREE.OneFactor;material.blendDstAlpha=THREE.OneMinusSrcAlphaFactor;
  }
  const dust=new THREE.Points(dustGeometry,dustMaterial);
  dust.frustumCulled=false;scene.add(dust);

  // A real 3D black hole: each pixel of a bounding sphere traces a light ray that
  // bends around the event horizon, so the far side of the accretion disk arcs over
  // the shadow. The disk spins in the same sense as the station appears to turn.
  const BOUND=12.;
  const holeMaterial=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{clock:{value:0},center:{value:new THREE.Vector3()},basis:{value:new THREE.Matrix3()},invUnit:{value:1}},
    vertexShader:`varying vec3 world;void main(){vec4 w=modelMatrix*vec4(position,1.);world=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`precision highp float;
      varying vec3 world;uniform float clock,invUnit;uniform vec3 center;uniform mat3 basis;
      const float BOUND=${BOUND.toFixed(1)},INNER=2.6,OUTER=9.5,SPIN=-1.;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
      float fbm(vec2 p){return noise(p)*.55+noise(p*2.3+7.1)*.3+noise(p*5.1+3.7)*.15;}
      vec2 turn(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(p.x*c+p.y*s,-p.x*s+p.y*c);}
      // Gas orbits faster near the hole. Two phases cross-fade so the spiral never winds tight.
      float gas(vec2 p,float r,float omega){
        float period=36.,t1=mod(clock,period),t2=mod(clock+period*.5,period);
        float w=abs(t1/period*2.-1.);
        vec2 q=p*vec2(1.)*1.15;
        float a=fbm(turn(q,-omega*t1)*1.4+vec2(r*.9,0.)),b=fbm(turn(q,-omega*t2)*1.4+vec2(r*.9,5.3));
        return mix(a,b,w);
      }
      void main(){
        vec3 ro=basis*(cameraPosition-center)*invUnit;
        vec3 rd=normalize(basis*(world-cameraPosition));
        float b=dot(ro,rd),c=dot(ro,ro)-BOUND*BOUND,disc=b*b-c;
        if(disc<0.)discard;
        vec3 pos=ro+rd*max(0.,-b-sqrt(disc)),vel=rd;
        vec3 col=vec3(0.);float alpha=0.,closest=99.;bool captured=false;
        for(int i=0;i<120;i++){
          float r2=dot(pos,pos),r=sqrt(r2);
          if(r<1.){captured=true;break;}
          closest=min(closest,r);
          float h2=dot(cross(pos,vel),cross(pos,vel));
          float dt=clamp(.07*r,.035,.55);
          vec3 prev=pos;
          vel+=-1.5*h2*pos/(r2*r2*r)*dt;
          pos+=vel*dt;
          if(prev.y*pos.y<0.){
            vec3 p=mix(prev,pos,prev.y/(prev.y-pos.y));
            float dr=length(p.xz);
            if(dr>INNER-.4&&dr<OUTER){
              float speed=min(sqrt(.5/dr),.62);
              float omega=SPIN*speed/dr*1.8;
              float density=gas(p.xz,dr,omega);
              float edge=smoothstep(INNER-.4,INNER+.5,dr)*(1.-smoothstep(OUTER-3.5,OUTER,dr));
              vec3 flow=SPIN*vec3(p.z,0.,-p.x)/dr;
              float cosine=dot(flow,-normalize(vel));
              float doppler=pow(clamp(1./((1.-speed*cosine)/sqrt(1.-speed*speed)),.2,2.4),3.);
              float heat=pow(INNER/dr,1.25);
              vec3 tone=mix(vec3(.9,.28,.07),vec3(1.,.82,.55),heat);
              tone=mix(tone,vec3(1.,.97,.92),heat*heat*.6);
              float intensity=edge*(.35+density*1.25)*heat*1.9*doppler*sqrt(max(0.,1.-1./dr));
              float a=clamp(edge*(.25+density*.9)*min(1.,heat*2.2),0.,.93);
              col+=(1.-alpha)*tone*intensity;
              alpha+=(1.-alpha)*a;
              if(alpha>.97)break;
            }
          }
          if(r>BOUND+.3&&dot(pos,vel)>0.)break;
        }
        float ring=captured?0.:exp(-abs(closest-1.55)*7.)*.9+exp(-(closest-1.)*1.1)*.18;
        col+=(1.-alpha)*vec3(1.,.72,.42)*ring;
        float outAlpha=captured?1.:clamp(alpha+ring*.8,0.,1.);
        col=1.-exp(-col*1.25);
        float fade=1.-smoothstep(BOUND*.82,BOUND,length(cross(ro,rd)));
        gl_FragColor=vec4(col,outAlpha*fade);
      }`
  });
  const hole=new THREE.Mesh(new THREE.SphereGeometry(1,48,32),holeMaterial);
  hole.renderOrder=-1;hole.frustumCulled=false;scene.add(hole);
  const holeFrame=new THREE.Object3D();
  const toCamera=new THREE.Vector3(),forward=new THREE.Vector3(),upward=new THREE.Vector3(),sideways=new THREE.Vector3();
  const tilt=new THREE.Quaternion(),wobble=new THREE.Quaternion(),basisMatrix=new THREE.Matrix4();
  // Keep the black hole framed in the upper sky for any screen shape; the station
  // sweeps past in front of it while the disk turns the same way.
  function placeHole(splash,clock){
    const half=THREE.MathUtils.degToRad(camera.fov/2);
    const halfX=Math.atan(Math.tan(half)*camera.aspect);
    const distance=330;
    camera.getWorldDirection(forward);
    sideways.crossVectors(forward,camera.up).normalize();
    upward.crossVectors(sideways,forward).normalize();
    const lift=Math.tan(half)*(splash?.42:.5),shift=Math.tan(halfX)*(splash?.08:.22);
    toCamera.copy(forward).addScaledVector(upward,lift).addScaledVector(sideways,shift).normalize();
    hole.position.copy(camera.position).addScaledVector(toCamera,distance);
    const outer=distance*Math.min(Math.tan(halfX)*(splash?1.0:.9),Math.tan(half)*(splash?.62:.48));
    const unit=outer/9.5;
    hole.scale.setScalar(unit*BOUND);
    holeFrame.position.copy(hole.position);
    holeFrame.lookAt(camera.position);
    tilt.setFromAxisAngle(new THREE.Vector3(1,0,0),.13+.05*Math.sin(clock*.11));
    wobble.setFromAxisAngle(new THREE.Vector3(0,0,1),-.18+.05*Math.sin(clock*.07));
    holeFrame.quaternion.multiply(wobble).multiply(tilt);
    holeFrame.updateMatrixWorld();
    basisMatrix.copy(holeFrame.matrixWorld).invert();
    holeMaterial.uniforms.basis.value.setFromMatrix4(basisMatrix);
    holeMaterial.uniforms.center.value.copy(hole.position);
    holeMaterial.uniforms.invUnit.value=1/unit;
    holeMaterial.uniforms.clock.value=clock;
  }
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

  const colors=[0x64eee1,0xb6a2ff,0x8cd8ff,0xf3a3dc,0x5fe3f2,0xb684ff];
  const hitTargets=[];
  const focus={index:-1,amount:0};
  const pulseGeometry=new THREE.TorusGeometry(4.5,.09,6,48);
  const beamGeometry=new THREE.CylinderGeometry(3.6,4.4,14,24,1,true);
  const compact=matchMedia('(max-width:850px), (pointer:coarse) and (orientation:portrait)');
  const menu=document.createElement('nav');
  menu.className='dock-menu';
  menu.setAttribute('aria-label','Station destinations');
  menu.innerHTML='<h2>Choose your destination</h2>';
  hero.append(menu);
  const markers=destinations.map((trigger,i)=>{
    const a=i*2*Math.PI/destinations.length;
    const anchor=new THREE.Vector3(32*Math.sin(a),5,32*Math.cos(a));
    const ring=new THREE.Mesh(new THREE.TorusGeometry(4.5,.15,6,48),new THREE.MeshBasicMaterial({color:colors[i]}));
    ring.rotation.x=Math.PI/2;ring.position.copy(anchor);scene.add(ring);
    // A pulse ring and a soft light column mark each dock.
    const pulse=new THREE.Mesh(pulseGeometry,new THREE.MeshBasicMaterial({color:colors[i],transparent:true,opacity:0,depthWrite:false}));
    pulse.rotation.x=Math.PI/2;pulse.position.copy(anchor);scene.add(pulse);
    const beam=new THREE.Mesh(beamGeometry,new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,side:THREE.DoubleSide,
      blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneMinusSrcAlphaFactor,
      uniforms:{tint:{value:new THREE.Color(colors[i])},clock:{value:0},power:{value:.5}},
      vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 vUv;uniform vec3 tint;uniform float clock,power;
        void main(){float rise=fract(vUv.y*2.-clock*.6);float a=pow(1.-vUv.y,1.6)*(.35+.65*smoothstep(.0,.15,rise)*smoothstep(.6,.15,rise))*power;
          vec3 c=tint*a*.55;gl_FragColor=vec4(c,max(c.r,max(c.g,c.b))*.6);}`
    }));
    beam.position.copy(anchor);beam.position.y+=7;scene.add(beam);
    const target=new THREE.Mesh(new THREE.CylinderGeometry(6.3,6.3,8,12),new THREE.MeshBasicMaterial({visible:false}));
    target.position.copy(anchor);target.position.y=0;scene.add(target);hitTargets.push(target);
    const label=document.createElement('button');
    const name=trigger.closest('article').querySelector('h1')?.textContent||trigger.textContent;
    label.type='button';label.className='pod-label';label.setAttribute('aria-label',name);
    // Anchored at the corner and moved with translate, so following the orbit never relayouts.
    label.style.left=label.style.top='0';
    label.style.setProperty('--pod-color','#'+colors[i].toString(16).padStart(6,'0'));
    label.style.setProperty('--pod-delay',(i*.9)+'s');
    const text=document.createElement('span');text.className='pod-text';text.textContent=name;
    const dot=document.createElement('i');dot.setAttribute('aria-hidden','true');
    label.append(dot,text);
    // Decode the name like an incoming transmission.
    let decoding=0;
    function decode(delay=0){
      if(motion.matches||compact.matches)return;
      clearInterval(decoding);const started=performance.now()+delay,glyphs='▚▞▙▟◢◣◤◥01<>/\\';
      decoding=setInterval(()=>{
        const t=(performance.now()-started)/700;
        if(t<0)return;
        if(t>=1){text.textContent=name;clearInterval(decoding);return;}
        const settled=Math.floor(name.length*t);
        text.textContent=[...name].map((ch,k)=>k<settled||ch===' '?ch:glyphs[Math.floor(Math.random()*glyphs.length)]).join('');
      },45);
    }
    label.addEventListener('pointerenter',()=>decode());label.addEventListener('focus',()=>decode());
    menu.append(label);
    function open(){
      if(preview.open||focus.index>=0)return;
      // Fly to the dock, then open its briefing.
      focus.index=i;focus.since=performance.now();
      setTimeout(()=>{
        trigger.click();
        preview.addEventListener('close',()=>{focus.index=-1;label.focus({preventScroll:true});},{once:true});
      },motion.matches?0:750);
    }
    label.addEventListener('click',open);
    return {anchor,label,open,decode,pulse,beam,phase:i/destinations.length};
  });
  const ray=new THREE.Raycaster();
  canvas.addEventListener('click',event=>{
    if(!entrance.hidden)return;
    const r=canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((event.clientX-r.left)/r.width*2-1,1-(event.clientY-r.top)/r.height*2),camera);
    const hit=ray.intersectObjects(hitTargets,false)[0];
    if(hit)markers[hitTargets.indexOf(hit.object)].open();
  });
  let paused=motion.matches, angle=.38,frame=0,previous=0,host,visible=true,clock=0,emerge=0,lastFocus=0,shared=false;
  let bufferWidth=0,bufferHeight=0,hostWidth=0,hostHeight=0,lost=false;
  const lookPoint=new THREE.Vector3(),flyTo=new THREE.Vector3();
  const point=new THREE.Vector3();
  function resize(){
    const {width,height}=host.getBoundingClientRect();
    if(!width||!height)return;
    renderer.setPixelRatio(Math.min(devicePixelRatio,matchMedia('(pointer: coarse)').matches?1.2:1.5));pixelRatio.value=renderer.getPixelRatio();renderer.setSize(width,height,false);
    bufferWidth=canvas.width;bufferHeight=canvas.height;hostWidth=width;hostHeight=height;
    camera.aspect=width/height;camera.updateProjectionMatrix();
  }
  function draw(now){
    frame=0;
    if(lost)return;
    // Anything that resizes the canvas behind the renderer's back clears it and strands
    // the viewport at the old size; re-fit before drawing so the scene stays framed.
    if(canvas.width!==bufferWidth||canvas.height!==bufferHeight)resize();
    const dt=previous?Math.min((now-previous)/1000,.08):0;
    previous=now;
    if(!paused)angle+=dt*.12;
    clock+=dt;
    emerge=Math.max(0,emerge-dt/2.2);
    const radius=Math.max(60,96/Math.min(camera.aspect,1.35));
    const rise=emerge*emerge*(3-2*emerge);
    camera.position.set(radius*(1+.8*rise)*Math.sin(angle-rise*.7),radius*(.54+.55*rise)+3*Math.sin(angle),radius*(1+.8*rise)*Math.cos(angle-rise*.7));
    focus.amount+=((focus.index>=0?1:0)-focus.amount)*Math.min(1,dt*3.2);
    const pull=focus.amount*focus.amount*(3-2*focus.amount);
    const look=lookPoint.set(0,4,0);
    if(focus.index>=0||pull>.001){
      const dock=markers[Math.max(0,focus.index>=0?focus.index:lastFocus)].anchor;
      if(focus.index>=0)lastFocus=focus.index;
      flyTo.copy(dock).setY(0).normalize().multiplyScalar(dock.length()+20).setY(16);
      camera.position.lerp(flyTo,pull*.85);
      look.lerp(dock,pull);
    }
    if(compact.matches)camera.setViewOffset(hostWidth,hostHeight,0,Math.min(130,hostHeight*.14),hostWidth,hostHeight);
    else if(camera.view?.enabled)camera.clearViewOffset();
    camera.lookAt(look);
    // placeHole reads the camera's world matrix; refresh it now rather than using the
    // previous frame's (identity on the very first frame, which put the hole off-screen).
    camera.updateMatrixWorld();
    placeHole(false,clock);
    starMaterial.uniforms.clock.value=dustMaterial.uniforms.clock.value=clock;
    starfield.rotation.y-=dt*.0035;
    starfield.visible=!shared;
    shuttle.position.set(24*Math.sin(angle*2),7,24*Math.cos(angle*2));
    shuttle.rotation.z=-angle*2;
    renderer.render(scene,camera);
    if(!hero.classList.contains('in-flight'))hero.classList.add('in-flight');
    const reach=camera.position.length();
    markers.forEach((m,i)=>{
      const {anchor,label}=m;
      // Front docks read larger and brighter; far docks recede. Labels bob with their beacon.
      const near=THREE.MathUtils.clamp(1-(camera.position.distanceTo(anchor)-(reach-34))/68,0,1);
      point.copy(anchor);point.y+=7+Math.sin(clock*1.3+i*1.7)*.7;point.project(camera);
      const hidden=!compact.matches&&(emerge>.15||focus.amount>.2||Math.abs(point.x)>.96||Math.abs(point.y)>.91);
      if(label.hidden!==hidden)label.hidden=hidden;
      if(!hidden&&!compact.matches){
        // Only touch styles that changed, so an idle orbit does not restyle every frame.
        const pos=((point.x+1)*.5*hostWidth).toFixed(1)+'px '+((1-point.y)*.5*hostHeight).toFixed(1)+'px',depth=near.toFixed(2),layer=String(1+Math.round(near*10));
        if(m.pos!==pos){m.pos=pos;label.style.translate=pos;}
        if(m.depth!==depth){m.depth=depth;label.style.setProperty('--near',depth);}
        if(m.layer!==layer){m.layer=layer;label.style.zIndex=layer;}
      }
      const beat=(clock*.45+m.phase)%1;
      m.pulse.scale.setScalar(1+beat*1.5);m.pulse.material.opacity=(1-beat)*.75;
      m.beam.material.uniforms.clock.value=clock+i;
      m.beam.material.uniforms.power.value=.35+.65*near+(focus.index===i?1:0);
    });
    if(!paused&&!document.hidden&&visible)frame=requestAnimationFrame(draw);
  }
  // iOS can drop WebGL contexts under memory pressure; resume once it is restored.
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();lost=true;sync();});
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;bufferWidth=bufferHeight=0;sync();});
  function sync(){
    cancelAnimationFrame(frame);previous=0;
    const low=lost||quality?.value==='low'||!hero.closest('details').open;
    host=hero;
    if(canvas.parentElement!==host)host.prepend(canvas);
    // With the page-wide space backdrop running, draw over it rather than a second sky.
    shared=document.body.classList.contains('space-3d');
    scene.background=shared?null:new THREE.Color(0x03050b);
    renderer.setClearColor(0x03050b,shared?0:1);
    canvas.hidden=low;hero.classList.toggle('static-view',low);
    if(low)hero.classList.remove('in-flight');
    button.hidden=true;
    if(low)markers.forEach(m=>m.label.hidden=true);
    const bounds=host.getBoundingClientRect();visible=!main.hidden&&bounds.bottom>0&&bounds.top<innerHeight&&!document.body.classList.contains("warp-active");
    if(!low&&!document.hidden&&visible){resize();frame=requestAnimationFrame(draw);}
  }
  // The title burns away over the station: swoop down into orbit as it clears.
  addEventListener('universe:emerge',()=>{emerge=1;markers.forEach((m,i)=>m.decode(1900+i*140));});
  new MutationObserver(sync).observe(entrance,{attributes:true,attributeFilter:['hidden']});
  const observer=new ResizeObserver(sync);observer.observe(hero);observer.observe(entrance);
  const intersection=new IntersectionObserver(sync);intersection.observe(hero);intersection.observe(entrance);
  motion.addEventListener('change',()=>{paused=motion.matches;sync();});
  hero.closest('details').addEventListener('toggle',sync);
  quality?.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});
  sync();
}
