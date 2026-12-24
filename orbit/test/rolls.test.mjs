import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {recoverRespin,replaceDestroyed,respinOperation,respinsReady} from '../../server/abyss-respin.js'

test('50 SP receipt, failed acknowledgement, insufficient balance, flight lock and one free replacement per wreck',async t=>{
 const db=new PGlite()
 t.after(()=>db.close())
 for(const file of ['001-identity-points','003-identity-resolver','006-abyss-respin','012-abyss-boosted-roll']){
  await db.exec(await readFile(new URL('../../universe/migrations/'+file+'.sql',import.meta.url),'utf8'))
 }
 await db.exec(`
 SELECT universe.post_points(universe.resolve_google('test','abyss'),'earned',81,'abyss','practice','credit-1');
 SELECT universe.post_points(universe.resolve_google('test','abyss'),'promotional',19,'abyss','practice','credit-2');
 CREATE TABLE sheet_identity_profiles(subject text primary key);
 CREATE TABLE sheet_abyss_profiles(subject text primary key,ship_number int,color text,progression jsonb,updated_at timestamptz);
 CREATE TABLE sheet_abyss_owned_ships(subject text,ship_number int,color text,primary key(subject,ship_number,color));
 CREATE TABLE sheet_abyss_authoritative_runs(id int,subject text,status text,updated_at timestamptz default now(),finished_at timestamptz,private_state jsonb default '{}');
 CREATE TABLE sheet_abyss_respin_orders(request_id uuid primary key,subject text,ship_number int,color text,remove_ship_number int,remove_color text,status text default 'pending');
 INSERT INTO sheet_identity_profiles VALUES ('google:test');
 INSERT INTO sheet_abyss_profiles VALUES ('google:test',1,'blue','{"shards":416,"hulls":{"1-blue":{"xp":3000,"disabled":true,"destroyed":true}}}');
 INSERT INTO sheet_abyss_owned_ships VALUES ('google:test',1,'blue');
 `)
 const subject='google:test',wrong={shipNum:1,color:'green'},old={shipNum:1,color:'blue'}
 const query=db.query.bind(db),pool={query,connect:async()=>({query,release(){}})}
 const balance=async()=>Number((await query('SELECT sum(delta) AS n FROM universe.points_entries')).rows[0].n)
 const start=()=>db.exec("INSERT INTO sheet_abyss_authoritative_runs(id,subject,status) VALUES(1,'google:test','active')")
 const stop=()=>db.exec('DELETE FROM sheet_abyss_authoritative_runs')
 const roll=()=>replaceDestroyed(pool,subject,old)
 assert.equal((await replaceDestroyed(pool,subject,wrong)).status,409)
 await start();assert.equal((await roll()).status,409)
 await db.exec(`UPDATE sheet_abyss_authoritative_runs SET updated_at=now()-interval '12 seconds',private_state='{"visit":{}}'`)
 assert.equal((await roll()).status,409)
 await db.exec("UPDATE sheet_abyss_authoritative_runs SET updated_at=now()-interval '91 seconds'")
 const free=await roll()
 assert.equal((await query('SELECT status FROM sheet_abyss_authoritative_runs')).rows[0].status,'abandoned')
 await stop()
 assert.equal(free.status,200);assert.equal((await roll()).status,409)
 assert.equal((await replaceDestroyed(pool,subject,free.data.ship)).status,409)
 const {progression}= (await query('SELECT progression FROM sheet_abyss_profiles')).rows[0]
 assert.equal(progression.shards,416);assert.equal(progression.retired['1-blue'].xp,3000)
 assert.deepEqual(progression.hulls,{});assert.equal(await balance(),100)
 let lost=true
 const ledger={query:async(...args)=>{
  const data=await query(...args)
  if(lost){lost=false;throw Error('receipt dropped')}
  return data
 }}
 const id=randomUUID(),retry=()=>respinOperation(pool,ledger,subject,id)
 assert.equal((await retry()).status,503);assert.equal(await balance(),50)
 await start();assert.equal((await retry()).status,409);await stop()
 assert.equal((await retry()).data.pointsBalance,50)
 assert.equal((await retry()).status,200);assert.equal(await balance(),50)
 const second=randomUUID()
 lost=true
 assert.equal((await respinOperation(pool,ledger,subject,second)).status,503)
 assert.equal(await balance(),0)
 const offline={query:async()=>{throw Error('offline')}}
 const pending=(await recoverRespin(pool,offline,subject)).data.pendingRespin
 assert.deepEqual(pending,{requestId:second,reason:'ledger-error'})
 const recovered=await respinOperation(pool,ledger,subject,pending.requestId)
 assert.equal(recovered.data.pointsBalance,0)
 const equipped=(await query('SELECT ship_number AS "shipNum", color FROM sheet_abyss_profiles')).rows[0]
 assert.deepEqual(equipped,recovered.data.ship)
 assert.equal(await recoverRespin(pool,ledger,subject),null)
 assert.equal((await respinOperation(pool,ledger,subject,randomUUID(),free.data.ship)).status,402)
 assert.equal(await balance(),0)
 assert.equal((await query('SELECT * FROM sheet_abyss_owned_ships')).rows.length,3)
})

test('the readiness check reads a real ledger: closed before migration 012, open after it',async t=>{
 const db=new PGlite()
 t.after(()=>db.close())
 const ledger={query:(sql,args)=>db.query(sql,args)}
 const quiet=console.error;console.error=()=>{}
 t.after(()=>{console.error=quiet})
 for(const file of ['001-identity-points','003-identity-resolver','006-abyss-respin'])
  await db.exec(await readFile(new URL('../../universe/migrations/'+file+'.sql',import.meta.url),'utf8'))
 // The ledger as it stood before the 50 SP roll existed: the older entry point only.
 assert.deepEqual({...await respinsReady(ledger,1000),at:0},{ready:false,why:'ledger-function-missing',at:0})
 await db.exec(await readFile(new URL('../../universe/migrations/012-abyss-boosted-roll.sql',import.meta.url),'utf8'))
 assert.equal((await respinsReady(ledger,70000)).ready,true)
})

