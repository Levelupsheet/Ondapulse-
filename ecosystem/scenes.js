// Deterministic artwork keeps the fallback available offline and free of media licenses.
function paint(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const scale=Math.min(devicePixelRatio || 1,1.5);
  if(canvas.width===Math.round(w*scale)&&canvas.height===Math.round(h*scale))return;
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  const c=canvas.getContext('2d');
  if(!c)return;
  c.scale(scale,scale);
  let seed=19071;
  const rnd=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const line=(points,color,width=1)=>{c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=width;c.stroke();};
  const disk=(x,y,r,fill)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();};
  const kind=canvas.dataset.scene;
  for(let i=0;i<(kind?105:550);i++)disk(rnd()*w,rnd()*h,rnd()*1.15+.15,'rgba(234,224,215,'+(rnd()*.65+.12)+')');
  if(!kind)return;
  c.translate(w*.5,h*.47);
  const k=Math.min(w/400,h/158);c.scale(k,k);
  if(kind==='onda'){
    for(let i=0;i<25;i++){
      const wave=[];
      for(let x=-280;x<=280;x+=4)wave.push([x,16*Math.sin(x/41+i*.09)+22*Math.cos(x/100+i*.09)+i*2.3-28]);
      line(wave,'rgba(68,241,226,'+(.25+i*.016)+')');
    }
  }else if(kind==='cheat'){
    c.shadowColor='#ffab40';c.shadowBlur=12;
    for(let i=0;i<80;i++)disk(rnd()*400-200,rnd()*155-78,rnd()*1.6,'#e39947');
    c.rotate(.33);line([[0,-63],[5,22],[0,32],[-5,22],[0,-63]],'#ffde8b',2);
    line([[-22,28],[0,21],[22,28]],'#ffc568',5);line([[0,25],[0,57]],'#e6a84c',6);disk(0,58,5,'#fee4a3');
  }else if(kind==='abyss'){
    const glow=c.createRadialGradient(-28,-14,2,0,0,56);glow.addColorStop(0,'#ccb6ff');glow.addColorStop(.58,'#574290');glow.addColorStop(1,'#100f22');
    disk(0,0,47,glow);c.rotate(-.24);
    for(let i=0;i<460;i++){const a=rnd()*Math.PI*2,r=62+rnd()*52,x=r*Math.cos(a),y=r*.23*Math.sin(a);if(y<0&&x*x+y*y<2209)continue;disk(x,y,rnd()*1.4+.4,'#b89ae1');}
  }else if(kind==='ascension'){
    const planet=c.createRadialGradient(-35,44,5,0,100,115);
    planet.addColorStop(0,'#bddbff');planet.addColorStop(.4,'#526793');planet.addColorStop(1,'#12172d');
    disk(0,110,113,planet);
    line([[-45,5],[0,-30],[43,7],[5,-3],[0,8],[-5,-3],[-45,5]],'#ae96ff',3);
  }else if(kind==='nexus'){
    // Keep the same spiral and core when WebGL is unavailable.
    c.rotate(-.28);
    const halo=c.createRadialGradient(0,0,0,0,0,101);
    halo.addColorStop(0,'#ffffff');halo.addColorStop(.05,'#c3faff');halo.addColorStop(.2,'#5182fc52');halo.addColorStop(1,'#4521a500');
    disk(0,0,102,halo);
    c.globalCompositeOperation='lighter';
    for(let i=0;i<2900;i++){
      const r=rnd()**1.35, a=i*Math.PI/2+3.45*r+(rnd()-.5)*.54;
      disk(113*r*Math.cos(a),65*r*Math.sin(a)+(rnd()-.5)*11,.4+rnd()**3*1.12,r<.16?'#e7ffffcc':r<.51?'#62cbff9e':'#a488ff9c');
    }
  }else if(kind==='quantum'){
    for(let i=0;i<8;i++){
      const r=12+i*i*2.8,x=45-i*7;
      c.beginPath();c.ellipse(x,0,r,r*.68,-.35,0,Math.PI*2);
      c.strokeStyle=i%2?'#93ecf5':'#ae96ff';c.lineWidth=1+i*.18;c.stroke();
    }
  }else{
    c.shadowColor='#ff681d';c.shadowBlur=12;
    const outline=[[-71,20],[-57,-26],[-42,-34],[-21,-31],[-12,-25],[12,-25],[21,-31],[42,-34],[57,-26],[71,20],[69,34],[58,39],[33,15],[-33,15],[-58,39],[-69,34],[-71,20]];
    line(outline,'#ff914e',3);line([[-46,-9],[-26,-9]],'#ffd3a0',3);line([[-36,-19],[-36,1]],'#ffd3a0',3);disk(35,-13,3,'#ffb070');disk(45,-5,3,'#ffb070');
  }
}
// Only the 2D artwork canvases. Resizing any other canvas here would clear it, and on a
// WebGL canvas (station, page backdrop, splash depth) it leaves the renderer's viewport
// at the old size, so the scene draws shrunk into one corner until something resizes it.
export function drawScenes(){document.querySelectorAll('canvas[data-scene],canvas.sky').forEach(paint);}


