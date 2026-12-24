import {randomBytes,randomUUID} from 'node:crypto';
import {SHARD_GATE,enableEncounters,createSimulation,parseInput,NEUTRAL_INPUT,stepSimulation,publicState,TICK_HZ} from './abyss-simulation.js';
export const MAX_INPUT_GAP_MS=2000;
const MAX_STEPS=120;
// A phone hides the page for a call, a notification or another app, and a connection can
// stall for a few seconds. A solo flight may be paused for that instead of being thrown
// away: the run is frozen where the server last simulated it and nothing is simulated for
// the gap. Bounded so a pause is a courtesy, not a tactic. ABYSS_HOLDS_V1=0 turns it off.
export const HOLD_LIMIT=3;          // pauses per flight, asked for or caused by a stall
export const HOLD_MS=90000;         // how long an asked-for pause lasts
export const RECONNECT_MS=20000;    // how long a stalled connection may take to come back
export const holdsEnabled=(env=process.env)=>env.ABYSS_HOLDS_V1!=='0';
export const holdsLeft=run=>Math.max(0,HOLD_LIMIT-(Number.isSafeInteger(run.holds)?run.holds:0));
const solo=run=>!run.partner&&!run.visit;
const anchor=(run,now)=>{run.startedAt=now-Math.ceil(run.simulation.tick*1000/TICK_HZ);run.lastAt=now;run.input={...NEUTRAL_INPUT};};
// Can this run still come back? Asked by the input path before it gives a late run up.
export function resumable(run,now){
 if(!holdsEnabled()||!solo(run)||run.simulation.status!=='active')return false;
 return run.hold?now-run.hold.at<=HOLD_MS:holdsLeft(run)>0&&now-run.lastAt<=RECONNECT_MS;
}
const paused=(run,now)=>({...inspectAuthority(run),hold:{left:holdsLeft(run),ms:Math.max(0,HOLD_MS-(now-run.hold.at))}});
export function holdAuthority(run,now){
 if(!holdsEnabled()||!solo(run))return {status:409,error:'This flight cannot be paused'};
 if(run.simulation.status!=='active')return {status:200,state:inspectAuthority(run)};
 if(!Number.isSafeInteger(now)||now<run.lastAt)return {status:503,error:'Server clock unavailable'};
 if(run.hold)return {status:200,state:paused(run,now)};   // the same pause, asked twice
 if(holdsLeft(run)<1)return {status:409,error:'No pauses left'};
 // A pause that arrives after the lease has run out is still honoured inside the reconnect window.
 if(now-run.lastAt>RECONNECT_MS){run.simulation.status='abandoned';return {status:200,state:inspectAuthority(run)};}
 run.holds=HOLD_LIMIT-holdsLeft(run)+1;run.hold={at:now};
 return {status:200,state:paused(run,now)};
}
export function resumeAuthority(run,now){
 if(!holdsEnabled()||!solo(run))return {status:409,error:'This flight cannot be resumed'};
 if(run.simulation.status!=='active')return {status:200,state:inspectAuthority(run)};
 if(!Number.isSafeInteger(now)||now<run.lastAt)return {status:503,error:'Server clock unavailable'};
 if(run.hold){
  if(now-run.hold.at>HOLD_MS){run.simulation.status='abandoned';return {status:200,state:inspectAuthority(run)};}
  delete run.hold;
 }else if(now-run.lastAt>MAX_INPUT_GAP_MS){
  // No pause was asked for: the connection stalled. Coming back spends one.
  if(holdsLeft(run)<1||now-run.lastAt>RECONNECT_MS){run.simulation.status='abandoned';return {status:200,state:inspectAuthority(run)};}
  run.holds=HOLD_LIMIT-holdsLeft(run)+1;
 }else return {status:200,state:{...inspectAuthority(run),holds:holdsLeft(run)}};   // nothing to resume
 // The clock restarts here: the time away is never simulated and never counts.
 anchor(run,now);
 return {status:200,state:{...inspectAuthority(run),holds:holdsLeft(run)}};
}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function parseAuthorityAction(raw){
 if(!raw||Array.isArray(raw)||typeof raw!=='object')return null;
 if(raw.action==='start'&&(Object.keys(raw).length===2||(Object.keys(raw).length===3&&raw.fresh===true))&&typeof raw.requestId==='string'&&uuid.test(raw.requestId))return {action:'start',requestId:raw.requestId,fresh:raw.fresh===true};
 if(['abandon','hold','resume'].includes(raw.action)&&Object.keys(raw).length===2&&typeof raw.runId==='string'&&uuid.test(raw.runId))return {action:raw.action,runId:raw.runId};
 if(raw.action!=='input'||Object.keys(raw).length!==4||typeof raw.runId!=='string'||!uuid.test(raw.runId)||
 !Number.isSafeInteger(raw.sequence)||raw.sequence<1)return null;
 const input=parseInput(raw.input);if(!input)return null;
 return {action:'input',runId:raw.runId,sequence:raw.sequence,input};
}
function serverSeed(){let seed=0;while(!seed)seed=randomBytes(4).readUInt32LE();return seed;}
export function startAuthority(now,seed=serverSeed(),color='blue',stage=1,level=1,gear=0){
 if(!Number.isSafeInteger(now)||now<0)throw Error('Invalid server clock');
 const simulation=createSimulation(seed,color,stage,level,gear);
 if(process.env.ABYSS_ENCOUNTERS_V2==='1')enableEncounters(simulation);
 return {runId:randomUUID(),startedAt:now,lastAt:now,sequence:0,input:{...NEUTRAL_INPUT},simulation};
}
// The route so far, for the debrief (directive V2.0 H-2): one entry per planet visit and per race,
// in order. Kept with the run, capped, and read-only to the page.
const TRAIL=48
export function logTrail(run,entry){
 if(!Array.isArray(run.trail))run.trail=[]
 if(run.trail.length<TRAIL)run.trail.push(entry)
}
export function inspectAuthority(run){
 return {runId:run.runId,sequence:run.sequence,...publicState(run.simulation),trail:Array.isArray(run.trail)?run.trail.map(e=>({...e})):[]};
}
export function advanceAuthority(run,raw,now){
 const action=parseAuthorityAction(raw);
 if(!action||action.action!=='input'||action.runId!==run.runId)return {status:400,error:'Invalid input'};
 if(run.simulation.status!=='active')return {status:200,state:inspectAuthority(run)};
 if(action.sequence===run.sequence)return {status:200,state:inspectAuthority(run)}; // duplicate: no replay, no alteration
 if(action.sequence!==run.sequence+1)return {status:409,error:'Input sequence mismatch'};
 if(!Number.isSafeInteger(now)||now<run.lastAt)return {status:503,error:'Server clock unavailable'};
 // A lost departure response may outlast the ordinary two-second input
 // lease. Arm the next wave at the first valid input, once, at a safe stage
 // boundary. Retries never extend the original 90-second recovery window.
 if(run.lastPlanet?.pending===run.sequence&&!run.visit&&!run.partner&&
    run.simulation.encounter?.phase==='wave'&&run.simulation.stageTick===run.simulation.tick&&now-run.lastAt<=90000){
  delete run.lastPlanet.pending;
  // Normal round trips retain sub-second simulation cadence. The first
  // hostile cannot spawn until one second after the wave starts.
  if(now-run.lastAt>=500){
   run.startedAt=now-Math.ceil(run.simulation.tick*1000/TICK_HZ);
   run.lastAt=now;
  }
 }
 const target=Math.floor((now-run.startedAt)*TICK_HZ/1000),steps=target-run.simulation.tick;
 if(now-run.lastAt>MAX_INPUT_GAP_MS||steps>MAX_STEPS){
  // A solo flight that can still be resumed is not given up by a late input: the
  // pilot's page asks to resume first, and the clock restarts there.
  if(resumable(run,now))return {status:409,error:'Flight paused; resume first'};
  run.simulation.status='abandoned';return {status:200,state:inspectAuthority(run)};
 }
 // Only a live, bounded two-pilot reservation can extend a cleared route.
 // Keep movement, input expiry and extraction on the regular server clock.
 const m=run.match,e=run.simulation.encounter;
 if(run.simulation.loot>=SHARD_GATE&&m?.other&&now<=m.until&&now-m.seen<=9000&&e?.phase==='choice'){
  e.until=Math.max(e.until,target+2*TICK_HZ);
  if(run.input.use==='continue')delete run.input.use;
 }
 // Apply only previously received input to elapsed time, never backdate newly received commands.
 for(let i=0;i<steps&&run.simulation.status==='active';i++)stepSimulation(run.simulation,run.input);
 run.input=action.input;run.sequence=action.sequence;run.lastAt=now;
 return {status:200,state:inspectAuthority(run)};
}
