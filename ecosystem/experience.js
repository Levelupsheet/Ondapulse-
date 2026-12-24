import { drawScenes, createGalaxyDepth, renderHorizonDepth } from './scenes.js';
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
// Which kind of input was used last. Focus rings are for keyboards: after a tap, a closing
// dialog hands focus back to its opener and Safari would ring it.
{
 const root=document.documentElement;
 addEventListener('pointerdown',()=>root.classList.add('pointer-input'),true);
 addEventListener('keydown',e=>{if(!e.metaKey&&!e.ctrlKey&&!e.altKey)root.classList.remove('pointer-input');},true);
}
const desktopMotion=matchMedia('(min-width: 861px) and (pointer: fine)');
function motionDuration(desktopMs,mobileMs){return reduced.matches?0:desktopMotion.matches?desktopMs:mobileMs;}

// The emblem assembles from drifting particles, then bursts into stars when the black
// burns away. Plain 2D canvas with additive dots; skipped entirely for reduced motion.
function emblemParticles(overlay){
  const emblem=overlay.querySelector('.reveal-mark img');
  if(!emblem||reduced.matches)return null;
  const canvas=document.createElement('canvas');canvas.className='reveal-particles';canvas.setAttribute('aria-hidden','true');
  overlay.append(canvas);
  const ratio=Math.min(devicePixelRatio||1,2),c=canvas.getContext('2d');
  canvas.width=innerWidth*ratio;canvas.height=innerHeight*ratio;c.scale(ratio,ratio);
  let points=[],start=performance.now(),mode='form',burstAt=0,raf=0,stopped=false;
  const ready=new Promise(resolve=>{
    const image=new Image();
    image.onload=()=>{
      const size=72,sample=document.createElement('canvas');sample.width=sample.height=size;
      const s=sample.getContext('2d',{willReadFrequently:true});s.drawImage(image,0,0,size,size);
      const data=s.getImageData(0,0,size,size).data,box=emblem.getBoundingClientRect();
      const scale=(emblem.offsetWidth||box.width||64)/size,cx=box.left+box.width/2,cy=box.top+box.height/2;
      for(let y=0;y<size;y+=2)for(let x=0;x<size;x+=2){
        const i=(y*size+x)*4;if(data[i+3]<90)continue;
        const angle=Math.random()*Math.PI*2,far=Math.max(innerWidth,innerHeight)*(.35+Math.random()*.6);
        points.push({tx:cx+(x-size/2)*scale,ty:cy+(y-size/2)*scale,sx:cx+Math.cos(angle)*far,sy:cy+Math.sin(angle)*far,
          r:data[i],g:data[i+1],b:data[i+2],delay:Math.random()*.35,x:0,y:0,vx:0,vy:0,twinkle:Math.random()*6});
      }
      resolve();
    };
    image.onerror=resolve;image.src=emblem.currentSrc||emblem.src;
  });
  function draw(now){
    raf=0;if(stopped)return;
    c.clearRect(0,0,innerWidth,innerHeight);c.globalCompositeOperation='lighter';
    if(mode==='form'){
      const t=(now-start)/1100;
      for(const p of points){
        const k=Math.min(1,Math.max(0,(t-p.delay)/(1-p.delay))),e=1-(1-k)**3;
        p.x=p.sx+(p.tx-p.sx)*e;p.y=p.sy+(p.ty-p.sy)*e;
        const alpha=Math.min(1,k*2)*(1-Math.max(0,t-1.05)*3);
        if(alpha<=0)continue;
        c.fillStyle=`rgba(${Math.min(255,p.r+60)},${Math.min(255,p.g+40)},${p.b},${alpha})`;
        c.fillRect(p.x-1,p.y-1,2,2);
      }
      if(t>1.05)overlay.classList.add('emblem-formed');
      if(t>1.4){c.clearRect(0,0,innerWidth,innerHeight);return;}
    }else{
      const t=(now-burstAt)/1000;
      for(const p of points){
        p.vx*=.955;p.vy*=.955;p.x+=p.vx;p.y+=p.vy;
        const glow=.55+.45*Math.sin(now/140+p.twinkle),alpha=Math.max(0,1-t/2.2)*glow,size=Math.max(.8,2.4-t*1.2);
        c.fillStyle=`rgba(255,${200+((p.twinkle*20)|0)%55},${170+((p.twinkle*30)|0)%85},${alpha})`;
        c.fillRect(p.x-size/2,p.y-size/2,size,size);
      }
      if(t>2.2){c.clearRect(0,0,innerWidth,innerHeight);return;}
    }
    raf=requestAnimationFrame(draw);
  }
  ready.then(()=>{if(!stopped&&points.length){start=performance.now();raf=requestAnimationFrame(draw);}else overlay.classList.add('emblem-formed');});
  return {
    scatter(){
      ready.then(()=>{
        if(stopped)return;mode='burst';burstAt=performance.now();
        for(const p of points){p.x=p.tx;p.y=p.ty;const a=Math.atan2(p.ty-innerHeight/2,p.tx-innerWidth/2)+(Math.random()-.5)*1.4,v=4+Math.random()*12;p.vx=Math.cos(a)*v;p.vy=Math.sin(a)*v;}
        if(!raf)raf=requestAnimationFrame(draw);
      });
    },
    stop(){stopped=true;cancelAnimationFrame(raf);canvas.remove();overlay.classList.remove('emblem-formed');}
  };
}

