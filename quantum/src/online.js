const api='https://onda.sheethole.net/quantum-api/',queue=$('queue')
const connected=location.origin==='https://www.sheethole.net'
async function request(path){
 if(!connected)throw Error()
 const res=await fetch(api+path,{credentials:'include',signal:AbortSignal.timeout(5000)})
 if(!res.ok)throw Error()
 return res.json()
}
// Keep the portal identity distinct from room eligibility and service availability.
let portalIdentity=null
async function refresh(){
 if(location.origin!=='https://www.sheethole.net')return
 try{
  account=await request('me')
  portalIdentity=null
 }catch{
  account=null
  try{
   const r=await fetch('https://onda.sheethole.net/api/auth/sheet/status',{credentials:'include',cache:'no-store',signal:AbortSignal.timeout(5000)})
   const id=r.ok?await r.json():null
   portalIdentity=id?.signedIn?id:null
  }catch{portalIdentity=null}
 }
 if($('id'))$('id').innerHTML=profile()
 if(screen==='setup'&&mode===modes[1])setup(mode)
}
function identityLabel(){
 return account?.name||(portalIdentity?(portalIdentity.displayName||'Pilot')+' · Online unavailable':null)
}
for(const type of ['dblclick','contextmenu','selectstart'])window.addEventListener(type,e=>{
 if(!e.target.closest?.('input,textarea,[contenteditable]'))e.preventDefault()
},{capture:true})
async function board(id){
 let el=$('leaders')
 try{let rows=await request('board?track='+id);el.innerHTML=id===-1?'Season · Wins / XP<br>'+rows.map((r,i)=>(i+1)+' '+esc(r.name)+'　'+r.wins+' / '+r.xp).join('<br>'):'Online · Total / Lap<br>'+rows.map((r,i)=>(i+1)+' '+esc(r.name)+'　'+fmt(r.total)+' / '+fmt(r.lap)).join('<br>')}catch{}
}
let socket,snap,match,seq=0,retries=0,activeTicket,networkTimer,receipt
function banner(s){queue.hidden=false;queue.textContent=s}
function leave(){
 clearInterval(networkTimer);activeTicket=null;match=null;online=false;queue.hidden=true;queue.className=''
 if(socket){socket.onclose=null;if(socket.readyState===1)socket.send('{"leave":true}');socket.close();socket=null}
}
queue.onclick=()=>{if(!online)leave()}
function join(){
 if(!connected||!account?.ships.length){$('status').textContent=connected?'Sign in and claim a ship in Abyss first.':'Online racing requires the hosted game and an active SheeTy ID.';return}
 leave();activeTicket={join:track,ship:owned(selected)?selected:account.ships[0]};retries=0;home();connect()
}
function connect(){
 if(!activeTicket)return
 let ws=socket=new WebSocket(api.replace('https','wss')+'live')
 banner('Connecting…')
 ws.onopen=()=>{if(!online)ws.send(JSON.stringify(activeTicket))}
 ws.onmessage=e=>{
  if(ws!==socket)return
  let a=JSON.parse(e.data)
  if(a.queued)banner('Finding racers · Cancel ×')
  if(a.start){
   match=a.id;online=true;mode=modes[1];track=a.track;laps=3;cup=null;me=watch=a.me;roster=a.names;playback=null;receipt=null;snap=null;paused=false;count=5;screen='race'
   game=race(track,3,mode,1,a.ships);launch()
   banner('Grid ready · '+roster.map((n,i)=>n+(a.levels[i]?' Lv '+a.levels[i]:'')).join(' / '));queue.className='found';tone(390,.56,'triangle',.55,1140)
   setTimeout(()=>{if(socket===ws)queue.hidden=true},2800)
   clearInterval(networkTimer)
   networkTimer=setInterval(()=>{if(ws.readyState===1&&ws.bufferedAmount<1024&&game&&!game.finished)ws.send(JSON.stringify({input:lastInput.length?lastInput:[0,0,0,0,0,0],stamp:performance.now(),seq:++seq}))},40)
  }
  if(a.cars&&online&&!game.finished){
   snap=a;count=a.delay;ping=a.stamp?Math.round(performance.now()-a.stamp):0;retries=0
   if(a.final){networkFrame(0,true);results();refresh();activeTicket=null;clearInterval(networkTimer)}
   else if(a.cars[me][12]||a.cars[me][13]){watch=max(0,a.cars.findIndex(x=>!x[12]&&!x[13]));say('Spectating · '+roster[watch],.25)}
  }
  if(a.receipt){receipt=a.receipt;if($('receipt'))$('receipt').textContent=receiptText()}
 }
 ws.onclose=()=>{
  if(ws!==socket||!activeTicket)return
  clearInterval(networkTimer)
  if(online&&++retries<5){banner('Reconnecting…');setTimeout(()=>{if(socket===ws&&activeTicket)connect()},1400)}
  else{let playing=online;leave();if(playing)home();banner('Connection closed · Dismiss')}
 }
}
function receiptText(){return receipt?'+'+receipt.xp+' racing XP · +'+receipt.ship_xp+' ship XP · 0 SP':'No verified credit confirmed'}
function networkFrame(dt,force=false){
 if(!snap)return
 game.t=snap.t
 snap.cars.forEach((v,i)=>{
  let p=game.cars[i],blend=force||abs(p.s-v[0])>80?1:1-Math.exp(-dt*23)
  let look=force||v[12]||v[13]?0:min(.1,ping*.0005)
  p.s+=(v[0]+v[2]*look-p.s)*blend;p.x+=(v[1]+v[3]*look-p.x)*blend
  ;[p.v,p.dx,p.h,p.e,p.lap,p.start,p.best,p.zone,p.hits,p.fire,p.done,p.out,p.immune,p.turbo,p.jump]=v.slice(2)
 })
}
