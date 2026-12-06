import {startAuthority,advanceAuthority,inspectAuthority,parseAuthorityAction,MAX_INPUT_GAP_MS} from './abyss-authority.js';
import {RULES_VERSION} from './abyss-simulation.js';
const response=(status,data)=>({status,data});
// Deliberately staging-only until the renderer, campaign parity and capacity gates pass.
export function authorityEnabled(env){
 return env.ONDAPULSE_PUBLIC_ORIGIN==='https://onda-staging.sheethole.net'&&env.ABYSS_AUTHORITATIVE_STAGING==='1';
}
export async function authorityOperation(pool,subject,sessionHash,raw){
 const action=parseAuthorityAction(raw);if(!action)return response(400,{error:'Invalid input'});
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  const finish=async(status,data)=>{await db.query('COMMIT');return response(status,data);};
  const profile=await db.query('SELECT subject FROM sheet_identity_profiles WHERE subject=$1 FOR UPDATE',[subject]);
  if(!profile.rows[0])return await finish(401,{error:'Account unavailable'});
  const now=Number((await db.query("SELECT floor(extract(epoch from clock_timestamp())*1000)::bigint AS ms")).rows[0].ms);
  if(!Number.isSafeInteger(now))throw Error('Server clock unavailable');
  if(action.action==='start'){
   const ship=(await db.query('SELECT ship_number,color FROM sheet_abyss_profiles WHERE subject=$1',[subject])).rows[0];
   if(!ship)return await finish(409,{error:'Confirm a ship first'});
   const active=(await db.query("SELECT * FROM sheet_abyss_authoritative_runs WHERE subject=$1 AND status='active' ORDER BY started_at DESC LIMIT 1",[subject])).rows[0];
   if(active&&now-active.private_state.lastAt<=MAX_INPUT_GAP_MS){
    if(active.session_hash!==sessionHash)return await finish(409,{error:'A session is already active'});
    return await finish(200,{...inspectAuthority(active.private_state),ship:{shipNum:ship.ship_number,color:ship.color}});
   }
   const count=(await db.query("SELECT count(*)::integer AS count FROM sheet_abyss_authoritative_runs WHERE subject=$1 AND started_at>=now()-interval '24 hours'",[subject])).rows[0].count;
   if(count>=30)return await finish(429,{error:'Staging session limit reached'});
   await db.query("UPDATE sheet_abyss_authoritative_runs SET status='abandoned',finished_at=clock_timestamp() WHERE subject=$1 AND status='active'",[subject]);
   const run=startAuthority(now);
   await db.query("INSERT INTO sheet_abyss_authoritative_runs(id,subject,session_hash,rules_version,status,private_state) VALUES($1,$2,$3,$4,'active',$5::jsonb)",[run.runId,subject,sessionHash,RULES_VERSION,JSON.stringify(run)]);
   return await finish(200,{...inspectAuthority(run),ship:{shipNum:ship.ship_number,color:ship.color}});
  }
  const row=(await db.query('SELECT * FROM sheet_abyss_authoritative_runs WHERE id=$1 AND subject=$2 AND session_hash=$3 FOR UPDATE',[action.runId,subject,sessionHash])).rows[0];
  if(!row)return await finish(404,{error:'Run unavailable'});
  if(row.rules_version!==RULES_VERSION)return await finish(409,{error:'Rules changed; start a new run'});
  const run=row.private_state;
  if(row.status==='abandoned'){run.simulation.status='abandoned';return await finish(200,inspectAuthority(run));}
  if(row.status!=='active')return await finish(200,inspectAuthority(run));
  if(action.sequence===run.sequence)return await finish(200,inspectAuthority(run));
  if(now-run.lastAt<50)return await finish(429,{error:'Input rate limit; retry same sequence'});
  const advanced=advanceAuthority(run,action,now);
  if(advanced.status!==200)return await finish(advanced.status,{error:advanced.error});
  const status=run.simulation.status,terminal=['death','timeout','completed'].includes(status);
  // The only score written here is computed by the server simulation and never supplied by a client.
  await db.query("UPDATE sheet_abyss_authoritative_runs SET private_state=$4::jsonb,status=$5,updated_at=clock_timestamp(),finished_at=CASE WHEN $5='active' THEN NULL ELSE clock_timestamp() END,server_score=$6,server_stage=$7 WHERE id=$1 AND subject=$2 AND session_hash=$3 AND status='active'",
   [action.runId,subject,sessionHash,JSON.stringify(run),status,terminal?run.simulation.score:null,terminal?run.simulation.stage:null]);
  return await finish(200,advanced.state);
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}
