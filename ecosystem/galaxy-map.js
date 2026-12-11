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
  quantum:   {inner:0xfdf0ff, outer:0x5fe3f2, arms:0, twist:0,   bar:.0,  thick:.04, ring:true},
};

function seeded(seed){return()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);}

function galaxyGeometry(style, seed){
  const random=seeded(seed);
  const count=5200, form=[], scatter=[], color=[], extra=[];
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
  const hero=main?.querySelector('.observatory');
  const cards=[...(main?.querySelectorAll('.grid .card')||[])];
  if(!main||!cards.length)return;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const quality=document.querySelector('#universe-quality');
  const preview=document.querySelector('#project-preview');
  const renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:'low-power'});
  const canvas=renderer.domElement;
  canvas.className='space-backdrop';canvas.setAttribute('aria-hidden','true');
  document.body.prepend(canvas);
  document.body.classList.add('space-3d');
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x03050b);
  const camera=new THREE.PerspectiveCamera(50,1,.5,2000);
  const pixelRatio={value:1};

  // Stars fill a tall column the camera descends as the page scrolls; depth gives parallax.
  const random=seeded(4021);
  const starPositions=[],starTint=[];
  const tints=[[.78,.86,1],[1,.94,.86],[1,.8,.62],[.9,.85,1]];
  for(let i=0;i<4200;i++){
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
  for(let i=0;i<16;i++){
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:cloudMap,color:nebulaColors[i%6],transparent:true,opacity:.22+random()*.18,blending:THREE.AdditiveBlending,depthWrite:false}));
    sprite.position.set((random()-.5)*900,200-random()*2300,-500-random()*350);
    sprite.scale.setScalar(260+random()*420);
    scene.add(sprite);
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

  // Letters and copy rise in as each card arrives.
  for(const card of cards){
    const title=card.querySelector('h3 .preview-open');
    if(title&&!title.querySelector('.lt')){
      const text=title.textContent;title.textContent='';title.setAttribute('aria-label',text);
      [...text].forEach((ch,i)=>{const s=document.createElement('span');s.className='lt';s.setAttribute('aria-hidden','true');s.style.setProperty('--i',i);s.textContent=ch;title.append(s);});
    }
  }
  const reveal=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting)entry.target.classList.add('in-view');}),{threshold:.25});
  cards.forEach(card=>reveal.observe(card));

  let frame=0,previous=0,clock=0,lastScroll=scrollY,speed=0,active=null;
  preview?.addEventListener('close',()=>{active=null;});
  for(const g of galaxies)g.trigger.addEventListener('click',()=>{active=g;});
  const ndc=new THREE.Vector3();
  function resize(){
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));pixelRatio.value=renderer.getPixelRatio();
    renderer.setSize(innerWidth,innerHeight,false);
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  }
  function shouldRun(){
    if(main.hidden||document.hidden||quality?.value==='low')return false;
    const heroBottom=hero?hero.getBoundingClientRect().bottom:0;
    return heroBottom<innerHeight;
  }
  function draw(now){
    frame=0;
    if(!shouldRun()){canvas.hidden=true;previous=0;return;}
    canvas.hidden=false;
    const dt=previous?Math.min((now-previous)/1000,.08):0;previous=now;
    const still=motion.matches;
    clock+=still?0:dt;
    const y=scrollY;
    speed+=(Math.min(1,Math.abs(y-lastScroll)/60)-speed)*.12;lastScroll=y;
    camera.position.set(0,-y*.09,0);
    camera.rotation.set(-.08,Math.sin(clock*.05)*.04,0);
    camera.fov=50+speed*6;camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    starMaterial.uniforms.speed.value=speed;starMaterial.uniforms.clock.value=clock;
    const worldHeight=2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
    for(const g of galaxies){
      const box=g.art.getBoundingClientRect();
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
      m.formed.value+=((still?1:arrive)-m.formed.value)*.08;
      g.hover+=((active===g?1:g.target)-g.hover)*.1;
      m.glow.value=g.hover;m.clock.value=clock;
      m.scale.value=size*14;
    }
    renderer.render(scene,camera);
    frame=requestAnimationFrame(draw);
  }
  function wake(){if(!frame&&shouldRun()){resize();previous=0;frame=requestAnimationFrame(draw);}}
  addEventListener('scroll',wake,{passive:true});
  addEventListener('resize',()=>{resize();wake();});
  document.addEventListener('visibilitychange',wake);
  quality?.addEventListener('change',wake);
  new MutationObserver(wake).observe(main,{attributes:true,attributeFilter:['hidden']});
  resize();wake();
}