// After the fall into the black hole: the title ignites on black, then a burning
// edge eats the black from the centre outwards and the station shows through.
function playTitle(onCovered){
  const overlay=document.querySelector('#title-reveal');
  if(!overlay||reduced.matches){onCovered();return;}
  overlay.hidden=false;
  onCovered();
  const word=overlay.querySelector('.reveal-word');
  if(!word.querySelector('.ch'))for(const part of word.querySelectorAll('span')){
    const text=part.textContent;part.textContent='';
    for(const ch of text){const s=document.createElement('span');s.className='ch';s.textContent=ch;part.append(s);}
  }
  const letters=[...word.querySelectorAll('.ch')];
  letters.forEach(el=>el.classList.remove('on'));
  overlay.classList.remove('ready','lit','burning','fallback-burn');
  const timers=[];
  const later=(fn,ms)=>timers.push(setTimeout(fn,ms));
  const dust=emblemParticles(overlay);
  function spark(el){
    const box=el.getBoundingClientRect();
    for(let i=0;i<3;i++){
      const s=document.createElement('i');s.className='reveal-spark';
      s.style.left=(box.left+box.width*Math.random())+'px';s.style.top=(box.top+box.height*(.3+Math.random()*.5))+'px';
      s.style.setProperty('--dx',(Math.random()*60-30)+'px');s.style.setProperty('--dy',(-30-Math.random()*70)+'px');
      overlay.append(s);setTimeout(()=>s.remove(),1300);
    }
  }
  requestAnimationFrame(()=>overlay.classList.add('ready'));
  letters.forEach((el,i)=>later(()=>{el.classList.add('on');if(i%2===0)spark(el);if(i===4)overlay.classList.add('lit');},350+i*85));
  const burnAt=350+letters.length*85+700;
  let burning=false;
  function finish(){timers.forEach(clearTimeout);dust?.stop();overlay.hidden=true;overlay.classList.remove('ready','lit','burning','fallback-burn');document.removeEventListener('keydown',burn);document.querySelector('#universe')?.focus({preventScroll:true});}
  function burn(){
    if(burning)return;burning=true;
    timers.forEach(clearTimeout);
    letters.forEach(el=>el.classList.add('on'));overlay.classList.add('lit');
    const canvas=overlay.querySelector('.burn');
    const gl=canvas.getContext('webgl',{premultipliedAlpha:false,alpha:true});
    const program=gl&&gl.createProgram();
    const compile=(type,src)=>{const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);gl.attachShader(program,sh);};
    if(gl){
      compile(gl.VERTEX_SHADER,'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}');
      compile(gl.FRAGMENT_SHADER,`precision mediump float;uniform vec2 res;uniform float t;
        float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        float fbm(vec2 p){return n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.15+n(p*8.7)*.08;}
        void main(){
          vec2 uv=(gl_FragCoord.xy-res*.5)/max(res.x,res.y);
          float field=length(uv)*1.7+fbm(uv*5.+3.)*.55;
          float front=t*1.75-.12;
          float d=field-front;
          if(d<0.){gl_FragColor=vec4(0.);return;}
          float glow=exp(-d*30.),ember=exp(-d*9.)*.55;
          vec3 c=vec3(1.,.86,.58)*glow+vec3(1.,.48,.12)*ember*(.6+.4*fbm(uv*30.+t*4.));
          float a=clamp(smoothstep(0.,.012,d)+glow,0.,1.);
          gl_FragColor=vec4(mix(vec3(0.),c,clamp(glow+ember,0.,1.)),a);
        }`);
      gl.linkProgram(program);
    }
    if(!gl||!gl.getProgramParameter(program,gl.LINK_STATUS)){overlay.classList.add('fallback-burn');setTimeout(finish,1400);return;}
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const loc=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
    const scale=Math.min(devicePixelRatio||1,1.5,Math.sqrt(1350000/(innerWidth*innerHeight)));
    canvas.width=Math.round(innerWidth*scale);canvas.height=Math.round(innerHeight*scale);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform2f(gl.getUniformLocation(program,'res'),canvas.width,canvas.height);
    const tLoc=gl.getUniformLocation(program,'t');
    gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);
    overlay.classList.add('burning');
    dust?.scatter();
    dispatchEvent(new Event('universe:emerge'));
    const start=performance.now(),duration=2000;
    (function frame(now){
      const k=Math.min(1,(now-start)/duration);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(tLoc,k*k*(3-2*k)*.92+k*.08);gl.drawArrays(gl.TRIANGLES,0,3);
      if(k<1)requestAnimationFrame(frame);else finish();
    })(start);
  }
  later(burn,burnAt);
  overlay.addEventListener('pointerdown',burn,{once:true});
  document.addEventListener('keydown',burn,{once:true});
}
const intro=document.querySelector('#entrance');
const main=document.querySelector('#universe');
let timer;
const transit=document.querySelector('#universe-transit');
let transitTimer;
function showTransit(message){
  if(!transit||reduced.matches)return;
  transit.querySelector('[data-transit-message]').textContent=message;
  transit.hidden=false;
}
function hideTransit(){document.body.classList.remove('warp-active');clearTimeout(transitTimer);if(transit)transit.hidden=true;document.body.classList.remove('launching');}
function returningToUniverse(){
  if(!main||main.hidden||reduced.matches)return;
  showTransit('Returning to the Universe…');
  transitTimer=setTimeout(hideTransit,motionDuration(1200,850));
}
function animateExit(link, element) {
  document.body.classList.add('launching');
  const card=element.closest('.card');
  const title=card?.querySelector('h1, .preview-open')?.textContent;
  const duration=reduced.matches?0:card?1000:motionDuration(900,520);
  showTransit(title?'Entering '+title+'…':'Returning to the Universe…');
  if(card && duration)dispatchEvent(new CustomEvent('universe:launch',{detail:{id:card.id.slice(12),duration}}));
  clearTimeout(transitTimer);
  transitTimer=setTimeout(()=>{
    location.assign(link.href);
    transitTimer=setTimeout(hideTransit,9000);
  },duration);
}
document.querySelectorAll('.grid .launch,[data-return]').forEach(link=>link.addEventListener('click',e=>{
  if(e.altKey || e.ctrlKey || e.shiftKey || e.metaKey || e.button!==0) return;
  e.preventDefault();
  if(!document.body.classList.contains('launching')) animateExit(link,link.closest('article') || document.body);
}));
const login = document.querySelector('#login-dialog');
const preview = document.querySelector('#project-preview');
if (preview) {
  for (const button of document.querySelectorAll('.preview-open')) {
    button.addEventListener('click', () => {
      preview.addEventListener('close', () => button.focus({preventScroll:true}), {once:true});
      const card = button.closest('.card');
      preview.querySelector('#preview-role').textContent = card.querySelector('.kicker').textContent;
      preview.querySelector('#preview-title').textContent = card.querySelector('h1')?.textContent || button.textContent;
      preview.querySelector('#preview-detail').textContent = button.dataset.preview;
      // A briefing may come as numbered steps (the Abyss loop). Text only, never markup.
      const steps = (button.dataset.steps || '').split('|').filter(Boolean), list = preview.querySelector('#preview-steps');
      if (list) {
        list.replaceChildren(...steps.map(text => { const li = document.createElement('li'); li.textContent = text; return li; }));
        list.hidden = !steps.length;
      }
      // Reuse the native Play link while the briefing is open.
      const original = card.querySelector('.launch,small');
      const action = card.classList.contains('abyss') ? original : original.cloneNode(true);
      if (action === original) {
        const anchor = document.createComment('Play');
        original.before(anchor);
        preview.addEventListener('close', () => anchor.replaceWith(original), {once:true});
      }
      if (action.matches('a') && card.classList.contains('abyss')) action.dataset.abyss = '';
      if (action.matches('a') && !card.classList.contains('abyss')) action.addEventListener('click', event => {
        if (event.ctrlKey || event.shiftKey || event.altKey || event.metaKey || event.button !== 0) return;
        event.preventDefault();
        preview.close();
        animateExit(action, card);
      });
      preview.querySelector('#preview-action').replaceChildren(action);
      preview.showModal();
      preview.scrollTop=0;
    });
  }
}
window.addEventListener('pageshow',event=>{
  if(event.persisted){hideTransit();if(main&&!main.hidden)returningToUniverse();}
  document.body.classList.remove('launching','depart');
  document.querySelectorAll('.depart').forEach(el=>el.classList.remove('depart'));
});
if(intro){
  const video=document.querySelector('#horizon-video');
  const universeVideo=document.querySelector('#universe-video');
  const graphics = document.getElementById('universe-quality');
  const flightToggle = main.querySelector('.flight-switch');
  const poster=document.querySelector('#horizon-poster');
  // Fit the still before waiting on metadata. It must also work when the movie is blocked.
  poster?.addEventListener('load',fitVideo);
  poster?.addEventListener('error',()=>poster.hidden=true);
  if(video && !matchMedia('(pointer: coarse)').matches) renderHorizonDepth(video,intro);
  const remember=document.querySelector('#remember');
  // The approved nebula's black hole is near the upper-right of the source.
  // Align both the hotspot and camera zoom to the visible center after cover cropping.
  function fitVideo(){
    const vw=video?.videoWidth||poster?.naturalWidth, vh=video?.videoHeight||poster?.naturalHeight;
    if(!vw||!vh||intro.hidden)return;
    const {width:w,height:h}=intro.getBoundingClientRect();
    if(!w || !h)return;
    const scale=Math.max(w/vw,h/vh);
    const rw=vw*scale,rh=vh*scale;
    const desiredX=w*(w<=650?.5:.79),desiredY=h*(w<=650?.27:.28);
    const x=Math.max(w-rw,Math.min(0,desiredX-.805*rw));
    const y=Math.max(h-rh,Math.min(0,desiredY-.27*rh));
    const position=`${rw>w?100*x/(w-rw):50}% ${rh>h?100*y/(h-rh):50}%`;
    if(video)video.style.objectPosition=position;
    for(const image of intro.querySelectorAll('#horizon-poster,#horizon-still'))image.style.objectPosition=position;
    intro.style.setProperty('--horizon-x',`${100*(x+.805*rw)/w}%`);
    intro.style.setProperty('--horizon-y',`${100*(y+.27*rh)/h}%`);
  }
  let videoLoadTimer, firstFrameTimer, playPending=false;
  let entranceStarted=performance.now();
  const still=document.querySelector('#horizon-still');
  function settleEntrance(){
    clearTimeout(videoLoadTimer);
    clearTimeout(firstFrameTimer);
    videoLoadTimer=firstFrameTimer=undefined;
    intro.classList.remove('horizon-loading');
  }
  function canShowVideo(){return video&&!intro.hidden&&!document.hidden&&!reduced.matches&&!navigator.connection?.saveData;}
  function syncVideoVisibility(){
    if(!video)return;
    const playing=canShowVideo()&&!video.paused&&video.readyState>=2&&video.classList.contains('has-frame');
    video.classList.toggle('playing',Boolean(playing));
    if(!playing&&still&&video.readyState>=2&&video.videoWidth){
      // A 4K still costs ~33 MB of canvas memory on phones; 1920 wide is plenty behind the copy.
      try{const k=Math.min(1,1920/video.videoWidth);still.width=Math.round(video.videoWidth*k);still.height=Math.round(video.videoHeight*k);still.getContext('2d').drawImage(video,0,0,still.width,still.height);still.classList.add('has-frame');}catch{}
    }
  }
  function showFirstFrame(){
    if(!canShowVideo()||video.readyState<2)return;
    const firstFrame=!video.classList.contains('has-frame');
    video.classList.add('has-frame');
    if(firstFrame){fitVideo();video.classList.add('pixel-reveal');}
    if(!video.paused)video.classList.add('playing');
    settleEntrance();syncVideoVisibility();prepareUniverseVideo();
  }
  function decodedFrame(){
    if(!canShowVideo()||video.readyState<2)return;
    if(video.classList.contains('playing')&&!intro.classList.contains('horizon-loading'))return;
    if(!video.paused && video.currentTime===0 && !video.dataset.presented)return;
    const remaining=intro.classList.contains('horizon-loading')
      ? Math.max(0,motionDuration(1500,900)-(performance.now()-entranceStarted)):0;
    if(firstFrameTimer!==undefined)return;
    if(remaining>0)firstFrameTimer=setTimeout(()=>{firstFrameTimer=undefined;showFirstFrame();},remaining);
    else showFirstFrame();
  }
  function fallback(){
    if(!canShowVideo())return;
    // A stalled decoder can stay on frame zero forever. The poster is usable.
    if(video.readyState>=2 && (video.currentTime>0||video.dataset.presented)){showFirstFrame();return;}
    settleEntrance();
    if(video.hasAttribute('poster'))video.classList.add('has-poster');
    syncVideoVisibility();
  }
  function startVideo(){
    if(intro.hidden||document.hidden)return;
    fitVideo();
    if(!canShowVideo()){settleEntrance();return;}
    if(intro.classList.contains('horizon-loading')&&!videoLoadTimer)videoLoadTimer=setTimeout(fallback,6500);
    video.defaultMuted=true;video.muted=true;video.playsInline=true;
    if(!video.getAttribute('src')){video.preload='auto';video.src=video.dataset.src;video.load();}
    if(video.requestVideoFrameCallback && !video.dataset.requested){
      video.dataset.requested='yes';
      video.requestVideoFrameCallback(()=>{video.dataset.presented='yes';decodedFrame();});
    }
    decodedFrame();
    if(playPending)return;
    playPending=true;
    Promise.resolve(video.play()).then(()=>{
      playPending=false;
      if(!canShowVideo()){video.pause();return;}
      decodedFrame();syncVideoVisibility();
    }).catch(()=>{
      playPending=false;
      // Safari can refuse autoplay (e.g. Low Power Mode). A decoded still is
      // useful even when paused; wait for media events or the bounded fallback.
      if(canShowVideo()){decodedFrame();syncVideoVisibility();}
    });
  }
  // User interaction can unlock autoplay on browsers that initially refuse it.
  intro.addEventListener('pointerdown',()=>{if(video?.paused){playPending=false;startVideo();}},{passive:true});
  window.addEventListener('pageshow',()=>{if(!intro.hidden)startVideo();});
  window.addEventListener('focus',()=>{if(!intro.hidden)startVideo();});
  // Decode only the sky we are showing. The native video can stay on
  // the compositor, leaving WebGL for the station and the lower field.
  let inView=false;
  const allowSky=()=>universeVideo&&!document.hidden&&!reduced.matches&&
    !navigator.connection?.saveData&&graphics.value!=='low';
  const skyActive=()=>allowSky()&&!main.hidden&&inView&&
    !flightToggle.classList.contains('paused')&&!document.querySelector('dialog[open]');
  function prepareUniverseVideo(){
    if(!allowSky()||universeVideo.hasAttribute('src'))return;
    // A visitor can remain on the splash indefinitely. Only warm ahead
    // on a real transition, never a reduced-motion or data-saving visit.
    if(main.hidden&&(!intro.classList.contains('entering')||reduced.matches||navigator.connection?.saveData))return;
    if(!main.hidden&&!skyActive())return;
    universeVideo.defaultMuted=true;
    universeVideo.muted=true;
    universeVideo.preload='auto';
    universeVideo.src=universeVideo.dataset.src;
    universeVideo.load();
  }
  function showUniverseFrame(){
    if(skyActive()&&universeVideo.readyState>=2)universeVideo.classList.add('has-frame');
  }
  function startUniverseVideo(){
    if(!universeVideo)return;
    if(!skyActive()){
      universeVideo.pause();
      if(!allowSky())universeVideo.classList.remove('has-frame');
      return;
    }
    prepareUniverseVideo();
    universeVideo.play().then(()=>{
      if(!skyActive())universeVideo.pause();
      else showUniverseFrame();
    }).catch(()=>{}); // A tap retries if autoplay is blocked.
  }
  if(universeVideo){
    universeVideo.addEventListener('loadeddata',showUniverseFrame);
    universeVideo.addEventListener('error',()=>universeVideo.classList.remove('has-frame'));
    const sync=new MutationObserver(startUniverseVideo);
    sync.observe(flightToggle,{attributes:true,attributeFilter:['class']});
    for(const modal of document.querySelectorAll('dialog'))sync.observe(modal,{attributes:true,attributeFilter:['open']});
    graphics.addEventListener('change',startUniverseVideo);
    main.addEventListener('pointerdown',()=>{if(universeVideo.paused&&skyActive())startUniverseVideo();},{passive:true});
    new IntersectionObserver(([entry])=>{
      inView=entry.isIntersecting;
      startUniverseVideo();
    }).observe(universeVideo);
  }
  video?.addEventListener('loadedmetadata',fitVideo);
  for(const event of ['loadeddata','canplay','playing','timeupdate'])video?.addEventListener(event,decodedFrame);
  video?.addEventListener('pause',syncVideoVisibility);
  video?.addEventListener('error',()=>{video.classList.remove('playing','has-frame');fallback();});
  try { remember.checked=localStorage.getItem('sheety-skip')==='yes'; } catch {}
  function refreshSheetLogin(){
    document.dispatchEvent(new Event('universe:account'));
  }
  function reveal(focus=true){
    clearTimeout(timer);
    intro.classList.remove('entering');
    settleEntrance();
    intro.hidden=true;
    main.hidden=false;
    video?.pause();
    document.body.classList.add('inside');
    startUniverseVideo();
    refreshSheetLogin();
    if(focus) main.focus({preventScroll:true});
    window.scrollTo(0,0);
    drawScenes();
  }
  function showEntrance(){
    clearTimeout(timer);
    document.body.classList.remove('inside');
    intro.classList.remove('entering');
    intro.hidden=false;
    if(video&&!reduced.matches&&!navigator.connection?.saveData){intro.classList.add('horizon-loading');entranceStarted=performance.now();}
    main.hidden=true;
    universeVideo?.pause();
    startVideo();
    if(!video)settleEntrance();
    window.scrollTo(0,0);
    drawScenes();
  }
  function enter(skip=false){
    if(intro.hidden)return;
    if(intro.classList.contains('entering') && !skip)return;
    const finish=()=>{history.replaceState(null,'','#universe');if(skip)reveal();else playTitle(()=>reveal(false));};
    if(!skip&&!reduced.matches)intro.classList.add('entering');
    prepareUniverseVideo();
    if(skip || reduced.matches)finish();
    else timer=setTimeout(finish,1850);
  }
  for(const selector of ['.target','.enter'])intro.querySelector(selector).addEventListener('click',e=>{e.preventDefault();enter();});
  document.querySelector('#replay').addEventListener('click',e=>{e.preventDefault();history.replaceState(null,'','#entrance');showEntrance();if(e.detail===0)intro.querySelector('.enter').focus({preventScroll:true});});
  remember.addEventListener('change',()=>{try{localStorage.setItem('sheety-skip',remember.checked?'yes':'no');}catch{}});
  function showStandings(){
    if(main.hidden || !document.body.classList.contains('inside'))reveal(false);
    const section=document.getElementById('standings');
    section.focus({preventScroll:true});
    section.scrollIntoView({block:'start'});
  }
  function openAccountReturn(){
    history.replaceState(null,'','/#universe');
    hideTransit();reveal(false);
    document.getElementById('login-open').focus({preventScroll:true});
    if(login&&!login.open){login.showModal();login.scrollTop=0;}
  }
  // Fragments never reach the HTTP redirect table. No callback parameters are forwarded.
  function legacyTarget(){
    const key=location.hash.slice(1).toLowerCase();
    if(['account','sheet-id'].includes(key)){openAccountReturn();return true;}
    if(['wallet','sheet-wallet','wallet-rewards-open','rewards','rewards-dialog','pay'].includes(key)){
      location.replace('/rewards.html');return true;
    }
    if(key==='sheet-token'){location.replace('/sheet.html');return true;}
    if(['destination-nexus','nexus'].includes(key)){
      history.replaceState(null,'','/#universe');reveal();return true;
    }
    return false;
  }
  window.addEventListener('hashchange',()=>{if(legacyTarget())return;if(location.hash==='#standings'){showStandings();return;}if(location.hash.startsWith('#destination-')){reveal(false);document.getElementById(location.hash.slice(1))?.scrollIntoView();return;}if(location.hash==='#entrance')showEntrance();else {const returning=location.hash==='#return';if(returning)history.replaceState(null,'','#universe');reveal();if(returning)returningToUniverse();}});
  reduced.addEventListener('change',()=>{if(reduced.matches){settleEntrance();video?.pause();universeVideo?.pause();video?.classList.remove('playing','has-frame','pixel-reveal','has-poster');universeVideo?.classList.remove('playing','has-frame');if(intro.classList.contains('entering'))enter(true);}else {startVideo();startUniverseVideo();}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(videoLoadTimer);clearTimeout(firstFrameTimer);videoLoadTimer=firstFrameTimer=undefined;video?.pause();universeVideo?.pause();}else{startVideo();startUniverseVideo();}});
  const isReturning=location.hash==='#return' || (location.hash==='#universe' && performance.getEntriesByType('navigation')[0]?.type==='back_forward');
  const returnParams=new URLSearchParams(location.search);
  if(returnParams.get('view')==='account')openAccountReturn();
  else if(legacyTarget()){ /* already routed */ }
  else if(location.hash==='#standings')showStandings();
  else if(isReturning){history.replaceState(null,'','#universe');reveal(false);returningToUniverse();}
  else if(location.hash.startsWith('#destination-')){reveal(false);document.getElementById(location.hash.slice(1))?.scrollIntoView();}
  else if(location.hash==='#universe'||(remember.checked && location.hash!=='#entrance'))reveal(false);else showEntrance();
  new ResizeObserver(()=>{drawScenes();fitVideo();}).observe(document.documentElement);
}


