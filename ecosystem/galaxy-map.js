import * as THREE from './three.module.min.js';

// Deep space behind the destination list. Each destination is its own galaxy that
// forms as its card scrolls into view, tilts as it passes and opens the
// destination's briefing when tapped. The DOM cards stay the accessible source.
const STYLES = {
  onda:      {inner:0xd8fffb, outer:0x2fd8c8, arms:2, twist:3.2, bar:.0,  thick:.05},
  cheat:     {inner:0xfff1c6, outer:0xe39a3c, arms:4, twist:2.4, bar:.0,  thick:.06},
  abyss:     {inner:0xf0e4ff, outer:0x8a62e8, arms:3, twist:4.2, bar:.0,  thick:.05},
  gaming:    {inner:0xffe2c4, outer:0xff6a24, arms:5, twist:1.6, bar:.0,  thick:.07},
  ascension: {inner:0xe2eeff, outer:0x5d7fe0, arms:0, twist:0,   bar:.0,  thick:.32},
  nexus:     {inner:0xdaffff, outer:0xa074ff, arms:4, twist:3.45, bar:0, thick:.13},
  quantum:   {inner:0xfdf0ff, outer:0x5fe3f2, arms:0, twist:0,   bar:.0,  thick:.04, ring:true},
};

let LITE=false;
function seeded(seed){return()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);}

function galaxyGeometry(style, seed){
  const random=seeded(seed);
  const count=LITE?2800:5200, form=[], scatter=[], color=[], extra=[];
  const inner=new THREE.Color(style.inner), outer=new THREE.Color(style.outer), mixed=new THREE.Color();
  for(let i=0;i<count;i++){
    let x,y,z,r;
    if(style.ring){
      // A ring galaxy reads as a wormhole gate.
      const a=random()*Math.PI*2; r=random()<.18?random()*.22:.68+(random()-.5)*.22*random();
      x=Math.cos(a)*r; z=Math.sin(a)*r; y=(random()-.5)*style.thick;
    } else if(!style.arms){
      // Elliptical: a dense glowing core fading outwards.
      r=Math.pow(random(),1.35); const a=random()*Math.PI*2, b=Math.acos(random()*2-1);
      x=r*Math.sin(b)*Math.cos(a); z=r*Math.sin(b)*Math.sin(a)*.8; y=r*Math.cos(b)*style.thick*2;
    } else {
      r=Math.pow(random(),1.6);
      const arm=Math.floor(random()*style.arms)*Math.PI*2/style.arms;
      const spread=(random()-.5)*(.55-.35*r)+(random()-.5)*.25*random();
      let a=arm+r*style.twist+spread;
      if(style.bar&&r<style.bar){a=arm;x=(r/style.bar-.5)*style.bar*2;}
      x=Math.cos(a)*r; z=Math.sin(a)*r;
      if(style.bar&&r<style.bar){x=(random()-.5)*style.bar*2;z=(random()-.5)*.08;}
      y=(random()-.5)*style.thick*(1.2-r);
    }
    form.push(x,y,z);
    const s=1.6+random()*2.4, a=random()*Math.PI*2;
    scatter.push(Math.cos(a)*s,(random()-.5)*2.2,Math.sin(a)*s);
    mixed.copy(inner).lerp(outer,Math.min(1,r*1.35));
    const bright=.55+random()*.45;
    color.push(mixed.r*bright,mixed.g*bright,mixed.b*bright);
    extra.push(random(),(r<.12?2.2:1)*(.6+random()*1.1));
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(form,3));
  geometry.setAttribute('scatter',new THREE.Float32BufferAttribute(scatter,3));
  geometry.setAttribute('tint',new THREE.Float32BufferAttribute(color,3));
  geometry.setAttribute('extra',new THREE.Float32BufferAttribute(extra,2));
  return geometry;
}

