// Run only against a disposable, empty database on loopback.
import {strict as assert} from 'node:assert'
import {randomUUID} from 'node:crypto'
import pg from 'pg'
import {sellShards,retryRewards} from '../server/abyss-rewards.js'
import {repairSelected} from '../server/abyss-progress.js'
const connectionString=process.env.ABYSS_TEST_DATABASE
assert.equal(new URL(connectionString).hostname,'127.0.0.1')
const pool=new pg.Pool({connectionString,max:6})
const subject='google:fixture',id=randomUUID()
try{
 await pool.query(`CREATE TABLE sheet_abyss_profiles(subject text primary key,ship_number int,color text,progression jsonb);
 CREATE TABLE sheet_abyss_authoritative_runs(subject text,status text);
 CREATE TABLE sheet_abyss_reward_outbox(run_id uuid PRIMARY KEY,subject text NOT NULL,points integer NOT NULL,created_at timestamptz DEFAULT now(),credited_at timestamptz);
 INSERT INTO sheet_abyss_profiles VALUES ('google:fixture',1,'blue','{"shards":12000,"hulls":{"1-blue":{"damage":7}}}')`)
 const ledgerEvents=new Map()
 let down=true
 const ledger={async query(sql,[who,event,points]){
  assert.equal(who,'fixture')
  ledgerEvents.set(event,points)
  if(down)throw Error('lost ledger acknowledgement')
  return {rows:[{balance:[...ledgerEvents.values()].reduce((a,b)=>a+b,0)}]}
 }}
 const sell=(request,points)=>sellShards(pool,ledger,subject,request,points)
 const profile=async()=>(await pool.query('SELECT progression FROM sheet_abyss_profiles')).rows[0].progression
 const results=await Promise.all(Array.from({length:8},()=>sell(id,10)))
 assert.ok(results.every(r=>r.data.receipt.status==='pending'))
 assert.equal((await profile()).shards,10000)
 assert.equal(ledgerEvents.size,1)
 down=false
 await retryRewards(pool,ledger,subject)
 assert.equal((await sell(id,10)).data.receipt.balance,10)
 assert.equal((await sell(id,9)).status,409)
 for(const amt of [0,-1,1.2,51,'2'])assert.equal((await sell(randomUUID(),amt)).status,400)
 const concurrent=await Promise.all([sell(randomUUID(),40),sell(randomUUID(),40)])
 assert.deepEqual(concurrent.map(x=>x.status).sort(),[200,409])
 assert.equal((await profile()).shards,2000)
 assert.equal(ledgerEvents.size,2)
 assert.equal(await repairSelected(pool,subject,{shipNum:2,color:'blue'}),false)
 const repairs=await Promise.all([1,2].map(()=>repairSelected(pool,subject,{shipNum:1,color:'blue'})))
 assert.equal(repairs.filter(Boolean).length,1)
 assert.equal((await profile()).hulls['1-blue'].repairs,1)
 console.log('PostgreSQL sale replay, acknowledgement loss, daily limit and selected repair race passed.')
}finally{await pool.end()}
