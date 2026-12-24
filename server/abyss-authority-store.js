import {parseExpedition,planetOperation} from './expedition.js';
import {matchOperation} from './abyss-match.js';
import {storeChrono,launch,hull,settle,saveProgress,loadWarps} from './abyss-progress.js';
import {expeditionInProgress,reserveStart,abandonActive,trimHistory,expireRuns} from './abyss-lifecycle.js';
import {startAuthority,advanceAuthority,inspectAuthority,parseAuthorityAction,MAX_INPUT_GAP_MS,holdAuthority,resumeAuthority,holdsEnabled,holdsLeft} from './abyss-authority.js';
import {RULES_VERSION,TERMINAL} from './abyss-simulation.js';
import {factionsEnabled,stowFlight} from './abyss-faction-store.js';
// The run table predates extraction. An extracted run is stored as 'completed' (a
// finished, rewarded run); the exact outcome stays in private_state.
const storedStatus=status=>status==='extracted'?'completed':status;
// server_stage is constrained to 1-6 by the original schema; the full campaign
// result is kept in private_state until a reviewed migration widens the column.
const response=(status,data)=>({status,data});
// Deliberately staging-only until the renderer, campaign parity and capacity gates pass.
export function authorityEnabled(env){
 return env.ONDAPULSE_PUBLIC_ORIGIN==='https://onda-staging.sheethole.net'&&env.ABYSS_AUTHORITATIVE_STAGING==='1';
}
export async function authorityOperation(pool,subject,sessionHash,raw,earn=false){
 if(earn&&['queue','leave','accept','ready','wing','watch','sortie'].includes(raw?.action))return matchOperation(pool,subject,sessionHash,raw);
 const action=earn&&raw?.action==='planet'?parseExpedition(raw):parseAuthorityAction(raw);if(!action)return response(400,{error:'Invalid input'});
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  const finish=async(status,data)=>{await db.query('COMMIT');return response(status,data);};
  const profile=await db.query('SELECT subject FROM sheet_identity_profiles WHERE subject=$1 FOR UPDATE',[subject]);
  if(!profile.rows[0])return await finish(401,{error:'Account unavailable'});
  const liveSession=await db.query('SELECT subject FROM sheet_abyss_sessions WHERE token_hash=$1 AND subject=$2 AND expires_at>now()',[sessionHash,subject]);
  if(!liveSession.rows[0])return await finish(401,{error:'Session expired'});
  const now=Number((await db.query("SELECT floor(extract(epoch from clock_timestamp())*1000)::bigint AS ms")).rows[0].ms);
  if(!Number.isSafeInteger(now))throw Error('Server clock unavailable');
  if(action.action==='planet'){
   const result=await planetOperation(db,subject,sessionHash,action,now);
   return await finish(result.status,result.data);
  }
  if(action.action==='start'){
   await expireRuns(db,subject);
   const ship=(await db.query('SELECT ship_number,color,progression FROM sheet_abyss_profiles WHERE subject=$1 FOR UPDATE',[subject])).rows[0];
   if(!ship)return await finish(409,{error:'Confirm a ship first'});
   const duplicate=(await db.query("SELECT * FROM sheet_abyss_authoritative_runs WHERE subject=$1 AND private_state->>'requestId'=$2 LIMIT 1",[subject,action.requestId])).rows[0];
   if(duplicate){
    if(duplicate.private_state.visit||duplicate.session_hash!==sessionHash||duplicate.status!=='active'||duplicate.rules_version!==RULES_VERSION)return await finish(409,{error:'Run no longer active'});
    return await finish(200,{...inspectAuthority(duplicate.private_state),ship:duplicate.private_state.ship,loaner:duplicate.private_state.loaner});
   }
   if(hull(ship.progression,{shipNum:ship.ship_number,color:ship.color}).destroyed)
    return await finish(409,{error:'Ship destroyed. Select another hull or roll a replacement.'});
   if(await expeditionInProgress(db,subject))return await finish(409,{error:'Resume expedition first'});
   if(!await reserveStart(db,subject,'authority'))return await finish(429,{error:'Daily flight limit reached'});
   await abandonActive(db,subject);
   const flight=launch(ship.progression,{shipNum:ship.ship_number,color:ship.color},action.fresh);
   if((action.fresh&&!flight.loaner||flight.warp||flight.chargers)&&ship.progression)await saveProgress(db,subject,ship.progression);
   const run=startAuthority(now,undefined,flight.ship.color,flight.stage,flight.level,flight.gear);
   loadWarps(run,flight);
   run.ship=flight.ship;run.loaner=flight.loaner;run.requestId=action.requestId;
   await db.query("INSERT INTO sheet_abyss_authoritative_runs(id,subject,session_hash,rules_version,status,private_state) VALUES($1,$2,$3,$4,'active',$5::jsonb)",[run.runId,subject,sessionHash,RULES_VERSION,JSON.stringify(run)]);
   await trimHistory(db,subject);
   return await finish(200,{...inspectAuthority(run),ship:run.ship,loaner:run.loaner,...(holdsEnabled()?{holds:holdsLeft(run)}:{})});
  }
  const row=(await db.query('SELECT * FROM sheet_abyss_authoritative_runs WHERE id=$1 AND subject=$2 AND session_hash=$3 FOR UPDATE',[action.runId,subject,sessionHash])).rows[0];
  if(!row)return await finish(404,{error:'Run unavailable'});
  if(row.private_state.visit)return await finish(409,{error:'Resume expedition first'});
  if(action.action==='abandon'){
   if(row.status==='active')await db.query("UPDATE sheet_abyss_authoritative_runs SET status='abandoned',finished_at=clock_timestamp() WHERE id=$1 AND subject=$2 AND session_hash=$3 AND status='active'",[action.runId,subject,sessionHash]);
   return await finish(200,{runId:row.id,status:row.status==='active'?'abandoned':row.status});
  }
  if(row.rules_version!==RULES_VERSION)return await finish(409,{error:'Rules changed; start a new run'});
  const run=row.private_state;
  if(action.action==='hold'||action.action==='resume'){
   // Pausing and coming back. Only the server's clock decides whether a pause is still open.
   if(row.status!=='active'){if(row.status==='abandoned')run.simulation.status='abandoned';return await finish(200,{...inspectAuthority(run),ship:run.ship,loaner:run.loaner});}
   const paused=action.action==='hold'?holdAuthority(run,now):resumeAuthority(run,now);
   if(paused.status!==200)return await finish(paused.status,{error:paused.error});
   await db.query("UPDATE sheet_abyss_authoritative_runs SET private_state=$4::jsonb,status=$5,updated_at=clock_timestamp(),finished_at=CASE WHEN $5='active' THEN NULL ELSE clock_timestamp() END WHERE id=$1 AND subject=$2 AND session_hash=$3 AND status='active'",
    [action.runId,subject,sessionHash,JSON.stringify(run),storedStatus(run.simulation.status)]);
   return await finish(200,{...paused.state,ship:run.ship,loaner:run.loaner});
  }
  if(run.partner)return await finish(409,{error:'Use wing input'});
  if(row.status==='abandoned'){run.simulation.status='abandoned';return await finish(200,inspectAuthority(run));}
  if(row.status!=='active')return await finish(200,inspectAuthority(run));
  if(action.sequence===run.sequence)return await finish(200,inspectAuthority(run));
  if(now-run.lastAt<50)return await finish(429,{error:'Input rate limit; retry same sequence'});
  const advanced=advanceAuthority(run,action,now);
  if(advanced.status!==200)return await finish(advanced.status,{error:advanced.error});
  const status=storedStatus(run.simulation.status),terminal=TERMINAL.includes(run.simulation.status);
  if(earn&&!terminal)await storeChrono(db,subject,run);
  // The only score written here is computed by the server simulation and never supplied by a client.
  await db.query("UPDATE sheet_abyss_authoritative_runs SET private_state=$4::jsonb,status=$5,updated_at=clock_timestamp(),finished_at=CASE WHEN $5='active' THEN NULL ELSE clock_timestamp() END,server_score=$6,server_stage=$7 WHERE id=$1 AND subject=$2 AND session_hash=$3 AND status='active'",
   [action.runId,subject,sessionHash,JSON.stringify(run),status,terminal?run.simulation.score:null,terminal?Math.min(6,run.simulation.stage):null]);
  if(terminal&&earn){
   const progression=(await db.query('SELECT progression FROM sheet_abyss_profiles WHERE subject=$1 FOR UPDATE',[subject])).rows[0].progression??{shards:0,hulls:{}};
   settle(progression,run);
   // Boss shards carried out of the flight wait in the vault for the pilot to deposit.
   const loot=factionsEnabled()?stowFlight(progression,run,now):null;
   if(loot)advanced.state={...advanced.state,bossLoot:loot};
   await saveProgress(db,subject,progression);

  }
  return await finish(200,advanced.state);
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}
