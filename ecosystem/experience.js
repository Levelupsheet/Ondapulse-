import { drawScenes, createGalaxyDepth, renderObservatorySky, renderHorizonDepth } from './scenes.js';
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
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
    const scale=Math.min(devicePixelRatio||1,1.5);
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
  const title=card?.querySelector('.preview-open')?.textContent;
  const duration=reduced.matches?0:card?1000:motionDuration(900,520);
  showTransit(title?'Entering '+title+'…':'Returning to the Universe…');
  if(card && duration)dispatchEvent(new CustomEvent('universe:launch',{detail:{id:card.id.slice(12),duration}}));
  clearTimeout(transitTimer);
  transitTimer=setTimeout(()=>{
    location.assign(link.href);
    transitTimer=setTimeout(hideTransit,9000);
  },duration);
}
document.querySelectorAll('.launch,[data-return]').forEach(link=>link.addEventListener('click',e=>{
  if(e.altKey || e.ctrlKey || e.shiftKey || e.metaKey || e.button!==0) return;
  e.preventDefault();
  if(!document.body.classList.contains('launching')) animateExit(link,link.closest('article') || document.body);
}));
const login = document.querySelector('#login-dialog');
const rewards=document.querySelector('#rewards-dialog');let returnToWallet=false;
if(rewards){document.querySelectorAll('[data-rewards-open]').forEach(button=>button.addEventListener('click',()=>{returnToWallet=!!login?.open;if(returnToWallet)login.close();rewards.showModal();rewards.scrollTop=0;}));rewards.addEventListener('close',()=>{if(returnToWallet){returnToWallet=false;login.showModal();}});}
if(login) document.querySelectorAll('#login-open,[data-login-open]').forEach(button=>button.addEventListener('click',()=>{login.showModal();login.scrollTop=0;}));
const preview = document.querySelector('#project-preview');
if (preview) {
  document.querySelectorAll('.orbit-node').forEach(node => {
    node.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const trigger = document.getElementById(node.hash.slice(1))?.querySelector('.preview-open');
      if (!trigger) return;
      event.preventDefault();
      preview.addEventListener('close', () => node.focus({preventScroll:true}), {once:true});
      trigger.click();
    });
  });
  for (const button of document.querySelectorAll('.preview-open')) {
    button.addEventListener('click', () => {
      const card = button.closest('.card');
      preview.querySelector('#preview-role').textContent = card.querySelector('.kicker').textContent;
      preview.querySelector('#preview-title').textContent = button.textContent;
      preview.querySelector('#preview-detail').textContent = button.dataset.preview;
      const action = card.querySelector('.launch,small').cloneNode(true);
      if (action.matches('a')) action.addEventListener('click', event => {
        if (event.ctrlKey || event.shiftKey || event.altKey || event.metaKey || event.button !== 0) return;
        event.preventDefault();
        preview.close();
        animateExit(action, card);
      });
      preview.querySelector('#preview-action').replaceChildren(action);
      const nexus=card.classList.contains('nexus');
      preview.dataset.project=nexus?'nexus':'';
      preview.querySelector('#preview-galaxy').hidden=!nexus;
      preview.showModal();
      preview.scrollTop=0;
      if(nexus)drawScenes();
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
  if(universeVideo) renderObservatorySky(universeVideo);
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
    fitVideo();
    const firstFrame=!video.classList.contains('has-frame');
    video.classList.add('has-frame');
    if(firstFrame)video.classList.add('pixel-reveal');
    if(!video.paused)video.classList.add('playing');
    settleEntrance();syncVideoVisibility();prepareUniverseVideo();
  }
  function decodedFrame(){
    if(!canShowVideo()||video.readyState<2)return;
    if(!video.paused && video.currentTime===0 && !video.dataset.presented)return;
    const remaining=intro.classList.contains('horizon-loading')
      ? Math.max(0,motionDuration(1500,900)-(performance.now()-entranceStarted)):0;
    if(firstFrameTimer!==undefined)return;
    if(remaining>0)firstFrameTimer=setTimeout(()=>{firstFrameTimer=undefined;showFirstFrame();},remaining);
    else showFirstFrame();
  }
  function fallback(){
    if(!canShowVideo())return;
    if(video.readyState>=2){settleEntrance();decodedFrame();return;}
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
      if(canShowVideo()){settleEntrance();decodedFrame();syncVideoVisibility();}
    });
  }
  // A decoded poster can be all Safari permits. Release the loading indicator
  // on failure and keep the next gesture eligible to start the loop.
  video?.addEventListener('stalled',()=>{if(video.readyState<2)settleEntrance();});
  // User interaction can unlock autoplay on browsers that initially refuse it.
  intro.addEventListener('pointerdown',()=>{if(video?.paused){playPending=false;startVideo();}},{passive:true});
  window.addEventListener('pageshow',()=>{if(!intro.hidden)startVideo();});
  window.addEventListener('focus',()=>{if(!intro.hidden)startVideo();});
  // Warm the second video after the entrance is playing, or as soon as the
  // visitor enters. Do not compete with the first video's initial load.
  function prepareUniverseVideo(){
    if(!universeVideo||main.hidden||!universeVideo.getClientRects().length||document.hidden||reduced.matches||navigator.connection?.saveData)return;
    if(!universeVideo.getAttribute('src')){
      universeVideo.preload='auto';
      universeVideo.src=universeVideo.dataset.src;
      universeVideo.load();
    }
  }
  function showUniverseFrame(){
    if(universeVideo && !main.hidden && !document.hidden && !reduced.matches &&
       !navigator.connection?.saveData && universeVideo.readyState>=2)
      universeVideo.classList.add('has-frame');
  }
  function startUniverseVideo(){
    if(!universeVideo||main.hidden||document.hidden||reduced.matches||navigator.connection?.saveData)return;
    // Not rendered (the live station replaces the static plate): do not decode it.
    if(!universeVideo.getClientRects().length){universeVideo.pause();return;}
    prepareUniverseVideo();
    showUniverseFrame();
    universeVideo.muted=true;
    universeVideo.play().then(()=>{
      if(main.hidden||document.hidden||reduced.matches){universeVideo.pause();return;}
      universeVideo.classList.add('playing');
    }).catch(()=>universeVideo.classList.remove('playing'));
  }
  universeVideo?.addEventListener('loadeddata',showUniverseFrame);
  universeVideo?.addEventListener('error',()=>universeVideo.classList.remove('playing','has-frame'));
  // Pause the sky footage while it is scrolled away or hidden behind the live station
  // (display:none reports no intersection), so it does not decode during scrolling.
  if(universeVideo)new IntersectionObserver(([entry])=>{if(entry.isIntersecting)startUniverseVideo();else universeVideo.pause();}).observe(universeVideo);
  video?.addEventListener('loadedmetadata',fitVideo);
  for(const event of ['loadeddata','canplay','playing','timeupdate'])video?.addEventListener(event,decodedFrame);
  video?.addEventListener('pause',syncVideoVisibility);
  video?.addEventListener('error',()=>{video.classList.remove('playing','has-frame');fallback();});
  try { remember.checked=localStorage.getItem('sheety-skip')==='yes'; } catch {}
  async function refreshSheetLogin(){
    const origin=main.dataset.sheetBroker;
    if(!origin)return;
    try{
      const response=await fetch(origin+'api/auth/sheet/status',{credentials:'include',cache:'no-store'});
      if(!response.ok)return;
      const {signedIn,displayName,pointsBalance}=await response.json();
      const balance=signedIn&&Number.isSafeInteger(pointsBalance)&&pointsBalance>=0?pointsBalance.toLocaleString()+' SP':'— SP';
      const rewardBalance=rewards?.querySelector('#rewards-balance');if(rewardBalance)rewardBalance.textContent=balance;
      const button=document.querySelector('#login-open');
      button.replaceChildren();
      if(signedIn){
        const name=typeof displayName==='string' && displayName.trim() ? displayName.trim().slice(0,100) : 'Account';
        const avatar=document.createElement('span');
        avatar.className='account-avatar';avatar.setAttribute('aria-hidden','true');
        avatar.textContent=name.split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join('').toUpperCase();
        const label=document.createElement('span');label.className='account-name';label.textContent=name;
        const sp=document.createElement('span');sp.className='account-sp';sp.textContent=balance;
        button.append(avatar,label,sp);button.setAttribute('aria-label','Account menu for '+name+', '+balance);
        const wallet=login?.querySelector('#sheet-wallet');if(wallet){wallet.hidden=false;wallet.querySelector('#sheet-wallet-name').textContent=name;wallet.querySelector('#sheet-wallet-balance').textContent=balance;}
      }else{button.textContent='Log in ↗';button.removeAttribute('aria-label');const wallet=login?.querySelector('#sheet-wallet');if(wallet)wallet.hidden=true;}
      const signout=login?.querySelector('#sheet-signout');
      if(signout){signout.hidden=!signedIn;signout.action=origin+'api/auth/logout?return=universe';}
      const primary=login?.querySelector('.sheet-central-login');
      if(primary){primary.querySelector('span:nth-child(2)').textContent=signedIn?'Google · Connected':'Continue with Google';if(signedIn){primary.removeAttribute('href');primary.setAttribute('aria-disabled','true');}else{primary.href=origin+'api/auth/google?return=universe';primary.removeAttribute('aria-disabled');}}
      const routes={onda:'',abyss:'api/sheet/login'};
      for(const [app,path] of Object.entries(routes)){
        const link=main.querySelector('.'+app+' .launch');
        if(link){
          link.dataset.guestHref ||= link.href;
          link.href=signedIn?new URL('/'+path,link.dataset.guestHref).href:link.dataset.guestHref;
          if(app==='abyss')for(const launch of document.querySelectorAll('[data-play-abyss]'))launch.href=link.href;
        }
      }
    }catch{ /* Guest navigation remains usable. */ }
  }
  window.addEventListener('pageshow',()=>{refreshSheetLogin();});
  document.querySelector('#login-open')?.addEventListener('click',refreshSheetLogin);
  document.querySelectorAll('[data-rewards-open]').forEach(button=>button.addEventListener('click',refreshSheetLogin));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!main.hidden)refreshSheetLogin();});
  function reveal(focus=true){
    clearTimeout(timer);
    intro.classList.remove('entering');
    settleEntrance();
    intro.hidden=true;
    main.hidden=false;
    video?.pause();
    startUniverseVideo();
    document.body.classList.add('inside');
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
    if(!video)prepareUniverseVideo();
    window.scrollTo(0,0);
    drawScenes();
  }
  function enter(skip=false){
    if(intro.hidden)return;
    if(intro.classList.contains('entering') && !skip)return;
    const finish=()=>{history.replaceState(null,'','#universe');if(skip)reveal();else playTitle(()=>reveal(false));};
    prepareUniverseVideo();
    if(skip || reduced.matches)finish();
    else {intro.classList.add('entering');timer=setTimeout(finish,1850);}
  }
  for(const selector of ['.target','.enter'])intro.querySelector(selector).addEventListener('click',e=>{e.preventDefault();enter();});
  document.querySelector('#replay').addEventListener('click',e=>{e.preventDefault();history.replaceState(null,'','#entrance');showEntrance();if(e.detail===0)intro.querySelector('.enter').focus({preventScroll:true});});
  remember.addEventListener('change',()=>{try{localStorage.setItem('sheety-skip',remember.checked?'yes':'no');}catch{}});
  function openAccountReturn(checkout){
    hideTransit();reveal(false);
    const note=login?.querySelector('#sandbox-return-note');
    if(note){note.hidden=!['sandbox-return','sandbox-cancel'].includes(checkout);note.textContent=checkout==='sandbox-return'?'Returned from PayPal Sandbox. Payment verification is separate; test SP never appear in your real account.':checkout==='sandbox-cancel'?'Returned from a cancelled sandbox checkout. No payment status is inferred from this page.':'';}
    if(login&&!login.open){login.showModal();login.scrollTop=0;}
  }
  window.addEventListener('hashchange',()=>{if(location.hash==='#account'){openAccountReturn();return;}if(location.hash.startsWith('#destination-')){reveal(false);document.getElementById(location.hash.slice(1))?.scrollIntoView();return;}if(location.hash==='#entrance')showEntrance();else {const returning=location.hash==='#return';if(returning)history.replaceState(null,'','#universe');reveal();if(returning)returningToUniverse();}});
  reduced.addEventListener('change',()=>{if(reduced.matches){settleEntrance();video?.pause();universeVideo?.pause();video?.classList.remove('playing','has-frame','pixel-reveal','has-poster');universeVideo?.classList.remove('playing','has-frame');if(intro.classList.contains('entering'))enter(true);}else {startVideo();startUniverseVideo();}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(videoLoadTimer);clearTimeout(firstFrameTimer);videoLoadTimer=firstFrameTimer=undefined;video?.pause();universeVideo?.pause();}else{startVideo();startUniverseVideo();}});
  const isReturning=location.hash==='#return' || (location.hash==='#universe' && performance.getEntriesByType('navigation')[0]?.type==='back_forward');
  const returnParams=new URLSearchParams(location.search);
  if(returnParams.get('view')==='account'){const checkout=returnParams.get('checkout');history.replaceState(null,'','/#account');openAccountReturn(checkout);}
  else if(location.hash==='#account')openAccountReturn();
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
  // Defer both heavy renderers until the portal is visible.
  function prepareOrbit(){
  import('./galaxy-map.js').then(({galaxyMap})=>galaxyMap()).catch(()=>document.body.classList.remove('space-3d'));
  import('./station-flight.js').then(({stationFlight})=>stationFlight(flightSwitch)).catch(()=>{
    flightSwitch.hidden=true;
    flightSwitch.closest('.observatory').classList.add('static-view');
    document.querySelector('.flight-status').textContent='Explore destinations below.';
  });
  }
  if(!main.hidden)prepareOrbit();
  else {
    const watch=new MutationObserver(()=>{if(!main.hidden){watch.disconnect();prepareOrbit();}});
    watch.observe(main,{attributes:true,attributeFilter:['hidden']});
  }
}
