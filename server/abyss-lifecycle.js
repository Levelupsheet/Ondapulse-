import {HOLD_LIMIT,HOLD_MS,RECONNECT_MS,holdsEnabled} from './abyss-authority.js';
export const HISTORY_LIMIT=10;
export const PRACTICE_LEASE_SECONDS=30;
export const AUTHORITY_LEASE_SECONDS=2;
export const SWEEP_MS=5000;
export async function reserveStart(db,subject,mode){
 const limit=mode==='practice'?60:30;
 const {rows}=await db.query("INSERT INTO sheet_abyss_run_daily_limits(subject,mode,utc_day,starts) VALUES($1,$2,(now() AT TIME ZONE 'UTC')::date,1) ON CONFLICT(subject,mode,utc_day) DO UPDATE SET starts=sheet_abyss_run_daily_limits.starts+1 WHERE sheet_abyss_run_daily_limits.starts<$3 RETURNING starts",[subject,mode,limit]);
 return Boolean(rows[0]);
}
export async function abandonActive(db,subject){
 await db.query("UPDATE sheet_abyss_practice_runs SET status='abandoned',finished_at=clock_timestamp() WHERE subject=$1 AND status='active'",[subject]);
 await db.query("UPDATE sheet_abyss_authoritative_runs SET status='abandoned',finished_at=clock_timestamp() WHERE subject=$1 AND status='active'",[subject]);
}
// Keep the most recent ten sessions across both modes; never delete active state or any
// future ledger records. Call under the profile-row lock after creating a new run.
export async function trimHistory(db,subject){
 await db.query(`WITH ranked AS (
 SELECT id,mode,status,row_number() OVER (ORDER BY started_at DESC,id DESC,mode) AS n
 FROM (SELECT id,'practice' AS mode,status,started_at FROM sheet_abyss_practice_runs WHERE subject=$1
 UNION ALL SELECT id,'authority',status,started_at FROM sheet_abyss_authoritative_runs WHERE subject=$1) runs
 ), practice_deleted AS (
 DELETE FROM sheet_abyss_practice_runs p USING ranked r WHERE r.mode='practice' AND p.id=r.id AND p.subject=$1 AND r.n>$2 AND p.status<>'active' RETURNING p.id
 ) DELETE FROM sheet_abyss_authoritative_runs a USING ranked r WHERE r.mode='authority' AND a.id=r.id AND a.subject=$1 AND r.n>$2 AND a.status<>'active'`,[subject,HISTORY_LIMIT]);
}
export async function expireRuns(db,subject=null){
 // Background browser termination cannot be reliably observed; expire the server lease even when no unload request arrives.
 const filter=subject===null?'':' AND subject=$1',args=subject===null?[]:[subject];
 await db.query("UPDATE sheet_abyss_practice_runs SET status='abandoned',finished_at=clock_timestamp() WHERE status='active' AND (COALESCE(last_seen_at,started_at)<clock_timestamp()-interval '30 seconds' OR started_at<clock_timestamp()-interval '45 minutes')"+filter,args);
 await expireAuthoritativeRuns(db,subject);
}
// A solo flight that asked for a pause keeps its place for 90 seconds; one whose connection
// stalled keeps it for 20 while it still has a pause to spend (HOLD_MS, RECONNECT_MS and
// HOLD_LIMIT in abyss-authority.js). Everything else follows the two-second lease.
const HELD="(private_state ? 'hold')";
const STALLED="(NOT (private_state ? 'hold') AND COALESCE(NULLIF(private_state->>'holds','')::int,0)<"+HOLD_LIMIT+" AND updated_at>=clock_timestamp()-interval '"+RECONNECT_MS/1000+" seconds')";
export async function expireAuthoritativeRuns(db,subject=null){
 const filter=subject===null?'':' AND subject=$1',args=subject===null?[]:[subject];
 const kept=holdsEnabled()?" AND NOT ("+HELD+" OR "+STALLED+")":'';
 await db.query("UPDATE sheet_abyss_authoritative_runs SET status='abandoned',finished_at=clock_timestamp() WHERE status='active' AND updated_at<clock_timestamp()-interval '2 seconds' AND (NOT (private_state ? 'partner') OR updated_at<clock_timestamp()-interval '5 seconds') AND (updated_at<clock_timestamp()-interval '"+HOLD_MS/1000+" seconds' OR (NOT (private_state ? 'visit') AND ((private_state ? 'partner') OR (COALESCE(private_state#>>'{simulation,encounter,phase}','')<>'choice'"+kept+"))))"+filter,args);
}
export function startAbyssSweeper(pool){
 if(!pool)return ()=>{};
 let busy=false,lastCleanup=0;
 const sweep=async()=>{if(busy)return;busy=true;try{
  await expireRuns(pool);
  if(Date.now()-lastCleanup<60000)return;lastCleanup=Date.now();
  // Bound historical accounts in small batches; profile lock coordinates this with start.
  const {rows}=await pool.query(`SELECT subject FROM (SELECT subject FROM sheet_abyss_practice_runs UNION ALL SELECT subject FROM sheet_abyss_authoritative_runs) runs GROUP BY subject HAVING count(*)>$1 LIMIT 25`,[HISTORY_LIMIT]);
  for(const {subject} of rows){const db=await pool.connect();try{await db.query('BEGIN');await db.query('SELECT subject FROM sheet_identity_profiles WHERE subject=$1 FOR UPDATE',[subject]);await trimHistory(db,subject);await db.query('COMMIT');}catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}}
  await pool.query("DELETE FROM sheet_abyss_run_daily_limits WHERE utc_day<(now() AT TIME ZONE 'UTC')::date-1");
 }catch(e){console.error('Abyss lifecycle sweep:',e.code||e.name);}finally{busy=false;}};
 const timer=setInterval(sweep,SWEEP_MS);timer.unref?.();void sweep();return ()=>clearInterval(timer);
}


// Revoke the authenticated session and close only its runs in the same account lock.
export async function closeAbyssSession(pool,sessionHash){
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  const {rows}=await db.query('SELECT subject FROM sheet_abyss_sessions WHERE token_hash=$1',[sessionHash]);
  if(rows[0]){
   const subject=rows[0].subject;
   await db.query('SELECT subject FROM sheet_identity_profiles WHERE subject=$1 FOR UPDATE',[subject]);
   for(const table of ['sheet_abyss_practice_runs','sheet_abyss_authoritative_runs']){
    await db.query("UPDATE "+table+" SET status='abandoned',finished_at=clock_timestamp() WHERE subject=$1 AND session_hash=$2 AND status='active'",[subject,sessionHash]);
   }
   await db.query('DELETE FROM sheet_abyss_sessions WHERE token_hash=$1',[sessionHash]);
  }
  await db.query('COMMIT');
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}

// Check after expiry while holding the same identity lock used for flight creation.
// Starting another tab must not abandon a pilot in an active expedition.
export async function expeditionInProgress(db,subject){
 if(process.env.ABYSS_PLANET_V1!=='1')return false;
 const row=await db.query("SELECT id FROM sheet_abyss_authoritative_runs WHERE subject=$1 AND status='active' AND private_state ? 'visit' LIMIT 1 FOR UPDATE",[subject]);
 return Boolean(row.rows.length);
}
