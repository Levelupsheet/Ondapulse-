import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash,randomBytes,randomUUID} from 'node:crypto'
import {PGlite} from '@electric-sql/pglite'
import {authorityOperation} from '../../server/abyss-authority-store.js'
import {expireAuthoritativeRuns} from '../../server/abyss-lifecycle.js'

// A phone hides the page or drops its connection for a moment. On the release schema, with
// the real store and a real SQL engine: the flight is paused, kept by the sweeper, and
// resumed where it stopped; the limits end it as before.
test('a solo flight is paused, kept and resumed through the store',async t=>{
 const db=new PGlite()
 t.after(async()=>{await db.close()})
 await db.exec(readFileSync(new URL('../../server/schema.sql',import.meta.url),'utf8'))
 const subject='google:901',token=randomBytes(32).toString('base64url'),digest=createHash('sha256').update(token).digest('base64url')
 await db.query("INSERT INTO sheet_identity_profiles(subject,email,display_name) VALUES ($1,'h@example.test','Hold Tester')",[subject])
 await db.query("INSERT INTO sheet_abyss_sessions VALUES ($1,$2,now()+interval '1 hour')",[digest,subject])
 await db.query(`INSERT INTO sheet_abyss_profiles(subject,ship_number,color,progression) VALUES ($1,1,'blue','{"shards":10,"hulls":{}}')`,[subject])
 let now=1_000_000
 const pool={query:(sql,a)=>db.query(sql,a),connect:async()=>({release(){},query:(sql,a)=>sql.startsWith('SELECT floor(')?{rows:[{ms:now}]}:db.query(sql,a)})}
 const act=body=>authorityOperation(pool,subject,digest,body,true)
 const status=async id=>(await db.query('SELECT status,private_state FROM sheet_abyss_authoritative_runs WHERE id=$1',[id])).rows[0]
 // The sweeper reads the database's own clock, so the row is aged instead of the clock moved.
 const aged=(id,seconds)=>db.query("UPDATE sheet_abyss_authoritative_runs SET updated_at=clock_timestamp()-make_interval(secs=>$2) WHERE id=$1",[id,seconds])
 const sweep=()=>expireAuthoritativeRuns(db)

 const started=await act({action:'start',requestId:randomUUID()})
 assert.equal(started.status,200,JSON.stringify(started.data));assert.equal(started.data.holds,3)
 const runId=started.data.runId
 let seq=0
 const fly=async n=>{let last;for(let i=0;i<n;i++){now+=100;last=await act({action:'input',runId,sequence:++seq,input:{dx:1,dy:0,fire:true}});assert.equal(last.status,200,JSON.stringify(last.data))}return last.data}
 const flying=await fly(8)

 // The page is hidden. The pause is saved with the run and reported with the ship, so the page can rebuild its session.
 const held=await act({action:'hold',runId})
 assert.equal(held.status,200);assert.deepEqual(held.data.hold,{left:2,ms:90000});assert.deepEqual(held.data.ship,{shipNum:1,color:'blue'});assert.equal(held.data.tick,flying.tick)
 assert.equal((await status(runId)).private_state.hold.at,now)
 // Thirty seconds on, the sweeper leaves it alone. Without the pause it would have gone after two.
 await aged(runId,30);await sweep();assert.equal((await status(runId)).status,'active')
 // Hangar actions that need the ship on the ground still see a flight in progress.
 assert.equal((await db.query("SELECT 1 FROM sheet_abyss_authoritative_runs WHERE subject=$1 AND status='active'",[subject])).rows.length,1)

 now+=60_000
 const back=await act({action:'resume',runId})
 assert.equal(back.status,200);assert.equal(back.data.holds,2);assert.equal(back.data.tick,flying.tick,'nothing was simulated while away');assert.equal(back.data.sequence,seq)
 assert.equal('hold' in (await status(runId)).private_state,false)
 const after=await fly(3)
 assert.equal(after.status,'active');assert.ok(after.tick>flying.tick&&after.tick<=flying.tick+18+6,'three inputs of flight, not a minute of it')

 // The connection stalls for five seconds with no pause asked for.
 await aged(runId,5);await sweep();assert.equal((await status(runId)).status,'active','kept while a pause is left and the stall is short')
 now+=5000
 const lateInput=await act({action:'input',runId,sequence:seq+1,input:{dx:0,dy:0,fire:false}})
 assert.equal(lateInput.status,409);assert.match(lateInput.data.error,/resume first/)
 const reconnected=await act({action:'resume',runId})
 assert.equal(reconnected.data.holds,1);assert.equal(reconnected.data.tick,after.tick)
 await fly(2)
 // A stall longer than the reconnect window is not kept.
 await aged(runId,21);await sweep();assert.equal((await status(runId)).status,'abandoned')
 const gone=await act({action:'resume',runId})
 assert.equal(gone.status,200);assert.equal(gone.data.status,'abandoned')
 assert.equal((await act({action:'hold',runId})).data.status,'abandoned')

 // A second flight: a pause that outlives its ninety seconds is swept.
 const second=(await act({action:'start',requestId:randomUUID()})).data.runId
 seq=0;now+=1000
 for(let i=0;i<3;i++){now+=100;assert.equal((await act({action:'input',runId:second,sequence:++seq,input:{dx:0,dy:0,fire:false}})).status,200)}
 assert.equal((await act({action:'hold',runId:second})).data.hold.left,2)
 await aged(second,89);await sweep();assert.equal((await status(second)).status,'active')
 await aged(second,91);await sweep();assert.equal((await status(second)).status,'abandoned')

 // A third flight with no pauses left follows the two-second lease exactly as before.
 const third=(await act({action:'start',requestId:randomUUID()})).data.runId
 await db.query("UPDATE sheet_abyss_authoritative_runs SET private_state=jsonb_set(private_state,'{holds}','3') WHERE id=$1",[third])
 assert.deepEqual((await act({action:'hold',runId:third})).data,{error:'No pauses left'})
 await aged(third,1);await sweep();assert.equal((await status(third)).status,'active')
 await aged(third,3);await sweep();assert.equal((await status(third)).status,'abandoned')

 // Another pilot's session cannot pause or resume this one.
 const other=createHash('sha256').update('someone else').digest('base64url')
 assert.equal((await authorityOperation(pool,subject,other,{action:'resume',runId:third},true)).status,401)

 // The owner's switch: no pauses offered, and the sweeper is the old one.
 process.env.ABYSS_HOLDS_V1='0'
 try{
  const off=await act({action:'start',requestId:randomUUID()})
  assert.equal('holds' in off.data,false)
  assert.equal((await act({action:'hold',runId:off.data.runId})).status,409)
  await aged(off.data.runId,3);await sweep();assert.equal((await status(off.data.runId)).status,'abandoned')
 }finally{delete process.env.ABYSS_HOLDS_V1}
})
