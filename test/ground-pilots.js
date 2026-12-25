// Scripted ground pilots for the boss balance runs and tests (test/ground-balance.mjs,
// test/ground-bosses.test.js). Three levels of play, each seeded so that twenty runs differ:
//  0 careless   notices a warning late and sometimes not at all, never dodges, does not know the rings
//  1 competent  steps out of what is marked, dodges when it cannot walk out, usually dodges a ring,
//               walks to the clear circle in a flood, uses the whole kit
//  2 expert     reacts at once, never misses a ring, keeps its ultimate for an open boss
// They read only what a player can see: the state's warnings, zones, pools, rings, embers and storm.
import {KITS,HZ,ULT,expedition,stepExpedition,walkingRoute,wavesFor,worldFor,threatened,stormRadius,MARSHAL,MATRIARCH} from '../server/expedition-sim.js'

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function random(seed){
 let a=seed>>>0||1
 return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}
}
const RADIUS={1:MARSHAL.radius,2:MATRIARCH.radius}
// How far from the boss's centre each kit likes to stand: inside the carbine's and the bolt's
// 9 m auto-aim, inside the flame cone, at blade and bash reach.
const gapFor=(kit,boss)=>{const r=boss.type==='keeper'?RADIUS[boss.variant]??3.47:1.1;return kit==='vanguard'?Math.min(8.4,r+5.4):kit==='ember'?r+3.4:kit==='bulwark'?r+1.2:r+1.3}
const DIRS=[[0,0],...Array.from({length:16},(_,i)=>[Math.sin(i*Math.PI/8),Math.cos(i*Math.PI/8)])]

