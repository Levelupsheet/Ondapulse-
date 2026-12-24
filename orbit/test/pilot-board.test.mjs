// The public standings query on a real PostgreSQL engine with the production schema.
// Master directive V1.9 sections 9 (W-11, W-12) and 10: ranking, ties, exclusions, personal rank, privacy.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {pilotBoard} from '../../server/pilot-board.js'

test('standings on real PostgreSQL: ties, exclusions, own rank outside the top ten, nothing private',async t=>{
 const db=new PGlite()
 t.after(async()=>{await db.close()})
 await db.exec(await readFile(new URL('../../server/schema.sql',import.meta.url),'utf8'))
 const pool={query:(q,p)=>db.query(q,p)}
 assert.deepEqual(await pilotBoard(pool,null),{days:[],scores:[],awards:[{days:1,name:'First light',earned:false},{days:3,name:'Pathfinder',earned:false},{days:7,name:'Starfarer',earned:false}],me:null})
 const who=n=>'google:'+String(1000+n)
 for(let n=1;n<=14;n++)await db.query('INSERT INTO sheet_identity_profiles(subject,email,display_name) VALUES ($1,$2,$3)',[who(n),'p'+n+'@example.test',n===1||n===2?'Kai 星':n===3?'p3@example.test':n===4?who(n):'Flyer '+n])
 await db.query("INSERT INTO sheet_identity_profiles(subject,email,display_name) VALUES ('service:bot','bot@example.test','Bot')")
 await db.query("INSERT INTO sheet_community_exclusions(subject,reason) VALUES ($1,'test')",[who(14)])
 const day=(n,app,back)=>db.query("INSERT INTO sheet_community_activity(subject,app,activity_day) VALUES ($1,$2,(now() AT TIME ZONE 'UTC')::date-$3::int) ON CONFLICT DO NOTHING",[who(n),app,back])
 // Pilots 1 and 2 tie on 7 days. The same day in two apps counts once. Pilot 13 has one day. Pilot 14 is excluded.
 for(let d=0;d<7;d++){await day(1,'portal',d);await day(2,'abyss',d);await day(2,'portal',d)}
 for(let n=3;n<=12;n++)for(let d=0;d<3;d++)await day(n,'abyss',d)
 await day(13,'portal',0);for(let d=0;d<9;d++)await day(14,'abyss',d)
 await day(12,'onda',20) // another product's activity does not count here
 let id=0
 const run=(n,status,score)=>db.query("INSERT INTO sheet_abyss_authoritative_runs(id,subject,session_hash,rules_version,status,private_state,server_score,server_stage,finished_at) VALUES ($1,$2,'h','v',$3,'{}',$4,$5,$6)",
  ['00000000-0000-4000-8000-'+String(++id).padStart(12,'0'),who(n),status,score,score===null?null:1,score===null?null:new Date()])
 await run(1,'death',500);await run(1,'completed',900);await run(2,'timeout',900);await run(3,'active',null);await run(13,'death',40);await run(14,'completed',99999)
 // The signed-out board is cached for 30 s; a signed-in request is always fresh.
 assert.equal((await pilotBoard(pool,null)).days.length,0)
 const pub=await pilotBoard(pool,null,Date.now()+31000)
 assert.deepEqual(pub.days.slice(0,3).map(r=>[r.rank,r.value]),[[1,7],[1,7],[2,3]])
 assert.equal(pub.days.length,10)
 assert.deepEqual(pub.scores.map(r=>[r.rank,r.value]),[[1,900],[1,900],[2,40]])
 assert.equal(pub.me,null);assert.ok(pub.days.every(r=>!r.mine))
 assert.deepEqual(pub.scores.map(r=>r.pilot),['Kai 星','Kai 星','Flyer 13'],'one best per account, even with matching display names')
 assert.deepEqual(pub.days.slice(2,4).map(r=>r.pilot),['Pilot 003','Pilot 004'])
 assert.equal(pub.days[0].pilot,pub.scores[0].pilot)
 assert.doesNotMatch(JSON.stringify(pub),/google:|example\.test|Flyer 14|99999/)
 const mine=await pilotBoard(pool,who(13))
 assert.deepEqual(mine.me,{days:1,dayRank:3,score:40,scoreRank:2})
 assert.deepEqual(mine.awards.map(a=>a.earned),[true,false,false])
 assert.equal(mine.days.filter(r=>r.mine).length,0,'outside the top ten by days')
 assert.equal(mine.scores.filter(r=>r.mine).length,1)
 assert.deepEqual((await pilotBoard(pool,who(1))).awards.map(a=>a.earned),[true,true,true])
 // An excluded account sees the board but has no rank and no awards from it.
 const out=await pilotBoard(pool,who(14))
 assert.deepEqual(out.me,{days:0,dayRank:null,score:0,scoreRank:null})
})
