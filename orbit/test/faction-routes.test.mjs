import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash,randomBytes} from 'node:crypto'
import {Readable} from 'node:stream'
import {PGlite} from '@electric-sql/pglite'
import {sheetIdentity} from '../../server/sheet-id.js'
import {authorityOperation} from '../../server/abyss-authority-store.js'
import {startAuthority} from '../../server/abyss-authority.js'
import {RULES_VERSION,enableEncounters} from '../../server/abyss-simulation.js'

// The whole release schema, the real HTTP handler and a real SQL engine: what a pilot's
// hangar sends and receives for factions, from first sign-in to a deposit.
test('hangar routes on the release schema · faction choice, vault and deposit',async t=>{
 const db=new PGlite()
 t.after(async()=>{await db.close()})
 await db.exec(readFileSync(new URL('../../server/schema.sql',import.meta.url),'utf8'))
 const pool={query:(sql,a)=>db.query(sql,a),connect:async()=>({release(){},query:(sql,a)=>db.query(sql,a)})}
 const ledger={query:async sql=>{
  if(sql.includes('abyss_balance'))return {rows:[{balance:'120'}]}
  throw Error('Unexpected ledger call '+sql)
 }}
 const env={ONDAPULSE_PUBLIC_ORIGIN:'https://onda.sheethole.net',ABYSS_SP_EARNING:'1'}
 const handler=sheetIdentity(pool,{session:async()=>null},env,ledger)
 const token=randomBytes(32).toString('base64url'),digest=createHash('sha256').update(token).digest('base64url')
 await db.query("INSERT INTO sheet_identity_profiles(subject,email,display_name) VALUES ('google:777','p@example.test','Nova Reyes')")
 await db.query("INSERT INTO sheet_abyss_sessions VALUES ($1,'google:777',now()+interval '1 hour')",[digest])
 const call=async(path,method='GET',data,headers={})=>{
  const req=Readable.from(data?[Buffer.from(JSON.stringify(data))]:[])
  req.method=method;req.headers={authorization:'Bearer '+token,...headers,...(data?{'content-type':'application/json'}:{})}
  const res={writeHead(status,h){this.status=status;this.headers=h},end(body){this.body=body?JSON.parse(body):undefined}}
  await handler(req,res,new URL(path,env.ONDAPULSE_PUBLIC_ORIGIN));return res
 }
 const profile='/api/auth/sheet/abyss-profile',post=data=>call(profile,'POST',data)

 // Before the first ship: the standings are readable, but nothing can be joined or deposited.
 let me=(await call(profile)).body
 assert.equal(me.signedIn,true);assert.equal(me.faction,null);assert.deepEqual(me.vault,{lines:0,crystals:0,fxp:0})
 assert.deepEqual(me.factions.standings.map(r=>[r.id,r.total]),[['concord',0],['dominion',0]]);assert.deepEqual(me.factions.pilots,[])
 assert.equal((await post({action:'joinFaction',faction:'concord'})).status,409)
 assert.equal((await post({action:'depositLoot'})).status,409)
 assert.equal((await post({action:'depositLoot',fxp:9999})).status,400,'a deposit carries no amount')

 // A ship, then a verified flight that extracts with boss shards aboard.
 await db.query(`INSERT INTO sheet_abyss_profiles(subject,ship_number,color,progression) VALUES ('google:777',1,'blue','{"shards":10,"hulls":{}}')`)
 let now=5000
 const run=startAuthority(now,1234,'blue',3,1,0)
 run.ship={shipNum:1,color:'blue'};run.loaner=false;run.requestId='00000000-0000-4000-8000-000000000001'
 const s=run.simulation
 enableEncounters(s)
 // One guardian and one major already beaten on this flight; three seconds into the extraction warp.
 Object.assign(s,{loot:40,bossCargo:2,bossesDown:1,tick:900,extract:900-179})
 run.startedAt=now-Math.ceil(s.tick*1000/60);run.lastAt=now;run.sequence=1
 await db.query("INSERT INTO sheet_abyss_authoritative_runs(id,subject,session_hash,rules_version,status,private_state) VALUES ($1,'google:777',$2,$3,'active',$4::jsonb)",[run.runId,digest,RULES_VERSION,JSON.stringify(run)])
 const timed={query:pool.query,connect:async()=>({release(){},query:(sql,a)=>sql.startsWith('SELECT floor(')?{rows:[{ms:now}]}:db.query(sql,a)})}
 let state
 for(let seq=2;seq<40&&state?.status!=='extracted';seq++){
  now+=100
  const r=await authorityOperation(timed,'google:777',digest,{action:'input',runId:run.runId,sequence:seq,input:{dx:0,dy:0,fire:false,extract:true}},true)
  assert.equal(r.status,200,JSON.stringify(r.data));state=r.data
 }
 assert.equal(state.status,'extracted')
 assert.deepEqual(state.bossLoot,{crystals:2,fxp:6},'the report learns what was stowed: one major (5) and one guardian (1)')

 me=(await call(profile)).body
 assert.deepEqual(me.vault,{lines:2,crystals:2,fxp:6});assert.equal(me.shards,50,'the flight banked its 40 shards')
 const early=await post({action:'depositLoot'})
 assert.equal(early.status,409);assert.match(early.body.error,/Choose a faction/)

 assert.equal((await post({action:'joinFaction',faction:'horde'})).status,400)
 const joined=await post({action:'joinFaction',faction:'dominion'})
 assert.equal(joined.status,200);assert.equal(joined.body.faction.name,'The Dominion');assert.deepEqual(joined.body.vault,{lines:2,crystals:2,fxp:6})
 const done=await post({action:'depositLoot'})
 assert.equal(done.status,200);assert.deepEqual(done.body.deposited,{crystals:2,fxp:6,levels:0,types:[]})
 assert.equal(done.body.faction.contributed,6);assert.equal(done.body.standing.total,6);assert.equal(done.body.shards,50)
 assert.equal((await post({action:'depositLoot'})).body.deposited.fxp,0)

 me=(await call(profile)).body
 assert.equal(me.faction.id,'dominion');assert.equal(me.faction.contributed,6);assert.deepEqual(me.vault,{lines:0,crystals:0,fxp:0})
 assert.deepEqual(me.factions.standings.map(r=>[r.id,r.rank,r.total]),[['dominion',1,6],['concord',2,0]])

 // The public board: readable from the hub with no cookie, display names only.
 const board=await call('/api/auth/sheet/abyss-factions','GET',null,{authorization:'',origin:'https://www.sheethole.net'})
 assert.equal(board.status,200);assert.equal(board.headers['Access-Control-Allow-Origin'],'https://www.sheethole.net')
 assert.equal(board.headers['Access-Control-Allow-Credentials'],undefined)
 assert.deepEqual(board.body.pilots,[{rank:1,pilot:'Nova Reyes',faction:'dominion',value:6,crystals:2}])
 assert.ok(!JSON.stringify(board.body).includes('777'))

 // Switched off by the owner: every faction route closes and the hangar still loads.
 const off=sheetIdentity(pool,{session:async()=>null},{...env,ABYSS_FACTIONS_V1:'0'},ledger)
 const closed=async(path,method='GET',data)=>{
  const req=Readable.from(data?[Buffer.from(JSON.stringify(data))]:[])
  req.method=method;req.headers={authorization:'Bearer '+token,...(data?{'content-type':'application/json'}:{})}
  const res={writeHead(status){this.status=status},end(body){this.body=body?JSON.parse(body):undefined}}
  await off(req,res,new URL(path,env.ONDAPULSE_PUBLIC_ORIGIN));return res
 }
 assert.equal((await closed('/api/auth/sheet/abyss-factions')).status,404)
 assert.equal((await closed(profile,'POST',{action:'depositLoot'})).status,503)
 const plain=(await closed(profile)).body
 assert.equal(plain.signedIn,true);assert.equal('faction' in plain,false);assert.equal('vault' in plain,false)
})
