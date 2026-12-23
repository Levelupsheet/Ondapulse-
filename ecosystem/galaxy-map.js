import * as THREE from './three.module.min.js';

// Galaxies hover above the five docks. The launch tunnel uses the same renderer.
const STYLES = {
  onda:      {inner:0xd8fffb, outer:0x2fd8c8, arms:2, twist:3.2, bar:.0,  thick:.05},
  abyss:     {inner:0xffecd9, outer:0xffb469, arms:3, twist:4.2, bar:.0,  thick:.05},
  gaming:    {inner:0xf1e4ff, outer:0xbb9bff, arms:5, twist:1.6, bar:.0,  thick:.07},
  ascension: {inner:0xffdfeb, outer:0xff92b6, arms:0, twist:0,   bar:.0,  thick:.32},
  quantum:   {inner:0xfdf0ff, outer:0x5fe3f2, arms:0, twist:0,   bar:.0,  thick:.04, ring:true},
};

function seeded(seed){return()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);}

function galaxyGeometry(style, seed){
  const random=seeded(seed);
  const count=460, form=[], scatter=[], color=[], extra=[];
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
  void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vTint*(1.-smoothstep(.0,.5,d))*vAlpha,.58);}`;

export function dockGalaxy(id,index){
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{formed:{value:1},glow:{value:0},pixelRatio:{value:1},scale:{value:135},clock:{value:0}},
    vertexShader:galaxyVertex,fragmentShader:galaxyFragment
  });
  const galaxy=new THREE.Points(galaxyGeometry(STYLES[id],90+index*37),material);
  galaxy.scale.setScalar(3.9);
  return galaxy;
}

export function launchGate(renderer,camera){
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
