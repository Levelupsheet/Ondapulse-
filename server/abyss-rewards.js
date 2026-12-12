// The game writes a durable outbox in its own transaction. The Universe ledger
// deduplicates the event even if the process dies after posting and before acknowledgment.
import {rewardPoints,TERMINAL} from './abyss-simulation.js';
export function rewardsEnabled(env,pool){
 return Boolean(pool)&&env.ABYSS_SP_EARNING==='1'&&['https://onda.sheethole.net','https://onda-staging.sheethole.net'].includes(env.ONDAPULSE_PUBLIC_ORIGIN);
}
// Score is always earned; shards count only when the pilot extracted, beat the final boss or rode out the clock.
export async function queueReward(db,subject,run){
 const points=rewardPoints(run.simulation);
 if(!TERMINAL.includes(run.simulation.status)||!Number.isSafeInteger(points)||points<0)throw Error('Invalid terminal reward');
 await db.query('INSERT INTO sheet_abyss_reward_outbox(run_id,subject,points) VALUES($1,$2,$3) ON CONFLICT(run_id) DO NOTHING',[run.runId,subject,points]);
}
function googleSubject(subject){if(typeof subject!=='string'||!subject.startsWith('google:')||subject.length<=7)throw Error('Invalid Google subject');return subject.slice(7);}
export async function rewardReceipt(pool,ledger,subject,runId){
 const {rows:[row]}=await pool.query('SELECT points,credited_at FROM sheet_abyss_reward_outbox WHERE run_id=$1 AND subject=$2',[runId,subject]);
 if(!row)return null;
 try{
  const {rows:[result]}=await ledger.query('SELECT universe.credit_abyss_flight($1,$2,$3) AS balance',[googleSubject(subject),runId,row.points]);
  const balance=Number(result.balance);
  if(!Number.isSafeInteger(balance)||balance<0)throw Error('Invalid ledger balance');
  await pool.query('UPDATE sheet_abyss_reward_outbox SET credited_at=COALESCE(credited_at,now()) WHERE run_id=$1 AND subject=$2',[runId,subject]);
  return {status:'saved',points:row.points,balance};
 }catch{return {status:'pending'};}
}
export async function rewardBalance(ledger,subject){
 const {rows:[row]}=await ledger.query('SELECT universe.abyss_balance($1) AS balance',[googleSubject(subject)]);
 const balance=Number(row.balance);
 if(!Number.isSafeInteger(balance)||balance<0)throw Error('Invalid ledger balance');
 return balance;
}
export async function retryRewards(pool,ledger,subject){
 const {rows}=await pool.query('SELECT run_id FROM sheet_abyss_reward_outbox WHERE subject=$1 AND credited_at IS NULL ORDER BY created_at LIMIT 60',[subject]);
 for(const row of rows)await rewardReceipt(pool,ledger,subject,row.run_id);
}
