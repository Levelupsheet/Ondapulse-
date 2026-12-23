// Space encounters under normal flight rules with a pilot that reads warnings and bullets.
// On-curve ship: red hull, level = recommended power of the stage, no gear.
// usage: node space-audit.mjs [stages=1..16] [seeds=3] [--log kind]
const S=await import('../../server/abyss-simulation.js')
const W=720,PW=84,PH=84
const arg=process.argv.slice(2).filter(a=>!a.startsWith('--')),stages=(arg[0]||'1-16').split('-').map(Number),seeds=Number(arg[1])||3
const hitBox=(px,py,b,k,pad=10)=>{const bx=b.x+b.vx*k,by=b.y+b.vy*k;return bx<px+PW+pad&&bx+b.width>px-pad&&by<py+PH+pad&&by+b.height>py-pad}
function choose(s){
 const p=s.player,b=s.boss,core=S.gravityCore(s),cands=[]
 const bx=b?b.x+b.width/2:(s.enemies.find(e=>e.y<990)?.x??300)+40
 let cornered=true,best=null,bestScore=Infinity
 for(const ty of [1090,960,820])for(let tx=42;tx<=678;tx+=36){
  let x=p.x,y=p.y,danger=0
  for(let k=1;k<=26;k++){
   x+=Math.max(-10,Math.min(10,tx-PW/2-x));y+=Math.max(-10,Math.min(10,ty-PH/2-y))
   for(const q of s.enemyBullets)if(hitBox(x,y,q,k)){danger+=k<8?4:1;break}
   if(k%4===0)for(const e of s.enemies)if(hitBox(x,y,{...e,vx:e.vx||0,vy:e.vy||0},k,4)){danger+=2;break}
  }
  const cx=x+PW/2,cy=y+PH/2
  if(b?.warning){const left=b.warning.at-s.tick;for(const lane of b.warning.lanes)if(Math.abs(cx-lane)<45+PW/2+14)danger+=left<26?5:1}
  if(b?.pulse&&s.tick-b.pulse.at<50)for(const lane of b.pulse.lanes||[])if(Math.abs(cx-lane)<45+PW/2+14)danger+=5
  if(b?.kind==='graviton'){const d=Math.hypot(b.x+b.width/2-cx,b.y+b.height/2-cy);if(d<330)danger+=d<220?40:6}
  if(core){const d=Math.hypot(core.x-cx,core.y-cy);if(d<core.radius+230)danger+=core.warning?3:d<core.radius+120?60:12}
  if(!danger)cornered=false
  const score=danger*1000+Math.abs(cx-bx)+(1090-ty)*.3
  if(score<bestScore){bestScore=score;best={x:tx,y:ty}}
 }
 best.x=Math.max(0,Math.min(720,best.x+(s.tick%2?4:-4)));return {target:best,cornered}
}
function run(stage,seed){
 const level=Math.max(1,S.recommendedPower(stage))
 const s=S.enableEncounters(S.createSimulation(seed,'red',stage,level,0)),fights=[]
 let f=null
 while(s.status==='active'&&s.encounter.phase!=='choice'&&s.tick<60*60*6){
  const b=s.boss
  if(b&&(!f||f.kind!==b.kind||f.done)){f={kind:b.kind,major:!!b.major,hp:b.maxHP,start:s.tick,hits:0,cornered:0,open:0,ticks:0,attacks:0,entry:s.player.hp,maxHP:s.player.maxHP,modes:new Set()};fights.push(f)}
  const {target,cornered}=choose(s),hp=s.player.hp,idx=b?.attackIndex
  const near=s.enemyBullets.filter(q=>hitBox(s.player.x,s.player.y,q,1,18)).map(q=>{const v=Math.hypot(q.vx,q.vy);return q.vx===0&&v>8?'lane':v<3.6?'echo':v<5.4?'ring':'fan'}),touch=s.enemies.some(e=>hitBox(s.player.x,s.player.y,{...e,vx:0,vy:0},0,14)),ph=b?Math.ceil(3-3*b.hp/b.maxHP+1e-9)||1:0
  S.stepSimulation(s,{dx:0,dy:0,fire:true,target})
  if(f&&!f.done){
   if(b?.entered){f.ticks++;if(cornered)f.cornered++;if(s.tick<b.openUntil)f.open++;if(b.warning)f.modes.add(b.warning.mode)}
   if(s.player.hp<hp){f.hits++;const src=near[0]||(touch?'drone':'other');(f.src??={})[src+'@p'+Math.min(3,ph)]=((f.src||{})[src+'@p'+Math.min(3,ph)]||0)+1;f.lost=(f.lost||0)+hp-s.player.hp}
   if(s.boss?.attackIndex>idx)f.attacks++
   if(!s.boss||s.boss.hp<=0||s.boss!==b&&b){f.done=true;f.killed=!!b&&(!s.boss||s.boss.hp<=0)&&s.status==='active';f.sec=+((s.tick-f.start)/60).toFixed(1);f.exit=s.player.hp}
  }
 }
 if(f&&!f.done){f.done=true;f.killed=false;f.sec=+((s.tick-f.start)/60).toFixed(1);f.exit=s.player.hp}
 return {stage,seed,level,status:s.status,collapse:!!s.collapse,end:s.encounter.phase,tick:s.tick,fights:fights.map(x=>({...x,modes:[...x.modes]}))}
}
const rows=[]
for(let st=stages[0];st<=(stages[1]||stages[0]);st++)for(let i=0;i<seeds;i++)rows.push(run(st,101+i*17))
const by={}
for(const r of rows)for(const f of r.fights){const k=f.kind;(by[k]??=[]).push({...f,stage:r.stage,status:r.status,collapse:r.collapse})}
const avg=(v,g)=>(v.reduce((a,x)=>a+g(x),0)/v.length)
console.log('waves',rows.length,'died before any boss',rows.filter(r=>!r.fights.length).map(r=>r.stage+(r.collapse?'c':'')).join(',')||'none','singularity losses',rows.filter(r=>r.collapse).length)
for(const [k,v] of Object.entries(by))console.log(k.padEnd(9),(v[0].major?'MAJOR':'mini ').padEnd(5),'n',String(v.length).padStart(2),'stages',[...new Set(v.map(x=>x.stage))].join(','),'| hp',v[0].hp,'| sec',avg(v,x=>x.sec).toFixed(1),'| kills',v.filter(x=>x.killed).length+'/'+v.length,'| hits',avg(v,x=>x.hits).toFixed(1),'of',v[0].maxHP,'hp | attacks',avg(v,x=>x.attacks).toFixed(1),'| open %',(100*avg(v,x=>x.open/Math.max(1,x.ticks))).toFixed(0),'| cornered %',(100*avg(v,x=>x.cornered/Math.max(1,x.ticks))).toFixed(1),'| modes',[...new Set(v.flatMap(x=>x.modes))].join('/'))
if(process.argv.includes('--json'))console.log(JSON.stringify(rows))
