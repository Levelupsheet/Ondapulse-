const $=s=>document.getElementById(s),read=(k,d)=>{try{return JSON.parse(localStorage.getItem('qs1'+k))??d}catch{return d}},save=(k,v)=>{try{localStorage.setItem('qs1'+k,JSON.stringify(v))}catch{}}
let cfg={volume:.48,music:.24,fx:.6,auto:false,calm:false,perf:false,dead:.14,quality:matchMedia('(pointer:coarse)').matches?1:2,...read('options',{})}
let quality=cfg.quality,selected=read('ship',[1,'blue']),track=0,laps=3,difficulty=1,mode='Quick Race',game,me=0,watch=0,cam=0,count=3,paused=false,playback,record=[],cup=null,account=null,online=false,roster=[],db=read('records',{}),lastInput=[],time=0,screen='home'
const modes=['Quick Race','Online Race','Grand Prix','Time Trial','Survival','Practice'],levels=['Rookie','Pilot','Elite','Quantum','Ascendant'],names=['You','Kestrel','Sora','Vanta','Flux','Nyx'],rating=['Beginner','Intermediate','Advanced','Intermediate','Advanced','Intermediate','Expert','Legendary']
const fmt=t=>t?floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0'):'—',esc=s=>String(s).replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';')
let audio,master,engine,thrust,beat=0
function tone(f,d=.13,type='sine',vol=.15,to=f,music=false){
 if(!audio)return
 let o=audio.createOscillator(),a=audio.createGain(),t=audio.currentTime
 o.type=type;o.frequency.value=f;o.frequency.exponentialRampToValueAtTime(to,t+d);a.gain.value=vol*(music?cfg.music:cfg.fx);a.gain.exponentialRampToValueAtTime(.0001,t+d)
 o.connect(a).connect(master);o.start();o.stop(t+d+.01)
}
function sound(){
 if(!window.AudioContext)return
 if(audio){if(audio.state==='suspended')audio.resume();return}
 audio=new AudioContext();master=audio.createGain();master.connect(audio.destination);master.gain.value=cfg.volume
 engine=audio.createOscillator();engine.type='triangle';thrust=audio.createGain();thrust.gain.value=0;engine.connect(thrust).connect(master);engine.start()
 setInterval(()=>{
  if(document.hidden||paused)return
  let i=beat++%32,f=[55,65.406,49,41.203][i>>3]
  if(i%4===0)tone(129,.21,'sine',.65,34,true)
  if(i%2)tone(f,.17,'triangle',.6,f,true)
  if(i%3!==0)tone(f*[4,6,8,12,8,9,6,8][i%8],.29,'sine',.19,undefined,true)
  if(game&&i%4===2)tone(4700,.04,'triangle',.08,1100,true)
 },119)
}
window.addEventListener('pointerdown',sound)
