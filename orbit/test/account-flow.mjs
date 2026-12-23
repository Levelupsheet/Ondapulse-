// Loopback QA only. No connection strings or credentials. The two stores
// are intentionally independent to reproduce a lost cross-database reply.
import {PGlite} from '@electric-sql/pglite'
import {randomUUID} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {hull,repairSelected,buyWarpSelected,launch} from '../../server/abyss-progress.js'
import {respinOperation} from '../../server/abyss-respin.js'
const account=new PGlite(),points=new PGlite()
const pool={connect:async()=>({query:account.query.bind(account),release(){}})}
const sql=path=>readFile(new URL('../../'+path,import.meta.url),'utf8')
const id='local-fixture',subject='google:'+id,ship={shipNum:1,color:'blue'}
async function readProfile(){
 return (await account.query('select progression from sheet_abyss_profiles where subject=$1',[subject])).rows[0].progression
}
async function balance(){
 return Number((await points.query('select universe.abyss_balance($1) as n',[id])).rows[0].n)
}
async function grant(n){
 const args=[id,randomUUID(),n]
 for(let i=0;i<2;i++)await points.query('select universe.credit_abyss_flight($1,$2,$3)',args)
}
try{
 await account.exec(await sql('server/schema.sql'))
 for(const name of ['001-identity-points','003-identity-resolver','004-abyss-rewards','006-abyss-respin','012-abyss-boosted-roll']){
  await points.exec(await sql('universe/migrations/'+name+'.sql'))
 }
 await account.query("insert into sheet_identity_profiles(subject,email,display_name) values ($1,'qa@example.invalid','Pilot')",[subject])
 const state={shards:9343,hulls:{'1-blue':{xp:16900,damage:2,stage:3,saved:true,repairs:0,gear:2}}}
 await account.query("insert into sheet_abyss_profiles(subject,ship_number,color,progression) values($1,1,'blue',$2::jsonb)",[subject,JSON.stringify(state)])
 const quote=hull(state,ship).cost
 assert.equal(quote,22)
 assert(await repairSelected(pool,subject,ship))
 assert.equal(await repairSelected(pool,subject,ship),false)
 for(let i=1;i<=3;i++)assert.deepEqual(await buyWarpSelected(pool,subject),{shards:9343-quote-30*i,warps:i,chargers:0})
 assert.equal(await buyWarpSelected(pool,subject),null)
 const copy=await readProfile()
 assert.equal(launch(copy,ship,true).stage,1)
 assert.equal(hull(copy,ship).xp,16900)
 assert.equal(copy.shards,9231)
 await grant(49)
 const failed=randomUUID()
 for(let i=0;i<2;i++)assert.equal((await respinOperation(pool,points,subject,failed)).status,402)
 assert.equal(await balance(),49)
 await grant(110)
 const first=randomUUID()
 const broken={async query(...args){await points.query(...args);throw Error('Deliberate lost acknowledgement')}}
 assert.equal((await respinOperation(pool,broken,subject,first)).status,503)
 assert.equal(await balance(),109)
 for(let i=0;i<2;i++)assert.equal((await respinOperation(pool,points,subject,first)).data.ownedShips.length,2)
 assert.equal(await balance(),109)
 assert.equal((await respinOperation(pool,points,subject,randomUUID())).data.ownedShips.length,3)
 assert.equal(await balance(),59)
 const replace=randomUUID()
 assert.equal((await respinOperation(pool,points,subject,replace)).status,409)
 assert.equal(await balance(),59)
 const result=await respinOperation(pool,points,subject,replace,ship)
 assert.equal(result.status,200)
 assert.equal(result.data.ownedShips.length,3)
 assert.equal(await balance(),9)
 const saved=await readProfile()
 assert.equal(saved.retired['1-blue'].xp,16900)
 assert.equal(saved.retired['1-blue'].stage,3)
 assert.equal(saved.shards,9231)
 console.log('Two isolated SQL stores passed. 22-shard repair, 3 warps, 3 charges, 2 unique grants, 9 SP and 9231 shards remaining.')
}finally{
 await account.close()
 await points.close()
}