// A projected star field with depth-aware parallax, suspended outside the viewport.
const orbitalCanvas = document.querySelector('.orbital-space');
if (orbitalCanvas) {
  const context = orbitalCanvas.getContext('2d');
  if (context) {
    let seed = 2186;
    const random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
    const stars = Array.from({length: 180}, () => ({
      x: random() * 2 - 1, y: random() * 2 - 1, z: .3 + random() * 2
    }));
    let visible = false, frame = 0, pointerX = 0, pointerY = 0;
    const quality = document.querySelector('#universe-quality');
    const depthCanvas = document.querySelector('.galaxy-depth');
    let drawDepth;
    function renderDepth() {
      if (!depthCanvas) return;
      depthCanvas.hidden = !animated();
      if (depthCanvas.hidden) return;
      if (drawDepth === undefined) drawDepth = createGalaxyDepth(depthCanvas);
      if (!drawDepth) {depthCanvas.hidden=true;return;}
      drawDepth(pointerX,pointerY,quality?.value==='high'?1:.75);
    }
    function animated() {
      if (reduced.matches || navigator.connection?.saveData || quality?.value === 'low') return false;
      return quality?.value === 'high' || desktopMotion.matches;
    }
    quality?.addEventListener('change', refresh);
    desktopMotion.addEventListener('change', refresh);
    function render(time = 0) {
      frame = 0;
      const width = orbitalCanvas.clientWidth, height = orbitalCanvas.clientHeight;
      if (!width || !height) return;
      const pixelRatio = Math.min(devicePixelRatio || 1, quality?.value === 'high' ? 2 : 1.25);
      const pixelWidth = Math.round(width * pixelRatio);
      const pixelHeight = Math.round(height * pixelRatio);
      if (orbitalCanvas.width !== pixelWidth || orbitalCanvas.height !== pixelHeight) {
        orbitalCanvas.width = pixelWidth;
        orbitalCanvas.height = pixelHeight;
      }
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      context.clearRect(0, 0, width, height);
      for (const star of stars) {
        const depth = !animated() ? star.z : .3 + ((star.z + time * .00006) % 2);
        const x = width / 2 + (star.x + pointerX * .035) * width / depth;
        const y = height / 2 + (star.y + pointerY * .035) * height / depth;
        context.fillStyle = 'rgba(171,213,255,' + Math.min(.8, .25/depth) + ')';
        context.beginPath();
        context.arc(x, y, Math.min(1.8, .7/depth), 0, Math.PI * 2);
        context.fill();
      }
      if (visible && !document.hidden && animated()) {
        frame = requestAnimationFrame(render);
      }
    }
    function refresh() {
      cancelAnimationFrame(frame);
      if (visible && !document.hidden) {renderDepth();render();}
    }
    new IntersectionObserver(([entry]) => {visible = entry.isIntersecting; refresh();}).observe(orbitalCanvas);
    new ResizeObserver(refresh).observe(orbitalCanvas);
    document.addEventListener('visibilitychange', refresh);
    reduced.addEventListener('change', refresh);
    orbitalCanvas.parentElement.addEventListener('pointermove', event => {
      if (reduced.matches || event.pointerType !== 'mouse') return;
      const bounds = orbitalCanvas.getBoundingClientRect();
      pointerX = (event.clientX - bounds.left) / bounds.width - .5;
      pointerY = (event.clientY - bounds.top) / bounds.height - .5;
      if (visible) renderDepth();
    });
  }
}

