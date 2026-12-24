import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {authorityOperation} from '../../server/abyss-authority-store.js'
import {NEUTRAL_INPUT,enableEncounters,touchingGate} from '../../server/abyss-simulation.js'
import {buyWarpSelected} from '../../server/abyss-progress.js'
import {race,bot,tick,RACE_RULES} from '../../quantum/src/sim.mjs'
import {packDrive,rollingGrid,unpackDrive} from '../../quantum/src/wormhole.mjs'

test('signed-in flight can decline landing, race, use a shield, then bank supplies once',async t=>{
 const db=new PGlite(),subject='racer',session='pilot'
 const initial=process.env.ABYSS_PLANET_V1
 process.env.ABYSS_PLANET_V1='1'
 t.after(async()=>{
  if(initial==null)delete process.env.ABYSS_PLANET_V1
  else process.env.ABYSS_PLANET_V1=initial
  await db.close()
 })
 await db.exec(await readFile(new URL('../../server/schema.sql',import.meta.url),'utf8'))
 await db.query("INSERT INTO sheet_identity_profiles(subject,email,display_name) VALUES($1,'racer@example.invalid','Pilot')",[subject])
 await db.query("INSERT INTO sheet_abyss_sessions VALUES ($1,$2,now()+interval '5 minutes')",[session,subject])
 await db.query("INSERT INTO sheet_abyss_profiles(subject,ship_number,color,progression) VALUES($1,2,'blue',$2::jsonb)",[subject,JSON.stringify({shards:65,hulls:{}})])
 let now=Date.now(),seq=0
 const pool={connect:async()=>({release(){},query:(sql,args)=>sql.startsWith('SELECT floor(')?{rows:[{ms:now}]}:db.query(sql,args)})}
 async function send(raw,status=200){
  const result=await authorityOperation(pool,subject,session,raw,true)
  assert.equal(result.status,status,raw.op||raw.action)
  return result.data
 }
 for(let i=1;i<=3;i++)assert.equal((await buyWarpSelected(pool,subject,true)).chargers,i)
 assert.equal(await buyWarpSelected(pool,subject,true),null)
 const {runId,chargers}=await send({action:'start',requestId:randomUUID()})
 assert.equal(chargers,3)
 assert.equal(await buyWarpSelected(pool,subject,true),null)
 const run=(await db.query('SELECT private_state FROM sheet_abyss_authoritative_runs WHERE id=$1',[runId])).rows[0].private_state
 const s=run.simulation
 if(!s.encounter)enableEncounters(s)
 Object.assign(s,{loot:23,tick:420})
 run.startedAt=now-7000
 Object.assign(s.encounter,{phase:'choice',cleared:1,nextStage:2,until:1200})
 await db.query('UPDATE sheet_abyss_authoritative_runs SET private_state=$1::jsonb WHERE id=$2',[JSON.stringify(run),runId])
 const input=(extra={})=>{now+=100;return send({action:'input',runId,sequence:++seq,input:{...NEUTRAL_INPUT,...extra}})}
 await input({use:'continue'})
 let before=await input()
 assert.equal(before.stage,2)
 const planet=(op,data={})=>send({action:'planet',runId,op,stage:2,...data})
 await send({action:'planet',runId,op:'raceStart',stage:2},409)
 for(let i=0;i<60&&!touchingGate(before);i++)before=await input({target:{x:530,y:800}})
 assert(touchingGate(before))
 const grid=await planet('raceStart')
 assert.equal(grid.rules,RACE_RULES);assert(Number.isInteger(grid.layout))
 await send({action:'input',runId,sequence:seq+1,input:NEUTRAL_INPUT},409)
 const game=rollingGrid(race(0,1,'Quick Race',1,[[2,'blue']]),2,grid.layout)
 for(let n=1;!game.cars[0].done&&n<=80;n++){
  let drive=''
  for(let i=0;i<240&&!game.cars[0].done;i++){
   const word=packDrive(bot(game,game.cars[0]))
   drive+=word
   tick(game,[unpackDrive(word)])
  }
  now+=4000
  await planet('raceInput',{seq:n,drive,rules:RACE_RULES})
 }
 const {space,finished,rank}=await planet('raceFinish',{rules:RACE_RULES})
 assert(finished)
 assert.equal(space.quota.done,Math.floor([0,.9,.75,.6,.45,.3,.15][rank]*space.quota.of))
 assert.equal(space.tick,before.tick)
 assert.equal(space.loot,23)
 await input({use:'charger'})
 const protectedFlight=await input({extract:true})
 assert.equal(protectedFlight.chargers,2)
 assert.equal(protectedFlight.shieldHits,2)
 let state
 for(let n=0;n<35&&state?.status!=='extracted';n++)state=await input()
 assert.equal(state.status,'extracted')
 assert.equal((await input()).status,'extracted')
 const saved=(await db.query('SELECT progression FROM sheet_abyss_profiles WHERE subject=$1',[subject])).rows[0].progression
 assert.equal(saved.shards,43)
 assert.equal(saved.chargers,2)
 assert.equal(saved.hulls['2-blue'].stage,2)
})
