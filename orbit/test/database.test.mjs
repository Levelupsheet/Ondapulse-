import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PGlite} from '@electric-sql/pglite'
import {authorityOperation} from '../../server/abyss-authority-store.js'
import {startAuthority} from '../../server/abyss-authority.js'
import {RULES_VERSION,enableEncounters} from '../../server/abyss-simulation.js'
import {expeditionInProgress} from '../../server/abyss-lifecycle.js'
import {OUTPOST} from '../../server/expedition-sim.js'
import {advanceAuthority} from '../../server/abyss-authority.js'
import {pilot} from '../../test/pilot.js'

test('real PostgreSQL transactions · session isolation, checkpoint, rollback, retry, return to flight',async t=>{
 const db=new PGlite()
 t.after(async()=>{await db.close()})
 await db.exec(`
 CREATE TABLE sheet_identity_profiles(subject text primary key);
 CREATE TABLE sheet_abyss_sessions(token_hash text primary key,subject text,expires_at timestamptz);
 CREATE TABLE sheet_abyss_profiles(subject text primary key,progression jsonb);
 CREATE TABLE sheet_abyss_authoritative_runs(id uuid primary key,subject text,session_hash text,rules_version text,status text,private_state jsonb,updated_at timestamptz);
 INSERT INTO sheet_identity_profiles VALUES ('pilot');
 INSERT INTO sheet_abyss_sessions VALUES ('session','pilot',now()+interval '1 hour'), ('other','pilot',now()+interval '1 hour');
 INSERT INTO sheet_abyss_profiles VALUES ('pilot','{"shards":106,"hulls":{"1-blue":{"xp":345,"damage":2}}}');
 `)
 let now=1000,fail=false
 const run=startAuthority(now,45678)
 run.ship={shipNum:1,color:'blue'}
 const s=run.simulation
 if(!s.encounter)enableEncounters(s)
 Object.assign(s.encounter,{cleared:1,phase:'choice',until:840})
 s.stage=2;s.loot=31;s.player.hp-=3
 await db.query('INSERT INTO sheet_abyss_authoritative_runs VALUES ($1,$2,$3,$4,$5,$6::jsonb,now())',[run.runId,'pilot','session',RULES_VERSION,'active',JSON.stringify(run)])
 const pool={connect:async()=>({release(){},query:async(sql,params)=>{
  if(sql.startsWith('SELECT floor('))return {rows:[{ms:now}]}
  if(fail&&sql.startsWith('UPDATE sheet_abyss_authoritative_runs'))throw Error('simulated storage failure')
  return db.query(sql,params)
 }})}
 const command=(op,extra={},token='session')=>authorityOperation(pool,'pilot',token,{action:'planet',runId:run.runId,stage:1,op,...extra},true)
 const read=async()=> (await db.query('SELECT progression FROM sheet_abyss_profiles')).rows[0].progression
 const stored=async()=> (await db.query('SELECT private_state FROM sheet_abyss_authoritative_runs')).rows[0].private_state
 const before=await read()
 const land={loadout:'scout'}
 process.env.ABYSS_PLANET_V1='0'
 assert.equal((await command('land',land)).status,403)
 process.env.ABYSS_PLANET_V1='1'
 assert.equal((await command('land',land,'other')).status,404)
 assert.equal((await command('land',land,'missing')).status,401)
 assert.equal((await command('land',land)).status,200)
 assert.equal((await authorityOperation(pool,'pilot','session',{action:'abandon',runId:run.runId},true)).status,409)
 assert(await expeditionInProgress(db,'pilot'))
 await command('activate')
 now+=1900
 const neutral={x:0,z:0,buttons:0}
 assert((await command('input',{seq:1,input:neutral})).data.paused)
 now+=12000
 assert((await command('resume')).data.paused)
 let g=(await command('activate')).data.state,seq=1,retried=false
 while(seq<1200&&g.phase!=='extracted'){
  const body={seq:++seq,input:pilot(g)}
  now+=100
  if(g.progress>=87&&!retried){
   fail=true
   await assert.rejects(command('input',body),/simulated storage failure/)
   fail=false
   assert.deepEqual(await read(),before)
   assert.equal((await stored()).visit.sequence,seq-1)
   retried=true
  }
  const r=await command('input',body)
  assert.equal(r.status,200)
  g=r.data.state
  if(g.phase==='extracted')assert.deepEqual((await command('input',body)).data.receipt,r.data.receipt)
 }
 assert(retried)
 assert.equal(g.phase,'extracted')
 const {artifacts,vault,...preserved}=await read()
 assert.deepEqual(preserved,{...before,shards:before.shards+1})
 // The Keeper's crystal is stowed once, with the receipt, at the server's price for the stage.
 assert.deepEqual(vault.map(v=>[v.key,v.kind,v.stage,v.crystals,v.fxp]),[['ground:'+run.runId+'/1','ground',1,1,10]])
 assert.deepEqual(g.phase==='extracted'&&(await stored()).visit.receipt.loot,{crystals:1,fxp:10})
 assert.deepEqual(Object.values(artifacts),[1,1,1])
 const restored=(await command('space')).data
 assert.deepEqual((await command('space')).data,restored)
 assert.equal(restored.space.loot,31)
 assert.equal(restored.space.player.hp,s.player.hp)
 assert.equal(restored.space.stage,2)
 const returned=await stored()
 assert(!returned.visit)
 assert(!await expeditionInProgress(db,'pilot'))
 assert.equal(advanceAuthority(returned,{action:'input',runId:run.runId,sequence:1,input:{dx:0,dy:0,fire:false}},now+100).state.tick,6)
})