/** A pilot's hands. `level` 0, 1 or 2. Returns `(state, pilot) => input`. */
export function script(level,seed){
 const rnd=random(seed),seen=new Map()
 // Ticks before a new warning is noticed, and whether it is noticed at all.
 const notice=()=>level===2?1:level===1?4+Math.floor(rnd()*6):12+Math.floor(rnd()*12)
 let ultHeld=0
 return function(s,q){
  const t=s.tick,K=KITS[q.kit]
  if(s.phase==='return'){
   const goal=s.shard||s.pad||worldFor(s.stage).extraction,next=walkingRoute(q,goal).next,d=dist(q,next)||1
   const on=next===goal?.6:.05
   return {x:d>on?(next.x-q.x)/d:0,z:d>on?(next.z-q.z)/d:0,buttons:0}
  }
  const boss=s.enemies.find(e=>e.type==='keeper')
  let foe=boss,near=Infinity
  if(!foe||s.enemies.length>1&&level>0)for(const e of s.enemies){const d=dist(q,e)-(e.type==='keeper'?3:0);if(e.hp>0&&d<near){near=d;foe=e}}
  if(!foe)return {x:0,z:0,buttons:0}
  // What this pilot has noticed.
  const aware=[]
  for(const e of s.enemies){
   const w=e.warn
   if(!w)continue
   const key=e.id+':'+w.at+':'+(w.kind||'')
   let m=seen.get(key)
   if(!m){m={at:t+notice(),skip:level===0&&rnd()<.3};seen.set(key,m);if(seen.size>200)seen.delete(seen.keys().next().value)}
   if(t>=m.at&&!m.skip)aware.push(e)
  }
  const view={tick:t,enemies:aware}
  const speed=K.speed*(q.siege>t?KITS.bulwark.siege.speed:1)/HZ,soon=threatened(view,q)
  const want=gapFor(q.kit,foe),flood=aware.find(e=>e.warn.safe)
  const notches=[]
  for(const e of aware)if(e.warn.kind==='ring'&&e.warn.gap&&e.warn.count===1)notches.push({x:e.warn.from.x,z:e.warn.from.z,...e.warn.gap})
  for(const w of s.waves||[])if(w.gap&&w.speed*(t-w.from)<dist(q,w)+1)notches.push({x:w.x,z:w.z,...w.gap})
  const inNotch=w=>w.gap&&Math.abs(Math.atan2(Math.sin(Math.atan2(q.x-w.x,q.z-w.z)-w.gap.yaw),Math.cos(Math.atan2(q.x-w.x,q.z-w.z)-w.gap.yaw)))<=w.gap.half
  let best=DIRS[0],bestScore=-Infinity
  for(const [dx,dz] of DIRS){
   const h=soon?Math.max(1,soon-t):10
   const pos={stage:q.stage,x:clamp(q.x+dx*speed*h,-17.5,17.5),z:clamp(q.z+dz*speed*h,-19.5,19.5)}
   let score=dx||dz?-.05:0
   if((dx||dz)&&walkingRoute(q,pos).next!==pos)score-=60
   if(threatened(view,pos))score-=100
   // Head for the clear circle even when it cannot be reached in one stride.
   if(flood)score-=3*Math.min(...flood.warn.safe.map(a=>Math.max(0,dist(a,pos)-a.r+.8)))
   if(level>0){
    for(const o of s.pools||[])if(dist(o,pos)<=o.r+.2)score-=10
    for(const c of s.chasers||[]){const d=dist(c,pos);if(d<3.6)score-=(3.6-d)*14}
    // A ring with a notch: be in the notch when it passes.
    for(const g of notches){const off=Math.abs(Math.atan2(Math.sin(Math.atan2(pos.x-g.x,pos.z-g.z)-g.yaw),Math.cos(Math.atan2(pos.x-g.x,pos.z-g.z)-g.yaw)));if(off>g.half-.12)score-=8+6*(off-g.half)*dist(pos,g)}
    if(s.storm&&dist(pos,s.storm)>stormRadius(s.storm,t+h)-1.2)score-=30+2*dist(pos,s.storm)
    for(const [x,z] of worldFor(s.stage).hazards)if(Math.hypot(x-pos.x,z-pos.z)<2)score-=6
    // A boss already running: keep out of the lane ahead of it.
    for(const e of s.enemies)if(e.dash&&e.type==='keeper'){
     const k=clamp((pos.x-e.x)*e.dash.ux+(pos.z-e.z)*e.dash.uz,0,e.dash.left)
     if(Math.hypot(e.x+e.dash.ux*k-pos.x,e.z+e.dash.uz*k-pos.z)<2.1)score-=80
    }
    // Bolts in the air: an expert steps off their line.
    if(level===2)for(const b of s.shots||[]){
     const v=Math.hypot(b.vx,b.vz)||1,k=clamp(((pos.x-b.x)*b.vx+(pos.z-b.z)*b.vz)/v,0,v*14)
     if(Math.hypot(b.x+b.vx/v*k-pos.x,b.z+b.vz/v*k-pos.z)<1.3)score-=25
    }
   }
   score-=1.2*Math.abs(dist(pos,foe)-want)
   if(score>bestScore){bestScore=score;best=[dx,dz]}
  }
  let [x,z]=best,buttons=1
  const can=t>=q.ready[1]&&!(q.root>t)&&!q.wind&&!q.flurry
  // Cannot walk out in time: dodge to where it is clear.
  if(level>0&&can&&soon&&soon-t<=(level===2?5:7)&&threatened(view,{x:q.x+x*speed*(soon-t),z:q.z+z*speed*(soon-t)})){
   let clear=null,far=-Infinity
   for(const [dx,dz] of DIRS.slice(1)){
    const end={stage:q.stage,x:clamp(q.x+dx*K.dodge.reach,-17.5,17.5),z:clamp(q.z+dz*K.dodge.reach,-19.5,19.5)}
    if(threatened(view,end)||walkingRoute(q,end).next!==end)continue
    const v=-Math.abs(dist(end,foe)-want)
    if(v>far){far=v;clear=[dx,dz]}
   }
   if(clear){[x,z]=clear;buttons|=2}
   else if(soon-t<=(K.dodge.inv||K.dodge.guard)-1)buttons|=2
  }
  // A ring is about to pass: through it, toward where it came from.
  if(level>0&&can)for(const w of s.waves||[]){
   const r=w.speed*(t-w.from),gap=dist(q,w)-r
   if(r>0&&gap>0&&!inNotch(w)&&gap<=w.speed*2+w.width/2+.2&&(level===2||rnd()<.8)){const d=dist(q,w)||1;x=(w.x-q.x)/d;z=(w.z-q.z)/d;buttons|=2;break}
  }
  // An ember on top of the pilot: through it, if the dodge makes the pilot untouchable.
  if(level===2&&can&&K.dodge.inv&&!(buttons&2))for(const c of s.chasers||[])if(dist(c,q)<1.7){const d=dist(c,q)||1;x=(c.x-q.x)/d;z=(c.z-q.z)/d;buttons|=2;break}
  const calm=!soon||soon-t>30
  if(level===0){if(rnd()<.5)buttons|=4;if(rnd()<.3)buttons|=8;if((q.ult||0)>=ULT)buttons|=16}
  else{
   // The Bastion is kept for what it stops: a rail, shells, a rush, embers.
   const wall=q.kit==='bulwark'&&boss&&boss.variant?aware.some(e=>['rail','fan','barrage','rush','brood'].includes(e.warn.kind)&&e.warn.at-t<=16)||(s.chasers||[]).some(c=>dist(c,q)<5)||(s.waves||[]).some(w=>{const g=dist(q,w)-w.speed*(t-w.from);return g>0&&g<3}):true
   if(wall)buttons|=4
   // The slam and the long skills are for a quiet moment.
   if(calm||q.kit!=='bulwark')buttons|=8
   if((q.ult||0)>=ULT){
    ultHeld++
    const open=boss&&(boss.open>t||boss.stun>t)
    if(level===1||open||ultHeld>300||!boss){buttons|=16;ultHeld=0}
   }
  }
  return {x,z,buttons}
 }
}
/** One fight against a stage's boss alone (its wave only). `opts.pair` is a second pilot's kit.
 *  Returns what happened: won, ticks, damage taken, and the same per phase. */
