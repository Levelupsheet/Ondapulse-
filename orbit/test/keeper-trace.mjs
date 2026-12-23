// Authoritative Relay Keeper timeline from the real ground rules (no browser).
// usage: node keeper-trace.mjs [stage] [policy] [--ally]   policies: stand, walk, sidestep, dodge
import {expedition,stepExpedition,HZ,worldFor} from '../../server/expedition-sim.js'
const stage=Number(process.argv[2])||1,policy=process.argv[3]||'sidestep',duo=process.argv.includes('--ally')
const s=expedition('scout',stage);s.phase='active'
if(duo){s.ally={...s.player,x:2,ready:[0,0,0,0]};s.allyUpgrades={}}
const log=[],sec=t=>(t/HZ).toFixed(2)
const note=(t,what,data={})=>log.push({tick:t,s:+sec(t),what,...data})
let lastWarn=null,lastPhase=1,lastHp=s.player.hp,stats={warnings:0,hits:0,misses:0,minMargin:Infinity},bossSeen=false
const inside=(w,p)=>Math.min(...w.areas.map(a=>Math.hypot(a.x-p.x,a.z-p.z)-a.r))
function drive(p,me){
 if(s.phase==='return'){const tg=s.shard||s.pad||worldFor(stage).extraction,x=tg.x-p.x,z=tg.z-p.z,d=Math.hypot(x,z),m=d>1?1/d:0;return {x:x*m,z:z*m,buttons:0}}
 const tg=s.enemies.find(e=>e.type==='keeper')||s.enemies[0]
 if(!tg)return {x:0,z:0,buttons:0}
 const x=tg.x-p.x,z=tg.z-p.z,d=Math.hypot(x,z)||1,warn=s.enemies.map(e=>e.warn).filter(Boolean)
 const danger=warn.some(w=>inside(w,p)<.6)
 let mx=0,mz=0,b=1|4
 const want=tg.type==='keeper'?6:4
 if(d>want+1){mx=x/d;mz=z/d}else if(d<want-1){mx=-x/d;mz=-z/d}
 if(policy==='stand'){ }
 else if(policy==='walk'){ if(danger){mx=-x/d;mz=-z/d} }
 else if(policy==='run'){ mx=-x/d;mz=-z/d }
 else if(policy==='sidestep'){ if(danger){mx=-z/d*me;mz=x/d*me} }
 else if(policy==='dodge'){ if(danger){mx=-z/d*me;mz=x/d*me;const soon=warn.some(w=>w.at-s.tick<=6);if(soon)b|=2} }
 if(p.hp<p.max*.5)b|=8
 return {x:mx,z:mz,buttons:b}
}
while((s.phase==='active'||s.phase==='return')&&s.tick<HZ*400){
 const k=s.enemies.find(e=>e.type==='keeper'),warnBefore=k?.warn,pBefore={x:s.player.x,z:s.player.z},hpBefore=s.player.hp,phaseBefore=s.phase
 if(k&&!bossSeen){bossSeen=true;note(s.tick,'keeper spawned',{hp:k.hp,x:k.x,z:k.z})}
 stepExpedition(s,drive(s.player,1),duo?drive(s.ally,-1):undefined)
 const k2=s.enemies.find(e=>e.type==='keeper')
 if(k2?.warn&&k2.warn!==warnBefore&&(!warnBefore||k2.warn.at!==warnBefore.at)){stats.warnings++;note(s.tick,'warning',{release:k2.warn.at,lead:k2.warn.at-s.tick,phase:k2.phase,areas:k2.warn.areas.map(a=>[+a.x.toFixed(2),+a.z.toFixed(2),a.r]),boss:[+k2.x.toFixed(2),+k2.z.toFixed(2)]})}
 if(warnBefore&&k&&s.tick>=warnBefore.at&&(!k2||k2.warn!==warnBefore)){
  const margin=inside(warnBefore,pBefore),hit=s.player.hp<hpBefore
  stats.minMargin=Math.min(stats.minMargin,Math.abs(margin));hit?stats.hits++:stats.misses++
  note(s.tick,hit?'release HIT':'release miss',{margin:+margin.toFixed(2),hp:s.player.hp,next:k2?k2.next-s.tick:null})
 }
 if(k2&&k2.phase!==lastPhase){lastPhase=k2.phase;note(s.tick,'phase 2',{hp:k2.hp,adds:s.enemies.length-1})}
 if(phaseBefore==='active'&&s.phase==='return')note(s.tick,'keeper down',{shard:s.shard&&[+s.shard.x.toFixed(1),+s.shard.z.toFixed(1)],pad:s.pad&&[+s.pad.x.toFixed(1),+s.pad.z.toFixed(1)]})
 if(s.shardTaken&&!stats.shard){stats.shard=s.tick;note(s.tick,'shard taken')}
}
note(s.tick,'end '+s.phase,{hp:s.player.hp,loot:s.loot})
const fight=log.filter(l=>l.what==='keeper spawned')[0],down=log.find(l=>l.what==='keeper down')
console.log(JSON.stringify({stage,policy,duo,planet:s.planet,result:s.phase,fightSeconds:down&&fight?+(down.s-fight.s).toFixed(1):null,...stats,minMargin:+stats.minMargin.toFixed(2),endHp:s.player.hp,maxHp:s.player.max}))
if(process.argv.includes('--log'))for(const l of log)console.log(JSON.stringify(l))
