// Use a disposable, migrated Universe database. All records have synthetic subjects.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
if (!process.env.UNIVERSE_TEST_DATABASE_URL) throw Error('Set UNIVERSE_TEST_DATABASE_URL');
const pool = new pg.Pool({connectionString:process.env.UNIVERSE_TEST_DATABASE_URL});
try {
  const key=randomUUID();
  const identify=(app,sub)=>pool.query('SELECT universe.resolve_google($1,$2) AS id',[sub,app]);
  const links=await Promise.all(['onda','cheat','abyss'].map(app=>identify(app,key+'identity')));
  assert.equal(new Set(links.map(x=>x.rows[0].id)).size,1);
  assert.notEqual((await identify('onda',key+'second')).rows[0].id,links[0].rows[0].id);
  console.log('PASS same Google subject across three products and distinct account isolation');
  const {rows:[account,other]}=await pool.query(
    'INSERT INTO universe.accounts(google_subject) VALUES ($1),($2) RETURNING id',[key,key+'-other']);
  const post=(user,amount,event,bucket='promotional')=>pool.query(
    'SELECT universe.post_points($1,$2,$3,$4,$5,$6) AS id',[user.id,bucket,amount,'universe','fixture',key+event]);
  const repeats=await Promise.all(Array.from({length:8},()=>post(account,50,'trial')));
  assert.equal(new Set(repeats.map(x=>x.rows[0].id)).size,1);
  await assert.rejects(post(other,50,'trial'),/Conflicting event/);
  await assert.rejects(post(account,60,'trial'),/Conflicting event/);
  await assert.rejects(post(account,-1,'buy','purchased'),/Insufficient points/);
  const spends=await Promise.allSettled(Array.from({length:6},(_,i)=>post(account,-20,'spend'+i)));
  assert.equal(spends.filter(x=>x.status==='fulfilled').length,2);
  for(const x of spends.filter(x=>x.status==='rejected'))assert.match(x.reason.message,/Insufficient points/);
  const result=await pool.query('SELECT sum(delta)::text AS balance FROM universe.points_entries WHERE account_id=$1',[account.id]);
  assert.equal(result.rows[0].balance,'10');
  const unlock=(u,id)=>pool.query('SELECT universe.unlock_alpha($1,$2) AS id',[u.id,id]);
  const request=randomUUID();
  await assert.rejects(unlock(account,request),/disabled/);
  await pool.query("UPDATE universe.prices SET active=true WHERE feature='alpha_discovery'");
  await assert.rejects(unlock(account,request),/Insufficient points/);
  assert.equal((await pool.query('SELECT count(*) AS n FROM universe.alpha_access WHERE account_id=$1',[account.id])).rows[0].n,'0');
  await post(account,20,'eligible','earned');
  const unlocks=await Promise.all([unlock(account,request),unlock(account,randomUUID()),unlock(account,request)]);
  assert.equal(new Set(unlocks.map(x=>x.rows[0].id)).size,1);
  assert.equal((await pool.query('SELECT sum(delta)::text AS n FROM universe.points_entries WHERE account_id=$1',[account.id])).rows[0].n,'0');
  await assert.rejects(unlock(other,request),/Insufficient points/);
  await pool.query("UPDATE universe.alpha_access SET starts_at=now()-interval '2 days',expires_at=now()-interval '1 day' WHERE account_id=$1",[account.id]);
  assert.equal((await unlock(account,request)).rows[0].id,unlocks[0].rows[0].id);
  await assert.rejects(unlock(account,randomUUID()),/Insufficient points/);
  console.log('PASS disabled pricing, rollback, split-bucket unlock, simultaneous requests, entitlement expiry, replay and account isolation');
  console.log('PASS duplicate, conflict, bucket isolation, concurrent spending and ledger balance');
}finally{await pool.end();}