// A small WebGL scene traces rays against a sphere and a tilted orbital disc.
// The DOM destination links and 2D stars remain usable if graphics are unavailable.
export function createGalaxyDepth(canvas) {
  const gl = canvas.getContext('webgl', {alpha: true, antialias: false, powerPreference: 'low-power'});
  if (!gl) return null;
  const vertex = 'attribute vec2 position; void main(){gl_Position=vec4(position,0.,1.);}';
  const fragment = `
    precision mediump float;
    uniform vec2 resolution;
    uniform vec2 pointer;
    void main(){
      vec2 uv=(gl_FragCoord.xy-resolution*.5)/resolution.y;
      vec3 eye=vec3(pointer*.18,3.);
      vec3 ray=normalize(vec3(uv,-1.));
      vec3 normal=normalize(vec3(.16,.71,.68));
      float denom=dot(ray,normal);
      float t=-dot(eye,normal)/denom;
      vec3 p=eye+t*ray;
      float radius=length(p);
      float a=(radius-.73)*9., c=(radius-1.02)*19., r=(radius-.53)*35.;
      float stripe=exp(-a*a)*.78+exp(-c*c)*.22;
      float rim=exp(-r*r);
      vec3 col=vec3(.27,.54,.83)*stripe+vec3(.64,.43,.95)*rim*.55;
      float b=dot(eye,ray);
      float d=b*b-dot(eye,eye)+.19;
      float silhouette=step(0.,d)*step(b,0.);
      float l=exp(-abs(length(cross(eye,ray))-.435)*24.);
      col=mix(col,vec3(.015,.02,.04),silhouette);
      col+=vec3(.36,.64,.92)*l*.6;
      float opacity=clamp(max(max(col.r,col.g),col.b)*1.5+silhouette*.5,0.,1.);
      gl_FragColor=vec4(col,opacity);
    }`;
  function shader(type, source) {
    const object=gl.createShader(type);
    gl.shaderSource(object,source); gl.compileShader(object);
    if (!gl.getShaderParameter(object,gl.COMPILE_STATUS)) {gl.deleteShader(object);return null;}
    return object;
  }
  const vs=shader(gl.VERTEX_SHADER,vertex), fs=shader(gl.FRAGMENT_SHADER,fragment);
  if (!vs || !fs) return null;
  const program=gl.createProgram();
  gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
  gl.deleteShader(vs);gl.deleteShader(fs);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const position=gl.getAttribLocation(program,'position');
  const resolution=gl.getUniformLocation(program,'resolution');
  const pointer=gl.getUniformLocation(program,'pointer');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
  canvas.addEventListener('webglcontextlost',()=>{canvas.hidden=true;});
  return (x,y,scale) => {
    if (gl.isContextLost() || canvas.hidden) return;
    const width=Math.max(1,Math.round(canvas.clientWidth*scale));
    const height=Math.max(1,Math.round(canvas.clientHeight*scale));
    if(canvas.width!==width || canvas.height!==height){canvas.width=width;canvas.height=height;}
    gl.viewport(0,0,width,height);
    gl.uniform2f(resolution,width,height);gl.uniform2f(pointer,x,y);
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
}

// Grade the moving accretion disk against the observatory's cool sky.
// Only schedule a draw when the decoder presents a new frame.
export function renderObservatorySky(video) {
  const canvas = video.parentElement.querySelector('.sky-composite');
  if (!canvas || !video.requestVideoFrameCallback) return;
  let gl, program, frame;
  let visible = false;
  const quality = document.querySelector('#universe-quality');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  function initialize() {
    gl = canvas.getContext('webgl', {alpha:false, antialias:false, depth:false});
    if (!gl) return false;
    program = gl.createProgram();
    const sources = [
      [gl.VERTEX_SHADER, 'attribute vec2 point; varying vec2 uv; void main(){uv=point*.5+.5; gl_Position=vec4(point,0.,1.);}'],
      [gl.FRAGMENT_SHADER, `precision mediump float;
        varying vec2 uv;
        uniform sampler2D footage;
        void main(){
          vec2 p=uv-vec2(.49,.52);
          float halo=exp(-9.*dot(p,p));
          vec3 disk=texture2D(footage,uv+p*.012*halo).rgb;
          float luma=dot(disk,vec3(.2126,.7152,.0722));
          vec3 ambient=vec3(.028,.042,.075)*(1.-luma);
          gl_FragColor=vec4(ambient+mix(vec3(luma),disk,.79)*vec3(1.04,.98,1.02),1.);
        }`]
    ];
    for (const [type, source] of sources) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const point=gl.getAttribLocation(program,'point');
    gl.enableVertexAttribArray(point);
    gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
    for(const filter of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,filter,gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    return true;
  }
  function enabled() {
    return visible && !document.hidden && !motion.matches && quality?.value!=='low' && !video.paused;
  }
  function schedule() {
    if (!enabled()) {
      if(frame!=null) video.cancelVideoFrameCallback(frame);
      frame=null;
      canvas.hidden=true;
    } else if(frame==null) frame=video.requestVideoFrameCallback(draw);
  }
  function draw() {
    frame=null;
    if(!enabled()) return;
    try {
      if(!gl && !initialize()) return;
      if(gl.isContextLost()) return;
      const width=Math.max(1, Math.min(1024,Math.round(video.clientWidth*devicePixelRatio)));
      const height=Math.max(1,Math.round(width*video.videoHeight/video.videoWidth));
      if(canvas.width!==width || canvas.height!==height){canvas.width=width;canvas.height=height;}
      gl.viewport(0,0,width,height);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,video);
      gl.drawArrays(gl.TRIANGLES,0,3);
      canvas.hidden=false;
      schedule();
    } catch {canvas.hidden=true;}
  }
  canvas.addEventListener('webglcontextlost',()=>{canvas.hidden=true;});
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;schedule();}).observe(video.closest('.observatory'));
  for(const event of ['playing','pause','error']) video.addEventListener(event,schedule);
  document.addEventListener('visibilitychange',schedule);
  motion.addEventListener('change',schedule);
  quality?.addEventListener('change',schedule);
}

