let actions=[]
function btn(label,fn,cls=''){return '<button class="'+cls+'" data-i="'+(actions.push(fn)-1)+'">'+label+'</button>'}
function select(label,list,value,fn){
 return '<label>'+label+'<select data-i="'+(actions.push(e=>fn(+e.target.value))-1)+'">'+list.map((s,i)=>'<option value="'+i+'" '+(i===value?'selected':'')+'>'+esc(s)+'</option>').join('')+'</select></label>'
}
const menu=$('menu'),hud=$('hud'),back=()=>btn('‹ Back',()=>paused?pausePanel():home())
menu.onclick=e=>{let b=e.target.closest('button');if(b){tone(460,.085,'sine',.21*cfg.ui,850);actions[b.dataset.i]?.(e)}}
menu.onchange=e=>actions[e.target.dataset.i]?.(e)
const exit='<a href="https://www.sheethole.net/#universe">SheeTy Universe ↗</a>'
function draw(s,isHome=false){
 menu.hidden=false;menu.scrollTop=0;menu.className=isHome?'home':''
 // Inside the Abyss the race is the stage's wormhole; only the standalone game carries its own name.
 menu.innerHTML=isHome?s:'<article><small class=tag>'+(document.body?.classList.contains('riftRace')?'Wormhole race':'Quantum SheeT &nbsp; / &nbsp; Racing division')+'</small>'+s+'</article>'
 menu.querySelector('.main')?.focus({preventScroll:true})
}
function home(){
 if(online)leave()
 paused=false;game=null;me=watch=0;hud.hidden=true;screen='home';cup=null;actions=[]
 if(!show)hangar()
 draw('<small class=tag>SheeTy Universe &nbsp; / &nbsp; 2186</small><h1>Quantum<br><span>SheeT</span> <i></i></h1><div id=id>'+profile()+'</div><div id=nav>'+modes.map((m,i)=>btn(m,()=>setup(m),i===0?'main full':i===1?'full':'')).join('')+btn('Hangar',garage)+btn('Records',records)+btn('Settings',settings)+btn('Controls',guide)+exit.replace('<a ','<a class=full ')+'</div><div id=info><small>'+rarity[selected[1]]+' &nbsp; / &nbsp; '+selected[1]+' &nbsp; / &nbsp; '+(owned(selected)?'Owned':'Loaner')+'</small><h2>ABYSS &nbsp; 0'+selected[0]+'</h2><div>'+btn('‹',()=>cycle(-1))+btn('Select ship',garage)+btn('›',()=>cycle(1))+'</div></div>',true)
}
function owned(s){return account?.ships.some(a=>a.join()===s.join())}
function profile(){return account?esc(account.name)+' · Lv '+(1+floor(account.xp/500))+(account.sp!=null?' · '+account.sp+' SP':''):portalIdentity?esc(identityLabel()):'<a href="https://onda.sheethole.net/api/auth/google?return=quantum">Sign in with SheeTy ID ↗</a>'}
function choose(s){selected=s;save('ship',s);hangar()}
function cycle(d){choose([(selected[0]+2+d)%3+1,selected[1]]);home()}
function garage(){
 screen='garage';actions=[]
 let [n,col]=selected,s=specs[n-1],stats=account?.stats.find(a=>a.ship===n+'-'+col)
 draw('<div id=id>'+profile()+'</div><div id=nav><small class="tag full">Abyss hangar / '+(owned(selected)?'Owned · Racing Lv '+(1+floor((stats?.xp||0)/250)):'Local loaner')+'</small><h2 class=full>HULL 0'+n+'</h2>'+btn('‹ Previous',()=>{choose([(n+1)%3+1,col]);garage()})+btn('Next ›',()=>{choose([n%3+1,col]);garage()})+'<div class=full>'+select('Livery',Object.keys(colors).map(c=>c+' · '+rarity[c]),Object.keys(colors).indexOf(col),i=>{choose([n,Object.keys(colors)[i]]);garage()})+['Top speed','Acceleration','Handling','Shields','Stability','Boost duration'].map((v,i)=>'<label>'+v+'<meter class="stat-gauge" max="'+[310,90,60,120,5,4][i]+'" value="'+(i===5?100/s[5]:s[[0,1,2,6,4][i]])+'"></meter></label>').join('')+'</div>'+btn('Confirm',home,'main full')+'</div><div id=info>'+btn('Rotate ◇',()=>spin+=1.2)+btn('Ignite',()=>{previewUntil=performance.now()*.001+2;tone(93,.74,'triangle',.36,565)})+'</div>',true)
}
function setup(m){
 screen='setup';mode=m;actions=[]
 const on=m===modes[1],gp=m===modes[2]
 draw('<h2>'+m+'</h2>'+select(gp?'Opening track':'Circuit',tracks,track,i=>{track=i;setup(m)})+circuitCard(track)+'<small class=tag>'+rating[track]+' · '+(course(track).length/1000).toFixed(2)+' KM</small><p>'+['Follow amber pads for speed and green pads for repairs.','Watch for tight bends under the skyline.','Bank around the event horizon. Avoid red barriers.','Brake early on the canyon descent.','Red reactor gates pulse on and off.','White strips reduce steering grip.','Violet hoops trigger overdrive through the rolls.','Keep your line through the vertical loop.'][track]+'</p>'+
 (on?'<p>Ranked grid · 3 laps · Pilot AI fills vacant seats. Continue practicing while you wait.</p>'+(account?select('Owned hull',account.ships.map(a=>'#'+a.join(' · ')),max(0,account.ships.findIndex(a=>owned(selected)&&a.join()===selected.join())),i=>{choose(account.ships[i]);setup(m)}):portalIdentity?'<p>Signed in as '+esc(portalIdentity.displayName||'Pilot')+'. Multiplayer is unavailable. Local races stay on this device.</p>'+btn('Retry connection',refresh):'<a href="https://onda.sheethole.net/api/auth/google?return=quantum">Sign in with SheeTy ID ↗</a>')+'<p id=status></p>':
 select('Laps',[1,2,3,4,5],laps-1,i=>laps=i+1)+(m==='Practice'?'':m==='Time Trial'?'<p>Beat your fastest local run. A saved ghost appears on your next attempt.</p>':select('AI pilots',levels,difficulty,i=>difficulty=i))+
 (gp?'<p>Four races · 10 / 7 / 5 / 3 / 2 / 1 points by finishing order.</p>':m==='Survival'?'<p>Zero shields eliminates you. Finish first or outlast every rival.</p>':m==='Practice'?'<p>Unlimited laps. No records or rewards.</p>':''))+
 '<section>'+back()+(on&&!account?'':btn(on?'Join grid':'Start race',()=>{if(on)return join();cup=gp?{round:1,scores:Array(6).fill(0)}:null;start()},'main'))+'</section>')
}
function settings(){
 screen='settings';binding='';actions=[]
 function set(k,v){cfg[k]=v;save('options',cfg);if(master)master.gain.value=cfg.volume;if(document.body)document.body.className=cfg.calm?"calm":""}
 draw('<h2>Settings</h2>'+btn(tiltActive?'Turn tilt off':'Enable tilt steering',toggleTilt)+'<p id=tiltInfo>'+(tiltActive?'Hold your phone level with your usual driving position. Turn tilt off and on to recenter.':'Optional slight banking. Hold your phone steady when enabling.')+'</p>'+select('Graphics',['Low','Medium','High','Ultra','Automatic'],cfg.quality,i=>{quality=i===4?autoQuality():i;set('quality',i);scale=1;resize();if(show)hangar()})+
 select('Tilt response',['Gentle','Normal','Fast'],[62,42,28].indexOf(cfg.sensitivity||42),i=>set('sensitivity',[62,42,28][i]))+
 select('Controller',['RT drive • A boost','A drive • RT boost'],+!!cfg.swap,i=>set('swap',!!i))+
 '<section>'+['KeyA','KeyD','KeyW','KeyS','Space','KeyR'].map((v,i)=>btn(['Left','Right','Drive','Brake','Boost','Reset'][i]+' · '+(cfg.bind?.[v]||v).replace('Key',''),e=>{binding=v;e.target.textContent='Press a key…'})).join('')+btn('Defaults',()=>{binding='';set('bind',{});settings()})+'</section>'+
 ['volume','music','fx','dead','ui'].map((k,i)=>'<label>'+['Master','Music','Effects','Stick dead zone','Interface'][i]+'<input type=range min=0 max="'+(i===3?.45:1)+'" step=.01 value="'+cfg[k]+'" data-i="'+(actions.push(e=>set(k,+e.target.value))-1)+'"></label>').join('')+
 ['auto','calm','perf'].map((k,i)=>select(['Auto accelerate','Reduced motion','Performance'][i],['Off','On'],+cfg[k],v=>set(k,!!v))).join('')+'<section>'+back()+btn('Controls',guide)+'</section>')
}
function guide(){
 actions=[];draw('<h2>Controls</h2><p>Steer with A / D or arrows. Hold W or ↑ to accelerate and S or ↓ to brake. Use Q / E for airbrakes, Space for boost and R to recover. C cycles views. Esc opens the race menu.</p><p>Controller · Left stick steers, RT / LT drive and brake, bumpers drift, A boosts, B changes camera, Y recovers and Start pauses. Use the D-pad and A in menus.</p><p>Touch · Drag the left stick. Slide from GAS to BOOST and back with one thumb. BOOST also accelerates. Enable optional tilt in Settings. Auto acceleration is in Settings.</p><p>Boost spends stored energy. Release to recharge. Amber pads grant free overdrive. Green restores shields and boost. Dodge red gates. Tap ◉ to change camera.</p>'+back())
}
function records(){
 actions=[];screen='records'
 draw('<h2>Records</h2>'+select('Circuit',tracks,track,i=>{track=i;records()})+'<p>Local personal bests</p>'+Object.entries(db).filter(([k])=>k.startsWith(track+'|')).map(([k,v])=>'<section>'+esc(k.split('|').slice(1).join(' · '))+' laps <b>'+fmt(v.total)+' / '+fmt(v.best)+'</b></section>').join('')+'<hr><section>'+btn('Global wins',()=>board(-1))+btn('Track times',()=>board(track))+'</section><p id=leaders>Verified online records require a connection.</p>'+back())
 board(track)
}
function pausePanel(){actions=[];
 if(platform?.wormhole){
  draw('<h2>Wormhole paused</h2><p>Finish the lap to advance the wave. Leaving early returns you to the same fight.</p><section>'+btn('Resume',pause,'main')+btn('Return to flight',()=>platform.wormhole.exit())+'</section>')
  return
 }
 draw('<h2>'+(online?'Live race continues':'Paused')+'</h2><section>'+btn('Resume',pause,'main')+btn('Settings',settings)+(!online?btn('Restart',start):'')+btn('Exit race',home)+'</section>')}
