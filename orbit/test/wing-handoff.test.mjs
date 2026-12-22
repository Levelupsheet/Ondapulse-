import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {authorityOperation} from '../../server/abyss-authority-store.js'
import {NEUTRAL_INPUT,enableEncounters} from '../../server/abyss-simulation.js'
import {flushLive} from '../../server/abyss-match.js'

test('two signed-in flights with non-overlapping gates settle once and join the lower stage',async t=>{
 const db=new PGlite()
 t.after(async()=>{await flushLive();await db.close()})
 await db.exec(await readFile(new URL('../../server/schema.sql',import.meta.url),'utf8'))
 let now=Date.now()
 const pool={connect:async()=>({release(){},query:(sql,args)=>sql.startsWith('SELECT floor(')?{rows:[{ms:now}]}:db.query(sql,args)})}
 const ids=[],seq=[0,0]
 async function call(i,action,extra={}){
  const raw=action==='start'?{action,requestId:randomUUID()}:{action,runId:ids[i],...extra}
  const r=await authorityOperation(pool,'pilot'+i,'session'+i,raw,true)
  assert.equal(r.status,200,action)
  return r.data
 }
 for(const i of [0,1]){
  const subject='pilot'+i
  await db.query('INSERT INTO sheet_identity_profiles(subject,email,display_name) VALUES($1,$2,$3)',[subject,subject+'@example.invalid',subject])
  await db.query("INSERT INTO sheet_abyss_sessions VALUES ($1,$2,now()+interval '5 minutes')",['session'+i,subject])
  await db.query("INSERT INTO sheet_abyss_profiles(subject,ship_number,color,progression) VALUES($1,$2,'blue',$3::jsonb)",[subject,i+1,JSON.stringify({shards:10,hulls:{}})])
  ids.push((await call(i,'start')).runId)
 }
 async function checkpoint(i,first){
  const r=(await db.query('SELECT private_state FROM sheet_abyss_authoritative_runs WHERE id=$1',[ids[i]])).rows[0].private_state
  const s=r.simulation
  if(!s.encounter)enableEncounters(s)
  if(first){s.loot=21+i;s.tick=420;r.startedAt=now-7000}
  if(i===0||!first){
   s.stage=i===0?5:2
   Object.assign(s.encounter,{phase:'choice',cleared:s.stage-1,until:s.tick+(first?5:840)})
  }
  await db.query('UPDATE sheet_abyss_authoritative_runs SET private_state=$1::jsonb WHERE id=$2',[JSON.stringify(r),r.runId])
 }
 for(const i of [0,1])await checkpoint(i,true)
 assert.equal((await call(0,'queue')).phase,'search')
 const {ticket,phase}=await call(1,'queue')
 assert.equal(phase,'forming')
 async function step(extract=false){
  now+=500
  const results=[]
  for(const i of [0,1])results.push(await call(i,'input',{sequence:++seq[i],input:{...NEUTRAL_INPUT,extract}}))
  return results
 }
 for(let n=0;n<6;n++){
  const [a,b]=await step()
  assert.equal(a.extractReady,true)
  // A pilot can extract solo during a wave. A paired handoff still needs both clearances.
  assert.equal(b.extractReady,true)
  assert.equal(b.encounter.phase,'wave')
  assert.equal((await call(n%2,'queue')).phase,'forming')
 }
 await checkpoint(1,false)
 assert.equal((await call(0,'queue')).phase,'offer')
 assert.equal((await call(0,'accept',{ticket})).phase,'accepted')
 assert.equal((await call(1,'accept',{ticket})).phase,'extract')
 let states
 for(let n=0;n<8;n++)states=await step(true)
 assert.ok(states.every(s=>s.status==='extracted'))
 assert.equal((await call(0,'ready',{ticket})).phase,'waiting')
 const b=await call(1,'ready',{ticket}),a=await call(0,'ready',{ticket})
 assert.equal((await call(1,'ready',{ticket})).state.runId,b.state.runId)
 assert.deepEqual([a.state.stage,b.state.stage],[2,2])
 const saved=await db.query('SELECT progression FROM sheet_abyss_profiles ORDER BY subject')
 assert.deepEqual(saved.rows.map(r=>r.progression.shards),[31,32])
 assert.equal((await db.query('SELECT id FROM sheet_abyss_authoritative_runs')).rows.length,4)
 ids[0]=a.state.runId;ids[1]=b.state.runId
 now+=100
 for(const i of [0,1]){
  const view=await call(i,'wing',{sequence:1,input:NEUTRAL_INPUT})
  assert.equal(view.status,'active')
  assert.equal(view.wing.ship.shipNum,2-i)
 }
})
