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
export function drawScenes(){document.querySelectorAll('canvas:not(.orbital-space):not(.galaxy-depth)').forEach(paint);}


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
