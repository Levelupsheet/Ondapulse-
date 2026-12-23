import {openTour} from './wing-tour.js';
import {loadWarps} from './abyss-progress.js';
import {startAuthority,inspectAuthority,MAX_INPUT_GAP_MS} from './abyss-authority.js';
import {NEUTRAL_INPUT,stepWing,continueAlone,stepSimulation,TICK_HZ} from './abyss-simulation.js';

export function startWing(now,flights){
 const stage=Math.min(...flights.map(f=>f.stage));
 const runs=flights.map((f,i)=>{
  const r=startAuthority(now,undefined,f.ship.color,stage,f.level,f.gear);
  if(process.env.ABYSS_PLANET_V1==='1'&&r.simulation.encounter&&flights.every(x=>!x.loaner))r.simulation.touring=true;
  r.ship=f.ship;r.loaner=f.loaner;r.simulation.player.x+=i?110:-110;
  loadWarps(r,f);
  return r;
 });
 for(const [i,r] of runs.entries())r.partner=runs[1-i].runId;
 return runs;
}
export function wingView(run,peer){
 const state=inspectAuthority(run);
 if(run.visit?.duo)state.trip=run.visit.kind;
 state.touring=!!run.simulation.touring
 state.ship=run.ship;state.loaner=run.loaner;state.coop=true;
 if(peer?.simulation.status==='active'){
  const p=inspectAuthority(peer);
  state.wing={ship:peer.ship,player:p.player,bullets:p.bullets,missiles:p.missiles,beam:p.beam,extract:p.extract,
   buffs:p.buffs,shieldHits:p.shieldHits,immuneSeconds:p.immuneSeconds,weapon:p.weapon};
 }
 return state;
}
// A brief transport gap never pauses the world or repeats held fire indefinitely.
// Keep existing live runs on their original clock contract.
const lease=s=>s.encounter?.repairable?5000:MAX_INPUT_GAP_MS;
const fresh=(r,tick)=>r.startedAt+tick*1000/TICK_HZ-r.lastAt<=250?r.input:NEUTRAL_INPUT;
export function advanceWing(run,peer,action,now){
 const s=run.simulation;
 if(s.status!=='active'||action.sequence===run.sequence)return 200;
 if(action.sequence!==run.sequence+1)return 409;
 if(run.visit?.duo){run.sequence=action.sequence;return 200}
 if(now-run.lastAt<50)return 429;
 const t=peer?.simulation;
 if(t?.status==='active'&&now-peer.lastAt>lease(t))t.status='abandoned';
 if(now-run.lastAt>lease(s))s.status='abandoned';
 const goal=Math.floor((now-run.startedAt)*TICK_HZ/1000);
 if(goal-s.tick>Math.ceil(lease(s)*TICK_HZ/1000))s.status='abandoned';
 while(s.status==='active'&&s.tick<goal){
  const local=fresh(run,s.tick);
  if(t?.status==='active'){
   if(t.tick!==s.tick)throw Error('Wing clock mismatch');
   // Stable ordering regardless of which connection sent this request.
   const remote=fresh(peer,t.tick);
   if(run.runId<peer.runId)stepWing(s,t,local,remote);
   else stepWing(t,s,remote,local);
   if(openTour(run,peer,now))break;
  }else{continueAlone(s);stepSimulation(s,local);}
 }
 run.lastAt=now;run.input=action.input;run.sequence=action.sequence;
 return 200;
}