const flightSwitch = document.querySelector('.flight-switch');
if (flightSwitch) {
  // The entrance and the Play link never wait for a graphics context. When the
  // station is near the viewport, replace its still with one live Three.js scene.
  const station = flightSwitch.closest('.observatory');
  const quality = document.getElementById('universe-quality');
  // Pause the sky and both scenes together, including on machines without WebGL.
  function orbitControl(){
    const paused=flightSwitch.classList.contains('paused');
    flightSwitch.hidden=quality.value==='low'||reduced.matches||
      (quality.value!=='high'&&!!navigator.connection?.saveData);
    flightSwitch.title=paused?'Resume orbit':'Pause orbit';
    flightSwitch.setAttribute('aria-label',flightSwitch.title);
  }
  flightSwitch.addEventListener('click',()=>{
    flightSwitch.classList.toggle('paused');
    orbitControl();
  });
  quality.addEventListener('change',orbitControl);
  reduced.addEventListener('change',orbitControl);
  orbitControl();
  let loaded = false;
  const nearby = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) prepareOrbit();
  }, {rootMargin:'120px'});
  function prepareOrbit() {
    if (loaded || main.hidden || document.hidden || quality.value === 'low') return;
    if (quality.value !== 'high' && (reduced.matches || navigator.connection?.saveData)) return;
    if (!station.getClientRects().length || station.getBoundingClientRect().top > innerHeight + 120) return;
    loaded = true;
    nearby.disconnect();
    quality.removeEventListener('change',prepareOrbit);
    document.removeEventListener('visibilitychange',prepareOrbit);
    reduced.removeEventListener('change',prepareOrbit);
    import('./station-flight.js').then(({stationFlight})=>stationFlight(flightSwitch)).catch(()=>{
      station.classList.remove('in-flight');
      station.querySelector('.flight-status').textContent='3D view unavailable. Use the destination links below.';
    });
  }
  quality.addEventListener('change',prepareOrbit);
  document.addEventListener('visibilitychange',prepareOrbit);
  reduced.addEventListener('change',prepareOrbit);
  nearby.observe(station);
}