// Give the arrival footage depth: the black hole sits far away and the outer gas
// near, so a slowly drifting viewpoint (plus touch or pointer) shifts them by
// different amounts. Three star layers parallax in front, bend around the shadow,
// and the gas spirals inward while the visitor falls in.
export function renderHorizonDepth(video, intro) {
  const cosmos = video.closest('.cosmos');
  if (!cosmos) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'horizon-depth';
  canvas.setAttribute('aria-hidden','true');
  canvas.hidden = true;
  video.after(canvas);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let gl, uniforms = {}, frame = 0, start = performance.now(), visible = true;
  let px = 0, py = 0, tx = 0, ty = 0, dive = 0;
  // The canvas is opaque, so it is only revealed once it has drawn a real decoded
  // frame. Mobile Safari can report a ready video and still upload black frames
  // while the first load is buffering, which would hide the footage and poster.
  let verified = false, presented = 0;
  const probe = new Uint8Array(4);
  if (video.requestVideoFrameCallback) {
    const count = () => { presented++; if (!verified) video.requestVideoFrameCallback(count); };
    video.requestVideoFrameCallback(count);
  } else video.addEventListener('timeupdate', () => { if (video.currentTime > .05) presented = Math.max(presented, 2); });
  function initialize() {
    gl = canvas.getContext('webgl', {alpha:false, antialias:false, depth:false});
    if (!gl) return false;
    const program = gl.createProgram();
    const sources = [
      [gl.VERTEX_SHADER, 'attribute vec2 point;void main(){gl_Position=vec4(point,0.,1.);}'],
      [gl.FRAGMENT_SHADER, `precision highp float;
        uniform sampler2D footage;uniform vec2 res,horizon,origin,size,look;uniform float time,dive,ratio;
        float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        vec3 stars(vec2 p,float cell,float seed,float tw){
          vec2 g=floor(p/cell),f=fract(p/cell)-.5;
          float h=hash(g+seed);
          if(h<.72)return vec3(0.);
          vec2 o=vec2(hash(g+seed+1.7),hash(g+seed+3.1))-.5;
          float d=length(f-o*.7)*cell/ratio;
          float s=(.6+1.6*hash(g+seed+5.))*(.75+.25*sin(time*(1.+h*2.)+h*40.))*tw;
          return mix(vec3(1.,.86,.7),vec3(.75,.86,1.),hash(g+seed+9.))*s*smoothstep(1.6,0.,d);
        }
        void main(){
          vec2 p=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/ratio;
          vec2 rel=p-horizon;
          float scale=res.y/ratio;
          float r=length(rel)/scale;
          float depth=smoothstep(.06,.75,r);
          // Spiral the gas inward as the visitor falls, strongest near the hole.
          float swirl=dive*dive*2.6*exp(-r*3.2)+.035*sin(time*.21)*exp(-r*4.);
          float c=cos(swirl),s=sin(swirl);
          vec2 q=horizon+mat2(c,-s,s,c)*rel*(1.-.045*depth*(.5+.5*sin(time*.17)));
          q-=look*scale*(.012+.06*depth);
          vec2 uv=clamp((q-origin)/size,.001,.999);
          vec3 col=texture2D(footage,uv).rgb;
          // Stars bend around the shadow and parallax by layer.
          vec2 dir=rel/max(length(rel),1.);
          float bend=.0026*scale*scale/max(length(rel),scale*.05);
          float hidden=smoothstep(.075,.11,r);
          float bright=1.-smoothstep(.15,.6,dot(col,vec3(.3,.55,.15)));
          vec3 st=stars(p+dir*bend*.6+look*scale*.10+vec2(time*1.5,0.),38.,1.,.7)
                 +stars(p+dir*bend*.8+look*scale*.18+vec2(time*3.,0.),64.,7.,1.)
                 +stars(p+dir*bend+look*scale*.32+vec2(time*6.,0.),110.,13.,1.4);
          col+=st*hidden*bright;
          gl_FragColor=vec4(col,1.);
        }`]
    ];
    for (const [type, source] of sources) {
      const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const point=gl.getAttribLocation(program,'point');
    gl.enableVertexAttribArray(point);gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    for (const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
    for (const filter of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,filter,gl.LINEAR);
    for (const name of ['res','horizon','origin','size','look','time','dive','ratio']) uniforms[name]=gl.getUniformLocation(program,name);
    return true;
  }
  function enabled() {
    return visible && !intro.hidden && !document.hidden && !motion.matches && video.readyState>=2 && video.videoWidth>0 && !video.paused && presented>=2;
  }
  function draw(now) {
    frame=0;
    if (!enabled()) {canvas.hidden=true;return;}
    try {
      if (!gl && !initialize()) {canvas.hidden=true;return;}
      if (gl.isContextLost()) return;
      const {width:w,height:h}=intro.getBoundingClientRect();
      const ratio=Math.min(devicePixelRatio||1,1.25);
      const W=Math.max(1,Math.round(w*ratio)),H=Math.max(1,Math.round(h*ratio));
      if (canvas.width!==W || canvas.height!==H) {canvas.width=W;canvas.height=H;}
      gl.viewport(0,0,W,H);
      // Same cover crop as the footage: centre the horizon on phones, right of centre on desktop.
      const scale=Math.max(w/video.videoWidth,h/video.videoHeight)*1.06;
      const rw=video.videoWidth*scale,rh=video.videoHeight*scale;
      const x=Math.max(w-rw,Math.min(0,w*(w<=650?.5:.79)-.805*rw));
      const y=Math.max(h-rh,Math.min(0,h*(w<=650?.27:.28)-.27*rh));
      const t=(now-start)/1000;
      px+=(tx+Math.sin(t*.13)*.55-px)*.04;py+=(ty+Math.sin(t*.09+1.3)*.35-py)*.04;
      dive=intro.classList.contains('entering')?Math.min(1,dive+.012):0;
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,video);
      gl.uniform2f(uniforms.res,W,H);gl.uniform1f(uniforms.ratio,ratio);
      gl.uniform2f(uniforms.horizon,x+.805*rw,y+.27*rh);
      gl.uniform2f(uniforms.origin,x,y);gl.uniform2f(uniforms.size,rw,rh);
      gl.uniform2f(uniforms.look,px,py);gl.uniform1f(uniforms.time,t);gl.uniform1f(uniforms.dive,dive);
      gl.drawArrays(gl.TRIANGLES,0,3);
      if (!verified) {
        // Sample a few points; the footage always has bright gas somewhere.
        let light = 0;
        for (const [fx, fy] of [[.5,.5],[.25,.7],[.75,.7],[.3,.3],[.7,.3],[.5,.85],[.15,.5],[.85,.5],[.5,.15]]) {
          gl.readPixels(Math.floor(W*fx), Math.floor(H*fy), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, probe);
          light = Math.max(light, probe[0] + probe[1] + probe[2]);
        }
        if (light < 60) { frame = requestAnimationFrame(draw); return; }
        verified = true;
      }
      canvas.hidden=false;
    } catch {canvas.hidden=true;return;}
    frame=requestAnimationFrame(draw);
  }
  function schedule() {
    if (!frame && enabled()) frame=requestAnimationFrame(draw);
    else if (!frame && !intro.hidden && video.readyState>=2) setTimeout(schedule, 300);
  }
  intro.addEventListener('pointermove',event=>{
    const b=intro.getBoundingClientRect();
    tx=((event.clientX-b.left)/b.width-.5)*1.2;ty=((event.clientY-b.top)/b.height-.5)*.8;
  },{passive:true});
  addEventListener('deviceorientation',event=>{
    if (event.gamma==null) return;
    tx=Math.max(-1,Math.min(1,event.gamma/30));ty=Math.max(-1,Math.min(1,(event.beta-45)/30));
  },{passive:true});
  canvas.addEventListener('webglcontextlost',()=>{canvas.hidden=true;});
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;schedule();}).observe(intro);
  for (const event of ['playing','loadeddata','timeupdate','canplay']) video.addEventListener(event,schedule);
  video.addEventListener('pause',()=>{canvas.hidden=true;});
  document.addEventListener('visibilitychange',schedule);
  new MutationObserver(schedule).observe(intro,{attributes:true,attributeFilter:['hidden','class']});
  schedule();
}
