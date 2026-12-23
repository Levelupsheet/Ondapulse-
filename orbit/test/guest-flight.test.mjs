import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {guestOperation} from '../../server/abyss-guest.js'
import {launch,upgradeSelected} from '../../server/abyss-progress.js'
import {NEUTRAL_INPUT} from '../../server/abyss-simulation.js'

test('three rolls survive reload, extraction transfers once and crafting spends parts once',async t=>{
 const db=new PGlite()
 t.after(()=>db.close())
 await db.exec(await readFile(new URL('../../server/schema.sql',import.meta.url),'utf8'))
 await db.query("INSERT INTO sheet_identity_profiles(subject,email,display_name) VALUES('pilot','r@example.invalid','Pilot')")
 const pool={connect:async()=>({release(){},query:(sql,args)=>db.query(sql,args)})}
 const ship={shipNum:2,color:'green'}
 const send=(action,subject)=>guestOperation(pool,'guest',action,()=>ship,subject)
 let last
 for(let i=1;i<=3;i++){
  const result=(await send({action:'roll'})).data
  assert.equal(result.rolls,i)
  assert.notDeepEqual(result.ship,last)
  assert.equal(result.ship.color,'green')
  last=result.ship
 }
 assert.equal((await send({action:'profile'})).data.rolls,3)
 assert.equal((await send({action:'roll'})).status,409)
 const {runId}= (await send({action:'start',requestId:randomUUID()})).data
 const {state}= (await db.query('SELECT state FROM sheet_abyss_guests')).rows[0]
 state.progress.artifacts={'kestrel-9-v1-0':2}
 const r=state.run
 Object.assign(r.simulation,{loot:55,score:122,tick:520,extract:341})
 r.startedAt=Date.now()-9000;r.lastAt=Date.now()-300
 await db.query('UPDATE sheet_abyss_guests SET state=$1::jsonb',[JSON.stringify(state)])
 const input={action:'input',runId,sequence:1,input:NEUTRAL_INPUT}
 assert.equal((await send(input)).data.status,'extracted')
 await send(input)
 assert.equal((await send(null,'pilot')).data.imported,true)
 assert.equal((await send(null,'pilot')).data.imported,false)
 const read=async()=>(await db.query('SELECT progression FROM sheet_abyss_profiles')).rows[0].progression
 const p=await read()
 assert.equal(p.guestBest,122);assert.equal(p.guestFlights,1);assert.equal(p.shards,55)
 assert.equal((await upgradeSelected(pool,'pilot','blaster',0)).workshop.parts,1)
 assert.equal(await upgradeSelected(pool,'pilot','blaster',0),null)
 const after=await read()
 assert.equal(after.shards,30);assert.equal(launch(after,ship).blaster,1)
})
