// The game writes a durable outbox in its own transaction. The Universe ledger
// deduplicates the event even if the process dies after posting and before acknowledgment.
import {createHash} from 'node:crypto';
import {saveProgress} from './abyss-progress.js';
export function rewardsEnabled(env,pool){
 return Boolean(pool)&&env.ABYSS_SP_EARNING==='1'&&['https://onda.sheethole.net','https://onda-staging.sheethole.net'].includes(env.ONDAPULSE_PUBLIC_ORIGIN);
}
export const SHARDS_PER_SP=200,DAILY_SALE_LIMIT=50;
// The sale key is scoped to the authenticated pilot. The same request can only
// consume shards once, even across a lost response or a ledger outage.
export async function sellShards(pool,ledger,subject,requestId,points){
 if(typeof requestId!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(requestId)||
    !Number.isSafeInteger(points)||points<1||points>DAILY_SALE_LIMIT)return {status:400,data:{error:'Invalid shard sale.'}};
 const id=createHash('sha256').update('abyss-sale:'+subject+':'+requestId.toLowerCase()).digest('hex').slice(0,32);
 const event=id.slice(0,8)+'-'+id.slice(8,12)+'-'+id.slice(12,16)+'-'+id.slice(16,20)+'-'+id.slice(20);
 const db=await pool.connect();
 let shards;
 try{
  await db.query('BEGIN');
  const {rows:[row]}=await db.query('SELECT progression FROM sheet_abyss_profiles WHERE subject=$1 FOR UPDATE',[subject]);
  const progress=row?.progression;
  const prior=(await db.query('SELECT points FROM sheet_abyss_reward_outbox WHERE run_id=$1 AND subject=$2',[event,subject])).rows[0];
  const reject=async error=>{await db.query('ROLLBACK');return {status:409,data:{error}};};
  if(prior&&prior.points!==points)return await reject('Sale amount changed. Refresh inventory.');
  if(!prior){
   const cost=points*SHARDS_PER_SP;
   if(!Number.isSafeInteger(progress?.shards)||progress.shards<cost)return await reject('Not enough banked shards.');
   const day=new Date().toISOString().slice(0,10);
   const sold=progress.sales?.day===day?progress.sales.points:0;
   if(sold+points>DAILY_SALE_LIMIT)return await reject('Daily sale limit. You can sell for '+(DAILY_SALE_LIMIT-sold)+' more SP before 00:00 UTC.');
   progress.sales={day,points:sold+points};
   progress.shards-=cost;
   await saveProgress(db,subject,progress);
   await db.query('INSERT INTO sheet_abyss_reward_outbox(run_id,subject,points) VALUES($1,$2,$3)',[event,subject,points]);
  }
  shards=progress?.shards;
  await db.query('COMMIT');
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
 const receipt=await rewardReceipt(pool,ledger,subject,event);
 return {status:200,data:{shards,receipt}};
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
