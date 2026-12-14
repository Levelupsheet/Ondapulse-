import {loadWarps} from './abyss-progress.js';
import {startAuthority,inspectAuthority,MAX_INPUT_GAP_MS} from './abyss-authority.js';
import {stepWing,continueAlone,stepSimulation,TICK_HZ} from './abyss-simulation.js';

export function startWing(now,flights){
 const stage=Math.min(...flights.map(f=>f.stage));
 const runs=flights.map((f,i)=>{
  const r=startAuthority(now,undefined,f.ship.color,stage,f.level,f.gear);
  r.ship=f.ship;r.loaner=f.loaner;r.simulation.player.x+=i?110:-110;
  loadWarps(r,f);
  return r;
 });
 for(const [i,r] of runs.entries())r.partner=runs[1-i].runId;
 return runs;
}
export function wingView(run,peer){
 const state=inspectAuthority(run);
 state.ship=run.ship;state.loaner=run.loaner;state.coop=true;
 if(peer?.simulation.status==='active'){
  const p=inspectAuthority(peer);
  state.wing={ship:peer.ship,player:p.player,bullets:p.bullets,missiles:p.missiles,beam:p.beam,extract:p.extract,
   buffs:p.buffs,shieldHits:p.shieldHits,immuneSeconds:p.immuneSeconds,weapon:p.weapon};
 }
 return state;
}
export function advanceWing(run,peer,action,now){
 const s=run.simulation;
 if(s.status!=='active'||action.sequence===run.sequence)return 200;
 if(action.sequence!==run.sequence+1)return 409;
 if(now-run.lastAt<50)return 429;
 const t=peer?.simulation;
 if(t?.status==='active'&&now-peer.lastAt>MAX_INPUT_GAP_MS)t.status='abandoned';
 if(now-run.lastAt>MAX_INPUT_GAP_MS)s.status='abandoned';
 const goal=Math.floor((now-run.startedAt)*TICK_HZ/1000);
 if(goal-s.tick>120)s.status='abandoned';
 while(s.status==='active'&&s.tick<goal){
  if(t?.status==='active'){
   if(t.tick!==s.tick)throw Error('Wing clock mismatch');
   // Stable ordering regardless of which connection sent this request.
   if(run.runId<peer.runId)stepWing(s,t,run.input,peer.input);
   else stepWing(t,s,peer.input,run.input);
  }else{continueAlone(s);stepSimulation(s,run.input);}
 }
 run.lastAt=now;run.input=action.input;run.sequence=action.sequence;
 return 200;
}
