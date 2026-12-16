import {randomBytes,randomUUID} from 'node:crypto';
import {SHARD_GATE,enableEncounters,createSimulation,parseInput,NEUTRAL_INPUT,stepSimulation,publicState,TICK_HZ} from './abyss-simulation.js';
export const MAX_INPUT_GAP_MS=2000;
const MAX_STEPS=120;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function parseAuthorityAction(raw){
 if(!raw||Array.isArray(raw)||typeof raw!=='object')return null;
 if(raw.action==='start'&&(Object.keys(raw).length===2||(Object.keys(raw).length===3&&raw.fresh===true))&&typeof raw.requestId==='string'&&uuid.test(raw.requestId))return {action:'start',requestId:raw.requestId,fresh:raw.fresh===true};
 if(raw.action==='abandon'&&Object.keys(raw).length===2&&typeof raw.runId==='string'&&uuid.test(raw.runId))return {action:'abandon',runId:raw.runId};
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
export function inspectAuthority(run){
 return {runId:run.runId,sequence:run.sequence,...publicState(run.simulation)};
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