function pause(){if(!game||game.finished)return;if(paused){paused=false;menu.hidden=true}else{paused=true;pausePanel()}}
const key=()=>[track,mode,laps].join('|')
function start(){
 sound();screen='race';me=watch=0;paused=false;count=3;online=false;roster=names;playback=mode==='Time Trial'?read('ghost'+key(),null):null;record=[]
 game=race(track,laps,mode,difficulty,[selected]);launch()
}
function launch(){
 if(document.body)document.body.className=cfg.calm?"calm":"";score([0,1,2,0,1,2,1,2][track]);menu.hidden=true;hud.hidden=false;cam=0;camLabel();accum=0;notice=''
 // The game's race, behind the flight's tunnel: the track is assembled and warmed a few
 // milliseconds at a time (art.js, raise) and the frame loop reports ready when that is done.
 // A track that cannot be built sends the pilot back to the flight, as a failed start always did.
 if(arming&&platform?.wormhole&&platform.slices&&platform.lens?.prepare){
  resize()
  raise(game).then(built=>{if(built){last=performance.now();tone(230,.22)}},error=>{console.error(error);platform.wormhole.exit()})
  return
 }
 circuit(game);resize();instruments();camera.fov=62;render(performance.now()*.001);last=performance.now();tone(230,.22)
}
function results(){
 let p=game.cars[me],list=order(game),rank=list.indexOf(p)+1,win=rank===1&&!p.out
 if(platform?.wormhole){
  game.finished=true
  // The race HUD leaves before the host's card arrives; the ship flies on toward the exit.
  hud.hidden=true;game.after=p.done?1:0
  // The host calls the finish: place, time, and the gap to the ship ahead or behind.
  let ahead=list[rank-2],next=list[rank]
  platform.wormhole.finish(rank,{time:p.done||game.t,behind:ahead?.done&&p.done?p.done-ahead.done:null,lead:rank===1&&next&&!next.done&&!next.out?max(0,game.laps*game.c.length-next.s):null})
  return
 }
 game.finished=true;screen='results';hud.hidden=true;actions=[];let pb=false
 if(!online&&p.done){
  let a=db[key()]||{}
  pb=!a.total||p.done<a.total
  if(pb&&mode==='Time Trial')save('ghost'+key(),record)
  db[key()]={total:min(a.total||Infinity,p.done),best:min(a.best||Infinity,p.best)};save('records',db)
 }
 if(cup)list.forEach((a,i)=>cup.scores[a.i]+=[10,7,5,3,2,1][i])
 ;(win?[440,554,659,880]:[330,262,220]).forEach((f,i)=>setTimeout(()=>tone(f,.45),i*145))
 draw('<small class=tag>Race report　/　'+mode+'</small><h2>'+(p.out?'Eliminated':win?'Victory':'Position 0'+rank)+'</h2><small class=tag>'+tracks[track]+' · '+(pb?'Personal best · ':'')+'Best lap '+fmt(p.best)+'</small><p>'+list.slice(0,3).map((a,i)=>['🥇','🥈','🥉'][i]+esc(roster[a.i])).join('　')+'</p>'+
 list.map((a,i)=>'<section><span>0'+(i+1)+'　'+esc(roster[a.i])+'</span><b>'+(a.out?'OUT':a.done?fmt(a.done):'Racing')+'</b></section>').join('')+
 (cup?'<hr><b>Grand Prix · '+cup.round+'/4</b><p>'+[0,1,2,3,4,5].sort((a,b)=>cup.scores[b]-cup.scores[a]).map(i=>names[i]+' '+cup.scores[i]).join(' · ')+'</p>':'')+
 '<small>'+(online?'<span id=receipt>'+receiptText()+'</span>':'Local race · 0 XP · 0 SP')+'</small><section>'+btn('Hangar',home)+(online?btn('Online race',()=>{home();setup(modes[1])}):cup&&cup.round<4?btn('Next round',()=>{cup.round++;track=(track+1)%8;start()},'main'):btn('Race again',()=>{if(cup){track=(track+5)%8;cup.round=1;cup.scores.fill(0)}start()},'main'))+(!online&&!cup?btn('Next track',()=>{track=(track+1)%8;start()})+btn('Online race',()=>{home();setup(modes[1])}):'')+exit+'</section>')
}