const galaxyVertex=`attribute vec3 scatter,tint;attribute vec2 extra;
  uniform float formed,glow,pixelRatio,scale,clock;varying vec3 vTint;varying float vAlpha;
  void main(){
    float k=smoothstep(extra.x*.35,extra.x*.35+.65,formed);
    vec3 p=mix(scatter,position,k);
    vec4 mv=modelViewMatrix*vec4(p,1.);
    vTint=tint*(1.25+glow*.8);
    vAlpha=k*(.75+.25*sin(clock*1.7+extra.x*40.));
    gl_PointSize=clamp(extra.y*scale*pixelRatio*(1.+glow*.4)/-mv.z,1.,9.*pixelRatio);
    gl_Position=projectionMatrix*mv;
  }`;
const galaxyFragment=`varying vec3 vTint;varying float vAlpha;
  void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vTint*smoothstep(.5,0.,d)*vAlpha,1.);}`;

export function galaxyMap(){
  const main=document.querySelector('#universe');
  const cards=[...(main?.querySelectorAll('.grid .card')||[])];
  if(!main||!cards.length)return;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  // Phones get fewer particles and a lower render scale so scrolling stays smooth.
  const lite=matchMedia('(pointer: coarse)').matches||innerWidth<760;LITE=lite;
  const quality=document.querySelector('#universe-quality');
  const preview=document.querySelector('#project-preview');
  const renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:'low-power'});
  const canvas=renderer.domElement;
  canvas.className='space-backdrop';canvas.setAttribute('aria-hidden','true');
  document.body.prepend(canvas);
  document.body.classList.add('space-3d');
  const scene=new THREE.Scene();
  const gate=launchGate(renderer,new THREE.Camera());
  addEventListener('universe:launch',({detail})=>{
    if(!shouldRun()||motion.matches)return;
    gate.start(detail);
    document.body.classList.add('warp-active');
    wake();
  });
  scene.background=new THREE.Color(0x03050b);
  const camera=new THREE.PerspectiveCamera(50,1,.5,2000);
  const pixelRatio={value:1};

  // Stars fill a tall column the camera descends as the page scrolls; depth gives parallax.
  const random=seeded(4021);
  const starPositions=[],starTint=[];
  const tints=[[.78,.86,1],[1,.94,.86],[1,.8,.62],[.9,.85,1]];
  for(let i=0;i<(lite?2400:4200);i++){
    starPositions.push((random()-.5)*1400,300-random()*2600,-120-random()*900);
    const t=tints[Math.floor(random()*4)],b=.35+random()*.65;
    starTint.push(t[0]*b,t[1]*b,t[2]*b);
  }
  const starGeometry=new THREE.BufferGeometry();
  starGeometry.setAttribute('position',new THREE.Float32BufferAttribute(starPositions,3));
  starGeometry.setAttribute('tint',new THREE.Float32BufferAttribute(starTint,3));
  const starMaterial=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{pixelRatio,speed:{value:0},clock:{value:0}},
    vertexShader:`attribute vec3 tint;uniform float pixelRatio,speed,clock;varying vec3 vTint;
      void main(){vec4 mv=modelViewMatrix*vec4(position,1.);
        float tw=.75+.25*sin(clock*2.+position.x*.13+position.y*.07);
        vTint=tint*tw*(1.+speed*.6);
        gl_PointSize=clamp(pixelRatio*(900./-mv.z)*(1.+speed*.8),1.,6.*pixelRatio);
        gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`varying vec3 vTint;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vTint*smoothstep(.5,0.,d),1.);}`
  });
  scene.add(new THREE.Points(starGeometry,starMaterial));

  // Soft nebula clouds drawn once into a texture.
  const cloud=document.createElement('canvas');cloud.width=cloud.height=128;
  const c=cloud.getContext('2d');
  const g=c.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'rgba(255,255,255,.55)');g.addColorStop(.45,'rgba(255,255,255,.16)');g.addColorStop(1,'rgba(255,255,255,0)');
  c.fillStyle=g;c.fillRect(0,0,128,128);
  const cloudMap=new THREE.CanvasTexture(cloud);
  const nebulaColors=[0x3b2a78,0x123e5a,0x5a2440,0x1d2f6e,0x40305a,0x0f4a52];
  for(let i=0;i<(lite?7:16);i++){
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:cloudMap,color:nebulaColors[i%6],transparent:true,opacity:.22+random()*.18,blending:THREE.AdditiveBlending,depthWrite:false}));
    sprite.position.set((random()-.5)*900,200-random()*2300,-500-random()*350);
    sprite.scale.setScalar(260+random()*420);
    scene.add(sprite);
  }

  // ---------- Asteroid belt between the station and the destinations ----------
  scene.add(new THREE.HemisphereLight(0x9fb4ff,0x1a0d08,.55));
  const sun=new THREE.DirectionalLight(0xffb070,2.4);sun.position.set(-.6,.8,.35);scene.add(sun);
  const rim=new THREE.DirectionalLight(0x6fa8ff,.9);rim.position.set(.7,-.4,-.6);scene.add(rim);
  function rockGeometry(variant){
    const geometry=new THREE.IcosahedronGeometry(1,1),p=geometry.attributes.position;
    const bump=(x,y,z)=>{const h=Math.sin(x*12.9898+y*78.233+z*37.719+variant*7.31)*43758.5453;return h-Math.floor(h);};
    for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=.7+.5*bump(Math.round(x*40),Math.round(y*40),Math.round(z*40));p.setXYZ(i,x*k,y*k*.85,z*k);}
    geometry.computeVertexNormals();return geometry;
  }
  const BELT=96,DRIFT=lite?40:64,belt=[],drift=[],dummy=new THREE.Object3D();
  const beltMeshes=[0,1,2,3].map(v=>{
    const mesh=new THREE.InstancedMesh(rockGeometry(v),new THREE.MeshStandardMaterial({color:v%2?0x7d6d63:0x6b6560,flatShading:true,roughness:.95,metalness:.05}),(BELT+DRIFT)/4);
    mesh.frustumCulled=false;scene.add(mesh);return mesh;
  });
  for(let i=0;i<BELT;i++){
    const along=random();
    belt.push({mesh:beltMeshes[i%4],slot:Math.floor(i/4),along,x:(random()<.5?-1:1)*(12+random()*random()*70),jy:(random()-.5)*46,
      z:-10-along*330-random()*40,size:.5+random()*random()*4.5,axis:new THREE.Vector3(random()-.5,random()-.5,random()-.5).normalize(),spin:.2+random()*.9,angle:random()*6});
  }
  // Past the belt, scattered rocks keep drifting beside the content to the bottom of the page.
  for(let i=0;i<DRIFT;i++){
    drift.push({mesh:beltMeshes[i%4],slot:BELT/4+Math.floor(i/4),along:random(),x:(random()<.5?-1:1)*(26+random()*90),
      z:-250-random()*320,size:.5+random()*random()*3.6,axis:new THREE.Vector3(random()-.5,random()-.5,random()-.5).normalize(),spin:.1+random()*.5,angle:random()*6,phase:random()*6.28,sway:4+random()*10});
  }
  const readout=document.createElement('div');readout.className='belt-readout';readout.setAttribute('aria-hidden','true');
  readout.innerHTML='<span>Crossing the Abyss Belt</span><b>0000</b><small>km to destinations</small>';
  document.body.append(readout);
  const readoutValue=readout.querySelector('b');
  let beltTop=0,beltBottom=1,pageEnd=2000;
  // Page positions of everything the sky tracks, measured on layout changes only, so the
  // per-frame loop never reads layout while the page scrolls.
  const layout=new Map();
  function place(element){
    const box=element.getBoundingClientRect();
    layout.set(element,{top:box.top+scrollY,left:box.left,width:box.width,height:box.height});
  }
  function screenBox(element){
    const box=layout.get(element);if(!box)return {top:-1e5,bottom:-1e5,left:0,width:0,height:0};
    const top=box.top-scrollY;return {top,bottom:top+box.height,left:box.left,width:box.width,height:box.height};
  }
  function measureBelt(){
    const hero=main.querySelector('.observatory'),first=cards[0];
    const top=(hero?hero.getBoundingClientRect().bottom:0)+scrollY,end=first.getBoundingClientRect().top+scrollY;
    beltTop=Math.max(0,top-innerHeight*1.05);beltBottom=Math.max(beltTop+200,end-innerHeight*.7);
    pageEnd=Math.max(beltBottom+400,document.documentElement.scrollHeight);
    for(const card of cards)place(card.querySelector('.scene'));
    if(globe)place(globe.host);
  }

  // ---------- Holographic globe of registered members ----------
  const strip=main.querySelector('.community-strip');
  let globe=null;
  if(strip){
    const host=document.createElement('div');host.className='member-globe';
    host.innerHTML='<p class="globe-caption"><span>Pilots across the Universe</span></p>';
    strip.before(host);
    const group=new THREE.Group();scene.add(group);
    const land=[],golden=Math.PI*(3-Math.sqrt(5));
    const continent=(x,y,z)=>Math.sin(x*3.1+y*1.7)*.5+Math.sin(y*4.3-z*2.1)*.35+Math.sin(z*5.7+x*2.9)*.25+Math.sin((x+z)*9.1)*.12;
    for(let i=0;i<3400;i++){
      const y=1-i/3399*2,r=Math.sqrt(1-y*y),a=i*golden,x=Math.cos(a)*r,z=Math.sin(a)*r;
      if(continent(x,y,z)>.18)land.push(x,y,z);
    }
    const landGeometry=new THREE.BufferGeometry();landGeometry.setAttribute('position',new THREE.Float32BufferAttribute(land,3));
    const dotMaterial=(color,size)=>new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      uniforms:{tint:{value:new THREE.Color(color)},pixelRatio,size:{value:size},clock:{value:0}},
      vertexShader:`uniform float pixelRatio,size,clock;varying float vFace;
        void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vFace=dot(normalize(normalMatrix*position),vec3(0.,0.,1.));
          gl_PointSize=size*pixelRatio*(.65+.35*vFace);gl_Position=projectionMatrix*mv;}`,
      fragmentShader:`uniform vec3 tint;varying float vFace;
        void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(tint*smoothstep(.5,.1,d)*(.25+.75*smoothstep(-.2,.6,vFace)),1.);}`
    });
    const landDots=new THREE.Points(landGeometry,dotMaterial(0x5fe3f2,2.2));group.add(landDots);
    const shell=new THREE.Mesh(new THREE.SphereGeometry(1,48,32),new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      vertexShader:'varying vec3 vN;varying vec3 vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
      fragmentShader:'varying vec3 vN;varying vec3 vV;void main(){float f=pow(1.-max(dot(vN,vV),0.),2.4);gl_FragColor=vec4(vec3(.25,.75,1.)*f*.9+vec3(.02,.06,.1),1.);}'
    }));
    shell.scale.setScalar(1.02);group.add(shell);
    const ringMaterial=new THREE.MeshBasicMaterial({color:0x7fe6f0,transparent:true,opacity:.35,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
    const rings=[1.32,1.5].map((r,i)=>{const ring=new THREE.Mesh(new THREE.RingGeometry(r,r+.008,128),ringMaterial);ring.rotation.set(Math.PI/2+.32*(i?-1:1),i*.6,0);group.add(ring);return ring;});
    const members=new THREE.Group();group.add(members);
    const memberMaterial=dotMaterial(0xffc27a,7);
    const spikeMaterial=new THREE.LineBasicMaterial({color:0xffb05a,transparent:true,opacity:.75,blending:THREE.AdditiveBlending,depthWrite:false});
    let shown=-1;
    function plot(count){
      count=Math.max(0,Math.min(300,count|0));if(count===shown)return;shown=count;
      members.clear();if(!count)return;
      const pos=[],seg=[],pick=seeded(77);
      for(let i=0;i<count;i++){
        // Members appear on land, so search seeded points until one lands on a continent.
        let x=0,y=0,z=1;for(let t=0;t<40;t++){const u=pick()*2-1,a=pick()*Math.PI*2,r=Math.sqrt(1-u*u);x=Math.cos(a)*r;y=u;z=Math.sin(a)*r;if(continent(x,y,z)>.25)break;}
        pos.push(x*1.01,y*1.01,z*1.01);const h=1.12+pick()*.22;seg.push(x,y,z,x*h,y*h,z*h);
      }
      const dots=new THREE.BufferGeometry();dots.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      const lines=new THREE.BufferGeometry();lines.setAttribute('position',new THREE.Float32BufferAttribute(seg,3));
      members.add(new THREE.Points(dots,memberMaterial),new THREE.LineSegments(lines,spikeMaterial));
    }
    const counter=main.querySelector('[data-community-counter]');
    const read=()=>{const n=parseInt((counter?.textContent||'').replace(/[^0-9]/g,''),10);if(Number.isFinite(n))plot(n);};
    read();if(counter)new MutationObserver(read).observe(counter,{childList:true,characterData:true,subtree:true});
    const pings=[0,1,2].map(()=>{const ping=new THREE.Mesh(new THREE.RingGeometry(.9,1,40),new THREE.MeshBasicMaterial({color:0xffc27a,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));members.parent.add(ping);return ping;});
    globe={host,group,landDots,memberMaterial,rings,pings,spin:0};
  }

  const galaxies=cards.map((card,i)=>{
    const id=[...card.classList].find(name=>STYLES[name])||'onda';
    const style=STYLES[id];
    const material=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      uniforms:{formed:{value:0},glow:{value:0},pixelRatio,scale:{value:40},clock:{value:0}},
      vertexShader:galaxyVertex,fragmentShader:galaxyFragment
    });
    const points=new THREE.Points(galaxyGeometry(style,90+i*37),material);
    points.frustumCulled=false;
    const pivot=new THREE.Group();pivot.add(points);scene.add(pivot);
    const art=card.querySelector('.scene');
    const trigger=card.querySelector('.preview-open');
    let hover=0,target=0;
    art.setAttribute('role','button');art.tabIndex=0;art.removeAttribute('aria-hidden');
    art.setAttribute('aria-label','Explore '+trigger.textContent);
    const open=()=>trigger.click();
    art.addEventListener('click',open);
    art.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open();}});
    art.addEventListener('pointerenter',()=>target=1);art.addEventListener('pointerleave',()=>target=0);
    return {card,art,trigger,points,pivot,material,spin:(i%2?-1:1)*(.05+.02*i),phase:i*1.3,
      get hover(){return hover;},set hover(v){hover=v;},get target(){return target;}};
  });

  // Reveal as soon as any part is about to enter (a ratio threshold never fires for
  // sections taller than the screen, leaving them blank), and never leave content above
  // the viewport hidden, e.g. after jumping to a destination link.
  const reveal=new IntersectionObserver(entries=>entries.forEach(entry=>{
    const box=entry.boundingClientRect;
    if(entry.isIntersecting||(box.height&&box.bottom<0)){entry.target.classList.add('in-view');reveal.unobserve(entry.target);}
  }),{rootMargin:'0px 0px 12% 0px'});
  cards.forEach(card=>reveal.observe(card));
  for(const section of main.querySelectorAll('.member-globe,.community-strip,.service-navigation,.services,.token-disclaimer,.universe-faq')){section.classList.add('drift-in');reveal.observe(section);}
  // The globe's panel drifts up into place; re-measure once it settles.
  globe?.host.addEventListener('transitionend',event=>{if(event.target===globe.host&&event.propertyName==='transform')place(globe.host);});
  main.querySelectorAll('.service-navigation a,.services details,.faq-list details').forEach((item,i)=>item.style.setProperty('--i',i%8));

  let frame=0,previous=0,clock=0,lastScroll=scrollY,speed=0,active=null;
  // Move the existing canvas to the dialog's top layer. The preview shares
  // the map's buffers and shader and replaces its render pass while open.
  const slot=preview?.querySelector('#preview-galaxy');
  const detail=galaxies.find(g=>g.card.classList.contains('nexus'))?.points.clone();
  const portrait=new THREE.Scene(), lens=new THREE.PerspectiveCamera(46,1,.1,10);
  portrait.background=new THREE.Color(0x060914);
  lens.position.z=2.56;
  if(detail)portrait.add(detail);
  const inspecting=()=>!!(detail&&preview?.open&&slot&&!slot.hidden&&slot.clientWidth&&slot.clientHeight);
  preview?.addEventListener('close',()=>{active=null;resize();wake();});
  for(const g of galaxies)g.trigger.addEventListener('click',()=>{active=g;resize();wake();});
  if(slot)new ResizeObserver(()=>{if(inspecting()){resize();wake();}}).observe(slot);
  const ndc=new THREE.Vector3();
  let bufferWidth=0,bufferHeight=0,lost=false;
  function resize(){
    renderer.setPixelRatio(Math.min(devicePixelRatio,lite?1.15:1.5));pixelRatio.value=renderer.getPixelRatio();
    if(inspecting()&&shouldRun()){
      if(canvas.parentNode!==slot)slot.append(canvas);
      lens.aspect=slot.clientWidth/slot.clientHeight;
      lens.updateProjectionMatrix();
      renderer.setSize(slot.clientWidth,slot.clientHeight,false);
    }else{
      if(canvas.parentNode===slot)document.body.prepend(canvas);
      renderer.setSize(innerWidth,innerHeight,false);
    }
    bufferWidth=canvas.width;bufferHeight=canvas.height;
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  }
  function shouldRun(){
    return !lost&&!main.hidden&&!document.hidden&&quality?.value!=='low';
  }
  function draw(now){
    frame=0;
    if(!shouldRun()){canvas.hidden=true;document.body.classList.remove('space-3d');previous=0;return;}
    if(canvas.hidden){canvas.hidden=false;resize();document.body.classList.add('space-3d');measureBelt();}
    if(canvas.width!==bufferWidth||canvas.height!==bufferHeight||(canvas.parentNode===slot)!==inspecting())resize();
    const dt=previous?Math.min((now-previous)/1000,.08):0;previous=now;
    if(document.body.classList.contains('warp-active')){
      gate.draw(now);
      frame=requestAnimationFrame(draw);
      return;
    }
    const still=motion.matches;
    clock+=still?0:dt;
    if(canvas.parentNode===slot){
      detail.rotation.set(.82+.12*Math.sin(clock*.41),0,-.26);
      detail.rotateY(clock*.205);
      const m=detail.material.uniforms;
      m.formed.value=1;m.glow.value=.24;m.clock.value=clock;m.scale.value=5.2;
      renderer.render(portrait,lens);
      if(!still)frame=requestAnimationFrame(draw);
      return;
    }
    const y=scrollY;
    speed+=(Math.min(1,Math.abs(y-lastScroll)/60)-speed)*.12;lastScroll=y;
    const crossing=Math.min(1,Math.max(0,(y-beltTop)/(beltBottom-beltTop)));
    camera.position.set(0,-y*.09,-crossing*240);
    camera.rotation.set(-.08,Math.sin(clock*.05)*.04,0);
    camera.fov=50+speed*6;camera.updateProjectionMatrix();
    const worldHeight=2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
    camera.updateMatrixWorld();
    starMaterial.uniforms.speed.value=speed;starMaterial.uniforms.clock.value=clock;
    // Rocks line the path the camera takes through the belt.
    const yTop=-beltTop*.09,yBottom=-beltBottom*.09;
    for(const rock of belt){
      rock.angle+=rock.spin*dt*(still?0:1)*(1+speed*3);
      dummy.position.set(rock.x,yTop+(yBottom-yTop)*rock.along+rock.jy,rock.z);
      dummy.quaternion.setFromAxisAngle(rock.axis,rock.angle);dummy.scale.setScalar(rock.size);dummy.updateMatrix();
      rock.mesh.setMatrixAt(rock.slot,dummy.matrix);
    }
    const yEnd=-pageEnd*.09;
    for(const rock of drift){
      rock.angle+=rock.spin*dt*(still?0:1)*(1+speed*3);
      dummy.position.set(rock.x+Math.sin(clock*.12+rock.phase)*rock.sway,yBottom+(yEnd-yBottom)*rock.along+Math.cos(clock*.09+rock.phase)*rock.sway*.6,rock.z);
      dummy.quaternion.setFromAxisAngle(rock.axis,rock.angle);dummy.scale.setScalar(rock.size);dummy.updateMatrix();
      rock.mesh.setMatrixAt(rock.slot,dummy.matrix);
    }
    for(const mesh of beltMeshes)mesh.instanceMatrix.needsUpdate=true;
    const inBelt=crossing>0&&crossing<1;
    if(readout.classList.contains('show')!==inBelt)readout.classList.toggle('show',inBelt);
    if(inBelt){const km=String(Math.round((1-crossing)*4812)).padStart(4,'0');if(readoutValue.textContent!==km)readoutValue.textContent=km;}
    if(globe){
      const box=screenBox(globe.host),visible=box.bottom>-60&&box.top<innerHeight+60;
      globe.group.visible=visible;
      if(visible){
        const depth=70,cy=box.top+box.height*.5;
        ndc.set((box.left+box.width/2)/innerWidth*2-1,1-cy/innerHeight*2,.5).unproject(camera).sub(camera.position).normalize();
        globe.group.position.copy(camera.position).addScaledVector(ndc,depth/Math.abs(ndc.z||1));
        const size=Math.min(box.height*.36,box.width*.3)*worldHeight*depth/innerHeight;
        globe.group.scale.setScalar(size);
        globe.spin+=dt*(still?0:.18)*(1+speed*2);
        globe.group.quaternion.copy(camera.quaternion);
        globe.group.rotateX(.35+(cy/innerHeight-.5)*.5);globe.group.rotateY(globe.spin);
        globe.landDots.material.uniforms.clock.value=clock;
        globe.rings.forEach((ring,i)=>{ring.rotation.z=clock*(i?-.12:.09);});
        globe.pings.forEach((ping,i)=>{const k=(clock*.5+i/3)%1;ping.scale.setScalar(1.05+k*.9);ping.material.opacity=(1-k)*.45;ping.rotation.set(Math.PI/2,0,0);});
      }
    }
    for(const g of galaxies){
      const box=screenBox(g.art);
      const visible=box.bottom>-80&&box.top<innerHeight+80;
      g.pivot.visible=visible;
      if(!visible)continue;
      const centerY=box.top+box.height/2;
      const depth=70;
      ndc.set((box.left+box.width/2)/innerWidth*2-1,1-centerY/innerHeight*2,.5).unproject(camera).sub(camera.position).normalize();
      g.pivot.position.copy(camera.position).addScaledVector(ndc,depth/Math.abs(ndc.z||1));
      const pxToWorld=worldHeight*depth/innerHeight;
      const size=Math.min(box.height*.66,box.width*.44)*pxToWorld*(active===g?1.18:1);
      g.pivot.scale.setScalar(size);
      g.pivot.quaternion.copy(camera.quaternion);
      // Tilt as the card travels up the screen, so each galaxy turns in depth.
      const travel=centerY/innerHeight-.5;
      g.points.rotation.set(1.05+travel*.7,0,.25*Math.sin(g.phase));
      g.points.rotateY(clock*g.spin*(active===g?4:1)+g.phase);
      const arrive=Math.min(1,Math.max(0,(innerHeight-box.top)/(innerHeight*.55)));
      const m=g.material.uniforms;
      const target=still||g.card.classList.contains('in-view')?1:arrive;
      m.formed.value=Math.max(.76,m.formed.value+(target-m.formed.value)*(1-Math.exp(-dt*8)));
      g.hover+=((active===g?1:g.target)-g.hover)*.1;
      m.glow.value=g.hover;m.clock.value=clock;
      m.scale.value=size*14;
    }
    renderer.render(scene,camera);
    if(!still)frame=requestAnimationFrame(draw);
  }
  function wake(){
    if(!shouldRun()){
      cancelAnimationFrame(frame);frame=0;canvas.hidden=true;
      document.body.classList.remove('space-3d','warp-active');
      return;
    }
    if(!frame){previous=0;frame=requestAnimationFrame(draw);}
  }
  motion.addEventListener('change',wake);
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();lost=true;canvas.hidden=true;document.body.classList.remove('space-3d','warp-active');cancelAnimationFrame(frame);frame=0;});
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;wake();});
  addEventListener('scroll',wake,{passive:true});
  addEventListener('resize',()=>{resize();measureBelt();wake();});
  addEventListener('load',measureBelt);new ResizeObserver(()=>{measureBelt();wake();}).observe(main);
  document.fonts?.ready.then(measureBelt);
  document.addEventListener('visibilitychange',wake);
  quality?.addEventListener('change',wake);
  new MutationObserver(wake).observe(main,{attributes:true,attributeFilter:['hidden']});
  measureBelt();resize();wake();
}

// Reuse the map's WebGL context. The tunnel is a full-screen procedural pass.
function launchGate(renderer,camera){
  let start=0,duration=1;
  const scene=new THREE.Scene();
  const uniforms={progress:{value:0},aspect:{value:1},colorA:{value:new THREE.Color()},colorB:{value:new THREE.Color()}};
  const material=new THREE.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 pos;void main(){pos=position.xy;gl_Position=vec4(pos,0.,1.);}',
    fragmentShader:`
      varying vec2 pos;uniform float aspect,progress;uniform vec3 colorA,colorB;
      float hash(float n){return fract(sin(n*75.23)*4153.43);}
      void main(){
        vec2 p=pos*vec2(aspect,1.);
        float t=progress, speed=t*t;
        float r=max(.002,length(p)), angle=atan(p.y,p.x);
        float z=1./(r+.07);
        vec3 c=vec3(.012,.021,.056);
        for(int j=0;j<3;j++){
          float k=float(j);
          float ray=(angle+sin(z*.25+t)*.17+speed*.42)*85.+k*37.;
          float seed=hash(floor(ray)+k*41.);
          float s=fract(z*(.3+seed*.5)-speed*(3.+k*1.5)+seed*9.);
          float line=(1.-smoothstep(.01,.21,abs(fract(ray)-.5)))*pow(s,6.-speed*4.);
          c+=mix(colorA,colorB,seed)*line*(.12+seed)*smoothstep(.03,.24,r);
        }
        float gate=.11+1.7*pow(t,3.);
        c+=mix(colorA,colorB,.5+.5*sin(angle*3.+t*5.))*.016/(.008+abs(r-gate));
        c+=colorA*(.07+t*.22)/(.14+r);
        c+=vec3(.94,.97,1.)*(1.-smoothstep(.0,.15+t*.19,r))*.8;
        gl_FragColor=vec4(c*(1.-smoothstep(.74,1.,t)),1.);
      }`
  });
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);
  mesh.frustumCulled=false;
  scene.add(mesh);
  return {
    start(detail){
      const style=STYLES[detail.id]||STYLES.abyss;
      start=performance.now();duration=detail.duration;
      uniforms.colorA.value.set(style.outer);
      uniforms.colorB.value.set(style.inner);
    },
    draw(now){
      uniforms.progress.value=THREE.MathUtils.clamp((now-start)/duration,0,1);
      uniforms.aspect.value=innerWidth/innerHeight;
      renderer.render(scene,camera);
    }
  };
}