export function bossFight(kit,stage,level,seed,opts={}){
 const rnd=random(seed*7919+stage*31+level),s=expedition(kit,stage,opts.upgrades||{})
 s.phase='active';s.wave=wavesFor(stage).length-1;s.spawnAt=1
 s.player.x=(rnd()-.5)*8;s.player.z=11+rnd()*3
 if(opts.pair){s.ally={...expedition(opts.pair,stage).player,x:s.player.x+2.5,z:s.player.z+(rnd()-.5)*2};s.allyUpgrades={}}
 const hands=script(level,seed),mate=opts.pair?script(opts.mateLevel??level,seed+1000):null
 const phases=[{ticks:0,taken:0},{ticks:0,taken:0},{ticks:0,taken:0}]
 let taken=0,sources={},least=1
 const limit=(opts.seconds||240)*HZ
 while(s.phase==='active'&&s.tick<limit){
  const boss=s.enemies.find(e=>e.type==='keeper'),ph=boss?Math.min(3,boss.phase)-1:0
  const before=s.player.hp+(s.ally?.hp||0)
  stepExpedition(s,hands(s,s.player),mate?mate(s,s.ally):undefined)
  const lost=before-(s.player.hp+(s.ally?.hp||0))
  if(lost>0){taken+=lost;phases[ph].taken+=lost;for(const o of [s.player,s.ally])if(o&&o.hurt===s.tick+8)sources[o.hitBy]=(sources[o.hitBy]||0)+lost}
  phases[ph].ticks++
  least=Math.min(least,s.player.hp/s.player.max)
  if(opts.each)opts.each(s)
 }
 return {won:s.phase==='return',failed:s.phase==='failed',ticks:s.tick,taken,phases,cause:s.fatalHit?.source||'',sources,hp:s.player.hp,state:s,least}
}
/** A whole visit, landing to boarding, in the script's hands. */
export function visit(kit,stage,level=1,seed=1,upgrades={},seconds=300){
 const s=expedition(kit,stage,upgrades);s.phase='active'
 const hands=script(level,seed),phases=new Set()
 while((s.phase==='active'||s.phase==='return')&&s.tick<seconds*HZ){
  const boss=s.enemies.find(e=>e.type==='keeper');if(boss)phases.add(boss.phase)
  stepExpedition(s,hands(s,s.player))
 }
 s.seen=[...phases]
 return s
}
