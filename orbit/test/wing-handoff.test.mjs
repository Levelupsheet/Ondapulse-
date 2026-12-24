import test from 'node:test'
import {RACE_RULES} from '../../quantum/src/sim.mjs'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {authorityOperation} from '../../server/abyss-authority-store.js'
import {NEUTRAL_INPUT,enableEncounters,wormholeGate} from '../../server/abyss-simulation.js'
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

 // Simulate the final seconds of a cleared stage under two real sessions.
 await flushLive()
 async function fixture(update){
  for(const i of [0,1]){
   const r=(await db.query('SELECT private_state FROM sheet_abyss_authoritative_runs WHERE id=$1',[ids[i]])).rows[0].private_state
   update(r,i)
   await db.query('UPDATE sheet_abyss_authoritative_runs SET private_state=$1::jsonb WHERE id=$2',[JSON.stringify(r),ids[i]])
  }
 }
 await fixture(r=>{
  const s=r.simulation
  if(!s.encounter){s.tick=0;enableEncounters(s)}
  s.touring=true;s.paired=true;s.tick=600
  r.lastAt=now;r.startedAt=now-10000
  Object.assign(s.encounter,{phase:'choice',cleared:2,nextStage:3,finishUntil:120,until:1200})
 })
 now+=100
 const wing=(i,n)=>call(i,'wing',{sequence:n,input:NEUTRAL_INPUT})
 for(const i of [0,1])assert.equal((await wing(i,2)).trip,'ground')
 const trip=(i,op,extra={})=>call(i,'sortie',{stage:op.startsWith('race')?3:2,op,...extra})
 for(const i of [0,1])await trip(i,'land',{loadout:i?'scout':'warden'})
 for(const i of [0,1])await trip(i,'activate')
 const walk=(i,seq)=>trip(i,'input',{seq,input:{x:i?1:-1,z:0,buttons:0}})
 const startLeft=await walk(0,1),startRight=await walk(1,1);now+=180
 const left=await walk(0,2),right=await walk(1,2)
 assert(left.state.player.x<startLeft.state.player.x)
 assert(right.state.player.x>startRight.state.player.x)
 assert.deepEqual(left.state.ally,right.state.player)
 assert(left.state.enemies.length)
 assert.deepEqual(left.state.enemies,right.state.enemies)
 await fixture(r=>{if(r.visit.world)Object.assign(r.visit.world,{phase:'extracted',loot:[1],shardTaken:true})})
 now+=100
 assert.equal((await walk(0,3)).receipt.shards,1)
 assert.equal((await walk(0,3)).receipt.shards,1)
 assert.equal((await walk(1,3)).receipt.shards,1)
 assert((await trip(1,'space')).waiting)
 for(const i of [0,1]){
  const {space}=await trip(i,'space')
  assert.equal(space.stage,3);assert(space.wing)
 }
 assert.deepEqual((await db.query('SELECT progression FROM sheet_abyss_profiles ORDER BY subject')).rows.map(r=>r.progression.shards),[32,33])
 await fixture(r=>{
  const s=r.simulation
  s.encounter.wormholeUntil-=155
  const gate=wormholeGate(s)
  s.player.x=gate.x-s.player.width/2
  s.player.y=gate.y-s.player.height/2
 })
 now+=100
 for(const i of [0,1])assert.equal((await wing(i,3)).trip,'race')
 const seats=await Promise.all([0,1].map(i=>trip(i,'raceStart')))
 assert.notEqual(seats[0].seat,seats[1].seat)
 const gas=(i,seq)=>trip(i,'raceInput',{seq,drive:i?'ffA':'fAA',rules:RACE_RULES})
 await gas(0,1);await gas(1,1);now+=180
 const grid=await gas(0,2),peer=await gas(1,2)
 assert.deepEqual(grid.cars,peer.cars)
 assert(grid.cars[seats[1].seat].v>grid.cars[seats[0].seat].v)
 // Seat 1 reaches the line second. Both pilots advance by the winner's
 // fraction and keep their own position in their return receipt.
 await fixture(r=>{
  if(r.visit.world){
   const g=r.visit.world
   g.cars[0].done=73
   g.cars[1].done=74
  }
 })
 assert((await trip(0,'raceFinish',{rules:RACE_RULES})).waiting)
 for(const i of [1,0]){
  const result=await trip(i,'raceFinish',{rules:RACE_RULES})
  assert(result.space.wing)
  assert.equal(result.rank,seats[i].seat+1)
  assert.equal(result.teamRank,1)
  assert.equal(result.space.quota.done,Math.floor(result.space.quota.of*.9))
 }
 now+=100
 for(const i of [0,1])assert.equal((await wing(i,4)).status,'active')
})
