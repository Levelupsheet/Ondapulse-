import { randomUUID } from 'node:crypto';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const outcomes=new Set(['death','timeout','completed','ended']);
const result=(status,data)=>({status,data});
export function parsePracticeAction(input){
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 if(input.action==='start'&&Object.keys(input).length===2&&typeof input.requestId==='string'&&uuid.test(input.requestId))return input;
 if(input.action==='finish'&&Object.keys(input).length===5&&typeof input.runId==='string'&&uuid.test(input.runId)&&
 Number.isSafeInteger(input.score)&&input.score>=0&&input.score<=20000&&Number.isSafeInteger(input.level)&&input.level>=1&&input.level<=6&&outcomes.has(input.outcome))return input;
 return null;
}
const view=row=>({runId:row.id,status:row.status,reportedScore:row.reported_score,verified:false,rewardPoints:0});
async function best(db,subject){
 const {rows}=await db.query("SELECT COALESCE(MAX(reported_score),0)::integer AS best FROM sheet_abyss_practice_runs WHERE subject=$1 AND status='finished'",[subject]);
 return rows[0].best;
}
export async function practiceOperation(pool,subject,sessionHash,input){
 const action=parsePracticeAction(input);if(!action)return result(400,{error:'Invalid practice action'});
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  const finish=async(status,data)=>{await db.query('COMMIT');return result(status,data);};
  const locked=await db.query('SELECT subject FROM sheet_identity_profiles WHERE subject=$1 FOR UPDATE',[subject]);
  if(!locked.rows[0])return await finish(401,{error:'Account unavailable'});
  if(action.action==='start'){
   const confirmed=await db.query('SELECT subject FROM sheet_abyss_profiles WHERE subject=$1',[subject]);
   if(!confirmed.rows[0])return await finish(409,{error:'Confirm a ship first'});
   const duplicate=(await db.query('SELECT * FROM sheet_abyss_practice_runs WHERE subject=$1 AND request_id=$2',[subject,action.requestId])).rows[0];
   if(duplicate){
    if(duplicate.session_hash!==sessionHash||duplicate.status!=='active')return await finish(409,{error:'Run no longer active'});
    return await finish(200,{...view(duplicate),practiceBest:await best(db,subject)});
   }
   const count=(await db.query("SELECT count(*)::integer AS count FROM sheet_abyss_practice_runs WHERE subject=$1 AND started_at>=now()-interval '24 hours'",[subject])).rows[0].count;
   if(count>=60)return await finish(429,{error:'Practice history limit reached; guest play remains available'});
   await db.query("UPDATE sheet_abyss_practice_runs SET status='abandoned',finished_at=now() WHERE subject=$1 AND status='active'",[subject]);
   const id=randomUUID();
   await db.query('INSERT INTO sheet_abyss_practice_runs(id,subject,request_id,session_hash) VALUES($1,$2,$3,$4)',[id,subject,action.requestId,sessionHash]);
   return await finish(200,{runId:id,status:'active',verified:false,rewardPoints:0,practiceBest:await best(db,subject)});
  }
  const row=(await db.query('SELECT * FROM sheet_abyss_practice_runs WHERE id=$1 AND subject=$2 AND session_hash=$3 FOR UPDATE',[action.runId,subject,sessionHash])).rows[0];
  if(!row)return await finish(404,{error:'Run not available'});
  if(row.status==='finished')return await finish(200,{...view(row),practiceBest:await best(db,subject)});
  if(row.status!=='active')return await finish(409,{error:'Run no longer active'});
  const saved=(await db.query("UPDATE sheet_abyss_practice_runs SET status='finished',finished_at=now(),reported_score=$4,reported_level=$5,reported_outcome=$6 WHERE id=$1 AND subject=$2 AND session_hash=$3 AND status='active' AND started_at>=now()-interval '45 minutes' RETURNING *",[action.runId,subject,sessionHash,action.score,action.level,action.outcome])).rows[0];
  if(!saved)return await finish(409,{error:'Run expired'});
  return await finish(200,{...view(saved),practiceBest:await best(db,subject)});
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}