// Below the station the whole page shares one more scene: stars with depth, drifting rock
// and a set piece for each `.scene-slot`. It loads after the hub is on screen, never blocks
// a link, and every fact it decorates stays in the HTML. Low graphics and data saver skip it.
if (main && main.querySelector('.scene-slot')) {
  const quality = document.getElementById('universe-quality');
  let started = false;
  const prepareDepth = () => {
    if (started || main.hidden || document.hidden || quality.value === 'low') return;
    if (quality.value !== 'high' && navigator.connection?.saveData) return;
    started = true;
    quality.removeEventListener('change',prepareDepth);
    document.removeEventListener('visibilitychange',prepareDepth);
    watcher.disconnect();
    import('./deep-field.js').then(({deepField})=>deepField(main)).catch(()=>{});
  };
  const watcher = new MutationObserver(prepareDepth);
  watcher.observe(main,{attributes:true,attributeFilter:['hidden']});
  quality.addEventListener('change',prepareDepth);
  document.addEventListener('visibilitychange',prepareDepth);
  prepareDepth();
}

// These are compressed Sound recordings. Decode once, only after opt-in.
// No autoplay on first visit, no network request and no context on mute.
function portalAudio() {
  const toggle=document.getElementById('portal-audio');
  const AudioEngine=window.AudioContext||window.webkitAudioContext;
  if(!toggle||!AudioEngine)return;
  let enabled=false,engine,active,token=0;
  const buffers=new Map();
  function sync(){
    toggle.setAttribute('aria-pressed',String(enabled));
    toggle.title=enabled?'Mute sound effects':'Enable sound effects';
    toggle.querySelector('span').textContent=enabled?'Sound on':'Sound off';
  }
  try{enabled=localStorage.getItem('universe-sound')==='on';}catch{}
  sync();
  toggle.hidden=false;
  function stop(){
    token++;
    active?.stop();
    active=null;
  }
  async function play(key){
    if(!enabled||document.hidden)return;
    const id=++token;
    try{
      engine??=new AudioEngine();
      await engine.resume();
      if(!buffers.has(key)){
        const binary=atob(effects[key]);
        const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
        buffers.set(key,engine.decodeAudioData(bytes.buffer));
      }
      const buffer=await buffers.get(key);
      if(!enabled||token!==id||document.hidden)return;
      active?.stop();
      active=engine.createBufferSource();
      active.buffer=buffer;
      const gain=engine.createGain();
      gain.gain.value=key==='select'?.17:.48;
      active.connect(gain).connect(engine.destination);
      active.start();
    }catch{enabled=false;sync();}
  }
  toggle.addEventListener('click',()=>{
    enabled=!enabled;
    sync();
    try{localStorage.setItem('universe-sound',enabled?'on':'off');}catch{}
    if(enabled)void play('select');
    else stop();
  });
  document.addEventListener('click',e=>{
    if(!enabled||e.target.closest('#portal-audio')||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    if(e.target.closest('.enter,.target,.grid .launch'))void play('passage');
    else if(e.target.closest('button,summary,.board-tabs [data-board],#replay'))void play('select');
  },true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
}
const effects={"passage": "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VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+3hE9wCDdXnAA0MSYmzJKEloYj5ISBEJJIxAQZyHoET2GBhVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVJKRcbG6bBzowfMkyFZJtzLLKZNZZZHI+WWkZdlkMj5ZaR/yyGR7LLSMvlkMj2WWoZGrWQyP7Lc/JrI5GR2XI+WWRyMmstI/5Zn/LLl//8vyy1P////lv/tZKRkatajkZMsjkZGrAwaDlgmgc/6braCaByyWkbxsoYjxY0EkjS0EpBkVEAFCoVFSRpYqKGoqKknrFRQ1WKtxUURWKtfFRTWKt1s1irdbOK/////rFP8U4q3+Ki2sU60xBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+3hklY/zpnY0GekYskNA1nA9JhAAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU=", "select": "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"};
portalAudio();
