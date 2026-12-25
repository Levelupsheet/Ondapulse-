let lastCalls=0,lastTris=0
let nextHUD=0,cameraDt=1/60,brakeCue=0,keys={},touch={},axis=0,buttons=[],last=performance.now(),accum=0,scale=1,elapsed=0,frames=0,notice='',until=0,ms=0,ping=0
function resize(){
 let w=innerWidth,h=innerHeight
 const cap=matchMedia('(pointer:coarse)').matches?1850000:2560000
 const touchRace=platform?.wormhole&&matchMedia('(pointer:coarse)').matches
 const density=quality===3?min(Math.max(devicePixelRatio,1),3,Math.sqrt(cap/Math.max(1,w*h))):min(devicePixelRatio,[.72,1,1.65][quality])
 camera.aspect=w/h;renderer.setPixelRatio(touchRace?platform.raceDensity(quality,w,h,devicePixelRatio,scale):density*scale);renderer.setSize(w,h)
}
window.onresize=resize
function say(s,d=1){notice=s;until=performance.now()+1000*d}
// The five cameras, in the order C (or B on a pad) goes through them. The wide one is the far chase.
const CAMS=['Chase','Close chase','Far chase','Cockpit','Side chase']
// Which camera is on, beside the camera button, with its key (shown on a desktop-class window only; base.html).
function camLabel(){const label=$('camtext'),button=$('cam');if(label)label.textContent=CAMS[cam]+' '+(cam+1)+'/'+CAMS.length;button?.setAttribute?.('aria-label','Change camera. Now: '+CAMS[cam])}
function changeCam(){cam=(cam+1)%5;say(CAMS[cam]+' camera',.8);camLabel()}
camLabel()
$('cam').onclick=changeCam;$('pause').onclick=pause
window.onkeydown=e=>{
 if(binding&&screen==='settings'){e.preventDefault();if(e.code!=='Escape'&&!['KeyC','Tab','Enter'].includes(e.code)){
    cfg.bind??={}
    const displaced=['KeyA','KeyD','KeyW','KeyS','Space','KeyR'].find(k=>k!==binding&&(cfg.bind[k]||k)===e.code)
    if(displaced)cfg.bind[displaced]=cfg.bind[binding]||binding
    cfg.bind[binding]=e.code;save('options',cfg)
   }binding='';settings();return}
 if(!e.repeat){sound();if(e.code==='Escape')game?pause():home();if(game&&e.code==='KeyC')changeCam()}
 if(!menu.hidden)return
 e.preventDefault();keys[e.code]=1
}
window.onkeyup=e=>delete keys[e.code]
let binding='',tiltActive=false,tiltAxis=0,neutral=null,tiltTimer
function clearTilt(){neutral=null;tiltAxis=0}
function bank(e){
 if(!tiltActive||!Number.isFinite(e.gamma)||!Number.isFinite(e.beta))return
 const angle=(window.screen?.orientation?.angle??window.orientation??0)*Math.PI/180
 const roll=e.gamma*Math.cos(angle)+e.beta*Math.sin(angle)
 neutral??=roll
 const delta=roll-neutral
 tiltAxis=.76*tiltAxis+.24*Math.sign(delta)*clamp((Math.abs(delta)-3)/(cfg.sensitivity||42),0,.38)
 clearTimeout(tiltTimer);tiltTimer=setTimeout(clearTilt,1000)
}
async function toggleTilt(){
 const sensor=window.DeviceOrientationEvent
 try{
  if(!tiltActive&&(!sensor||sensor.requestPermission&&await sensor.requestPermission()!=='granted'))throw Error()
  tiltActive=!tiltActive;clearTilt()
  if(tiltActive)window.addEventListener('deviceorientation',bank)
  else window.removeEventListener('deviceorientation',bank)
  settings()
 }catch{if($('tiltInfo'))$('tiltInfo').textContent='Motion access unavailable. Use the touch stick or allow motion in your browser.'}
}
window.addEventListener('orientationchange',clearTilt)
const pointers=new Map()
function updatePedals(){
 touch={}
 for(const id of pointers.values())touch[id]=1
 if(!touch.joy){axis=0;$('joy').firstChild.style.transform=''}
 for(const pedal of document.querySelectorAll('#touch button'))pedal.classList?.toggle('held',!!touch[pedal.id])
}
window.onblur=()=>{keys={};pointers.clear();updatePedals();clearTilt();if(game&&!online&&!paused&&!game.finished)pause()}
let gasTap=-1000,itemUntil=0,boostUntil=0,arming=false,warm=0
// Gas is held and double tapped for boost: on iOS that is exactly the gesture that opens
// the text magnifier over the button. Pedals, stick and track never hand a touch to Safari.
guardTouch({held:'canvas,#view,#joy,#touch'})
for(const b of document.querySelectorAll('#touch button,#joy')){
 function drag(e){
  if(!pointers.has(e.pointerId))return
  if(b.id==='joy'){
   const rect=b.getBoundingClientRect(),r=(rect.width||116)/2
   axis=clamp((e.clientX-rect.left-r)/(r*.70),-1,1)
   b.firstChild.style.transform='translateX('+axis*34+'px)'
  }else if(['gas','brake','boost'].includes(b.id)&&Number.isFinite(e.clientY)){
   const next=document.elementFromPoint(e.clientX,e.clientY)?.id
   if(['gas','brake','boost'].includes(next)&&next!==pointers.get(e.pointerId)){pointers.set(e.pointerId,next);updatePedals()}
  }
 }
 b.onpointerdown=e=>{
  if(b.id==='item')itemUntil=performance.now()+160
  if(b.id==='gas'){
   const now=performance.now()
   if(now-gasTap<320){boostUntil=now+1600;gasTap=-1000}else gasTap=now
  }
  e.preventDefault?.();b.setPointerCapture(e.pointerId);pointers.set(e.pointerId,b.id);updatePedals();drag(e)}
 b.onpointermove=drag
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{pointers.delete(e.pointerId);updatePedals()}
}
window.addEventListener('gamepaddisconnected',()=>{buttons=[];if(game&&!paused&&!online&&!game.finished)pause()})
function input(){
 let pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean),b=pad?.buttons.map(v=>v.value)||[],edge=i=>b[i]&&!buttons[i],x=pad?.axes[0]||0
 if(pad){
  if(!menu.hidden){
   let items=[...menu.querySelectorAll('button,a,select,input')],i=items.indexOf(document.activeElement),dir=edge(12)?-1:edge(13)?1:0,el=items[i]
   if(dir||i<0)items[i<0?0:(i+dir+items.length)%items.length]?.focus()
   let dx=edge(14)?-1:edge(15)?1:0
   if(dx&&el?.tagName==='SELECT'){el.selectedIndex=clamp(el.selectedIndex+dx,0,el.options.length-1);el.dispatchEvent(new Event('change',{bubbles:true}))}
   else if(dx&&el?.type==='range'){el.value=+el.value+dx*.05;el.dispatchEvent(new Event('change',{bubbles:true}))}
   else if(dx)items[(i+dx+items.length)%items.length]?.focus()
   if(edge(0))el?.click()
   if(edge(1))game&&!game.finished?pause():home()
  }else if(edge(1))changeCam()
  if(edge(9))pause()
  if(edge(8)&&game)say(tracks[track]+' · '+mode)
 }
 buttons=b
 const k=(...a)=>+a.some(v=>keys[cfg.bind?.[v]||v])
 const throttle=cfg.swap?0:7, boostKey=cfg.swap?7:0
 return [clamp((touch.joy||abs(x)>cfg.dead||k('KeyD','KeyA','ArrowLeft','ArrowRight')?axis:tiltAxis)+(abs(x)>cfg.dead?x:0)+k('KeyD','ArrowRight')-k('KeyA','ArrowLeft'),-1,1),touch.brake?0:touch.gas||touch.boost||k('KeyW','ArrowUp')||b[throttle]||+cfg.auto,touch.brake||k('KeyS','ArrowDown')||b[6]||0,+(!!(!touch.brake&&(touch.boost||performance.now()<boostUntil)||k('Space')||b[boostKey])),(touch.right||k('KeyE')||b[5]||0)-(touch.left||k('KeyQ')||b[4]||0),+(!!(platform?.wormhole?(touch.item||performance.now()<itemUntil||k('KeyF')||b[2]):touch.reset||k('KeyR')||b[3]))]
}
function instruments(){
 let p=game.cars[watch],c=game.c,rank=order(game).indexOf(p)+1,z=c.zones[p.zone%20],d=(z.s-p.s%c.length+c.length)%c.length
 hud.className=(p.fire?'fire ':'')+(p.immune>.31?'hit ':'')+(cam===3?'pilot':'')
 if(platform?.wormhole){
  platform.wormhole.display.update(rank,game.cars.length,min(p.lap+1,game.laps),game.laps,fmt(game.t||.001),max(0,p.s-(c.start||0)),c.length-(c.start||0),p.v,p.stored,p.charge||1,p.active&&p.active.until>game.t?{kind:p.active.kind,left:p.active.until-game.t,span:p.active.span}:null)
 }else{
  $('place').innerHTML='<strong>'+rank+'</strong> / '+game.cars.length+(game.laps>1||mode==='Practice'?'　<small>LAP '+min(p.lap+1,game.laps)+' / '+(mode==='Practice'?'∞':game.laps)+'</small>':'')
  $('clock').innerHTML='<b>'+fmt(game.t-p.start||.001)+'</b><br><small>'+fmt(game.t||.001)+' · BEST '+fmt(p.best)+(online?' · '+ping+' MS':'')+'</small>'
  $('speed').innerHTML='<strong>'+Math.round(p.v*3.6)+'</strong> <small>KM/H</small>'
  $('raceLine').value=(p.s%c.length)/c.length
 }
 $('shield').value=p.h/specs[p.ship[0]-1][6];$('energy').value=p.e/100
 $('shieldText').textContent=(p.h<26?'⚠ Low ':'Shield ')+Math.ceil(p.h)
 $('boostStatus').textContent=(p.fire?'Overdrive ':'Boost ')+Math.round(p.e)+'%'+(platform?.wormhole?(p.draft?' · Slipstream':p.flow>=.99?' · Flow':''):'')
 // A double tap on Gas with an empty meter does nothing: say why, at most once every twelve seconds.
 if(platform?.wormhole&&performance.now()<boostUntil&&!p.fire&&p.e<=1.5&&performance.now()>(p.dryAt||0)){p.dryAt=Infinity;say('Boost empty · it refills while you cruise',1.6)}
 if(platform?.wormhole&&p.used&&p.lastUsed!==p.usedAt){
  p.lastUsed=p.usedAt;say(p.used+' deployed',1);tone(880,.3)
 }
 $('speed').className=p.fire?'pushed':''
 const next=c.items?.[p.itemIndex||0],range=next?next.s-p.s:Infinity
 $('nextTurn').textContent=range>=0&&range<420?(next.x<0?'‹ ':next.x>0?'› ':'• ')+next.kind+' '+Math.ceil(range/10)*10+' m':abs(c.at(p.s+145).k)>.41?(c.at(p.s+145).k<0?'❮❮  LEFT':'RIGHT  ❯❯'):''
 // A seeker locked on the pilot: say so, and from which side, with a tone that rises as it closes.
 const lock=platform?.wormhole&&(game.shots||[]).find(shot=>shot.to===p.i&&shot.s<p.s)
 if(lock){
  if(performance.now()>(p.lockTone||0)){p.lockTone=performance.now()+120+Math.min(400,(p.s-lock.s)*1.5);tone(700+Math.max(0,300-(p.s-lock.s))*3,.06,'square',.16,900)}
 }
 if(platform?.wormhole&&!p.done&&c.length-p.s<600&&c.length-p.s>0)$('nextTurn').textContent='EXIT · '+Math.ceil((c.length-p.s)/10)*10+' m'
 if(platform?.wormhole&&d>=0&&d<JUMP.warn&&z.kind==='jumpwell')$('nextTurn').textContent='JUMP · BOOST TO CLEAR · '+Math.ceil(d/10)*10+' m'
 if(platform?.wormhole&&d>=0&&d<550&&['meteor','well','beam'].includes(z.kind))
  $('nextTurn').textContent=({meteor:'METEOR',well:'BLACK HOLE',beam:'PULSAR'})[z.kind]+' · '+Math.ceil(d/10)*10+' m '+(z.x===0?'‹  ›':z.x>0?'‹ LEFT':'RIGHT ›')
 if(lock)$('nextTurn').textContent='SEEKER LOCK · '+Math.max(0,Math.round(p.s-lock.s))+' m '+(lock.x<p.x-3?'‹ LEFT':lock.x>p.x+3?'RIGHT ›':'BEHIND')
 if(platform?.wormhole)$('notice').className=count>0?'counting':''
 $('notice').textContent=count>0?Math.ceil(count):performance.now()<until?notice:d<230&&['danger','beam'].includes(z.kind)?z.x<0?'Keep right ›':z.x>0?'‹ Keep left':'Avoid center':''
 // No canvas work for the hidden landscape map.
 if(platform?.wormhole&&matchMedia('(max-height:480px) and (orientation:landscape)').matches)return
 const zoom=c.mapScale||.047
 let m=$('map').getContext('2d');m.clearRect(0,0,280,220);m.beginPath()
 for(let i=0;i<=2048;i+=8){let a=c.points[i];m.lineTo(140+a.x*zoom,110+a.z*zoom)}
 m.strokeStyle='#08152a';m.lineWidth=11;m.stroke();m.strokeStyle='#a2eaff';m.lineWidth=4;m.stroke()
 for(let a of [...game.cars].reverse()){let v=c.at(a.s);m.beginPath();m.arc(140+v.x*zoom,110+v.z*zoom,a===p?10:6,0,TAU);m.fillStyle=a===p?'#48feff':'#ff458d';m.fill()}
}
function loop(now){
 requestAnimationFrame(loop)
 let raw=max(0,(now-last)/1000),dt=min(.25,raw);last=now;cameraDt=dt
 if(document.hidden)return
 // Frame times for the gate (directive 5.1); the host decides whether anyone can read them.
 if(platform?.meter){const m=renderer.info.memory;platform.meter.sample(now,m&&{textures:m.textures,geometries:m.geometries})}
 lastInput=input()
 let active=game&&!game.finished&&(!paused||online)
 if(active){
  let oldRank=order(game).indexOf(game.cars[me]),p=game.cars[me],was=p.lap,hit=p.hits,turbo=p.fire,zone=p.zone,previous=Math.ceil(count),begin=performance.now()
  if(online)networkFrame(dt)
  else if(count>0){
   if(!arming)count=max(0,count-dt)
   if(platform?.wormhole)for(const car of game.cars)car.s=car.grid-count*168
  }
  else if(platform?.wormhole?.ships){
   platform.wormhole.sync(game,lastInput)
   if(!game.t)say('Linking wing…',.4)
  }
  else{
   accum+=dt
   while(accum>=step&&!p.done&&!p.out){
    tick(game,[platform?.wormhole?platform.wormhole.sample(lastInput):lastInput]);accum-=step
    if(mode==='Time Trial'&&record.length<=game.t*10)record.push([+p.s.toFixed(2),+p.x.toFixed(2)])
   }
  }
  ms=performance.now()-begin
  if(oldRank>order(game).indexOf(p)&&game.t>2)say('Pass  +1',.52)
  if(previous>Math.ceil(count)){tone(count<=0?960:480,.2);if(count<=0)say('GO',.6)}
  if(zone!==p.zone&&p.zone%5===0){
   tone(800,.1,'sine',.13,1300)
   let ref=playback?.findIndex(s=>s[0]>=p.s)??-1
   say('Split '+fmt(game.t)+(ref>=0?'   '+(game.t-ref/10>=0?'+':'')+(game.t-ref/10).toFixed(2):''),1.2)
  }
  if(zone!==p.zone&&game.c.zones[zone%20].kind==='warp'){tone(750,.48,'sine',.34,60);setTimeout(()=>tone(80,.5,'triangle',.32,680),380)}
  if(p.lap!==was){say(p.lap===game.laps-1?'Final lap':'Lap '+(p.lap+1));tone(530,.35,'sine',.3,840)}
  if(p.hits!==hit){tone(160,.28,'sawtooth',.2,28);navigator.getGamepads?.()[0]?.vibrationActuator?.playEffect?.('dual-rumble',{duration:140,strongMagnitude:.45,weakMagnitude:.25})?.catch(()=>{})}
  if(abs(lastInput[4])>.2&&now>brakeCue){tone(740,.24,'triangle',.084,95);brakeCue=now+430}
  if(p.pickup&&p.shown!==p.pickupAt){
   p.shown=p.pickupAt;tone(600,.32,'sine',.33,1270)
   if(p.pickup==='Overcharge'){tone(900,.3,'sine',.3,1900);say(p.stored+' overcharged ×2',1.3)}
   else say(p.pickup+(p.charge===2?' ×2':'')+(matchMedia('(pointer:coarse)').matches?' ready · tap it to use':' · F / X to fire'),1.6)
  }
  // What the pilot's items did, and what was done to the pilot.
  if(platform?.wormhole&&game.fx)for(const e of game.fx){
   if(e.t<=(p.fxSeen||0))continue
   p.fxSeen=e.t
   if(e.kind==='EMP-wave'){if(e.by===p.i)say(p.caught?'EMP · '+p.caught+' jammed':'EMP · no rival in range',1.1);continue}
   if(e.kind==='jump-clear'){if(e.by===p.i){say('Clean jump · boost +'+BOOST.clean,1);tone(660,.3,'sine',.3,1320)}continue}
   if(e.kind==='jump-fall'){if(e.by===p.i){say('Fell short · boost at the lip to clear',1.6);tone(220,.7,'sawtooth',.3,40)}continue}
   if(e.kind==='jump-reset'){if(e.by===p.i)tone(300,.3,'triangle',.3,900);continue}
   if(e.kind==='near'){if(e.by===p.i){say('Near miss · boost +'+BOOST.near,.8);tone(980,.16,'sine',.2,1400)}continue}
   if(e.final){if(e.by===p.i)say(e.kind+' · too close to the exit',1.1);continue}
   const place=q=>'P'+(order(game).indexOf(game.cars[q])+1)
   if(e.by===p.i&&e.to!==p.i){say(e.blocked?e.kind+' blocked · '+place(e.to):e.kind+' hit · '+place(e.to),1.1);tone(e.blocked?300:1040,.3,'triangle',.3,e.blocked?180:1500)}
   else if(e.to===p.i){say(e.blocked?'Aegis blocked '+e.kind:e.by===p.i?'Hit your own mine':'Hit by '+e.kind,1.1);if(!e.blocked)tone(140,.34,'sawtooth',.26,40)}
  }
  if(p.fire&&!turbo)tone(110,.46,'triangle',.48,780)
  if(zone!==p.zone&&game.c.zones[zone%20].kind==='heal'&&abs(p.x-game.c.zones[zone%20].x)<8){tone(410,.33,'sine',.36,990);say('Recharged',.55)}
  if(platform?.wormhole&&!platform.wormhole.ships&&!game.finished&&fieldHome(game,me)){game.finished=true;say('Field is home · returning to flight',1.6);platform.wormhole.exit();return}
  if(!online&&(p.out||p.done||mode==='Survival'&&game.cars.slice(1).every(a=>a.out)))results()
  else if(now>nextHUD||p.hits!==hit||previous>Math.ceil(count)){nextHUD=now+48;instruments()}
 }
 if(audio){let p=active&&game.cars[me];engine.frequency.setTargetAtTime(p?43+p.v*.39+(p.fire?54:0):35,audio.currentTime,.07);thrust.gain.setTargetAtTime(p?p.fire?.36:.18:.025,audio.currentTime,.1)}
 mix(active&&game.cars[me])
 if(!arming&&count<=0){elapsed+=raw;frames++}
 if(elapsed>=1){
  let fps=frames/elapsed
  if((active||show)&&fps<32&&scale>(platform?.wormhole?(quality>1?.77:.65):.61)){scale=Math.max(platform?.wormhole&&quality>1?.77:.6,scale-.1);resize()}else if(fps>56&&scale<.98){scale+=.05;resize()}
  $('perf').textContent=cfg.perf?Math.round(fps)+' FPS · '+(1000/fps).toFixed(1)+' ms · '+lastCalls+' calls · '+lastTris+' tris · sim '+ms.toFixed(2)+' ms · Q'+quality+' ×'+scale.toFixed(2)+' · '+ping+' ms':''
  frames=elapsed=0
 }
 // Past the line the rules are finished: the ship is carried on to the far mouth for the picture only.
 if(game?.after&&platform?.wormhole){const p=game.cars[me];p.s+=max(p.v,230)*min(dt,.05);p.x*=1-min(1,dt*3);p.dx=0;p.fire=true}
 render(now*.001)
 if(arming&&++warm===5){resize();platform.wormhole.ready()}
 if(cfg.perf){const r=renderer.info.render;lastCalls=r.drawCalls??r.calls;lastTris=r.triangles}
}
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();window.onblur()})
renderer.domElement.addEventListener('webglcontextrestored',()=>{if(show){show.detailLevel=-1;hangar()}else circuit(game);resize();render(performance.now()*.001)})
resize()
if(platform?.wormhole){
 const route=platform.wormhole
 selected=route.ship;track=route.track;laps=1;difficulty=1
 mode='Quick Race';screen='race';roster=names;count=0;cfg.auto=false
 me=watch=route.seat||0
 game=route.grid(race(track,laps,mode,difficulty,route.ships||[selected]))
 arming=true;count=3
 launch()
 // Compile pipelines at a small resolution behind the transition.
 renderer.setPixelRatio(.25);renderer.setSize(innerWidth,innerHeight)
 document.body.classList.add('riftRace')
 $('gas').setAttribute('aria-label','Gas · Double tap to boost')
 function releaseGrid(event){
  if(event.source!==parent||event.origin!==location.origin||event.data?.type!=='quantum-go')return
  removeEventListener('message',releaseGrid)
  last=performance.now();arming=false;racePicture()
 }
 addEventListener('message',releaseGrid)
}else{home();refresh()}
requestAnimationFrame(loop)
