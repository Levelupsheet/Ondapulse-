import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'
import {factionsReady,joinFaction,depositLoot,factionBoard,stowGround,stowFlight} from '../../server/abyss-faction-store.js'
import {cumulativeFor} from '../../server/abyss-faction.js'

// The faction tables exactly as the release applies them.
const schema=readFileSync(new URL('../../server/schema.sql',import.meta.url),'utf8')
const ddl=schema.slice(schema.indexOf('CREATE TABLE IF NOT EXISTS sheet_abyss_faction_totals'))
 .replace(/^--.*$/gm,'').split(';').map(s=>s.trim()).filter(s=>/^CREATE (TABLE|INDEX) IF NOT EXISTS sheet_abyss_faction_/.test(s)).join(';\n')+';'

test('real PostgreSQL · join, stow, deposit once, standings and top contributors',async t=>{
 const db=new PGlite()
 t.after(async()=>{await db.close()})
 const pool={query:(sql,a)=>db.query(sql,a),connect:async()=>({release(){},query:(sql,a)=>db.query(sql,a)})}
 await db.exec(`
 CREATE TABLE sheet_identity_profiles(subject text primary key,display_name text);
 CREATE TABLE sheet_community_exclusions(subject text primary key);
 CREATE TABLE sheet_abyss_profiles(subject text primary key,progression jsonb);
 INSERT INTO sheet_identity_profiles VALUES ('google:a','Ada Vance'),('google:b','Bo'),('google:c','c@example.com');`)
 // A host that has not applied this release's schema: closed, and no request fails.
 assert.equal(await factionsReady(pool,{},1000),false)
 assert.equal((ddl.match(/CREATE TABLE/g)||[]).length,2,'both faction tables come from schema.sql')
 await db.exec(ddl);await db.exec(ddl) // additive: applying it twice changes nothing
 assert.equal(await factionsReady(pool,{},120000),true)
 assert.equal(await factionsReady(pool,{ABYSS_FACTIONS_V1:'0'},120000),false)

 const save=(subject,p)=>db.query('INSERT INTO sheet_abyss_profiles VALUES($1,$2::jsonb) ON CONFLICT(subject) DO UPDATE SET progression=EXCLUDED.progression',[subject,JSON.stringify(p)])
 const read=async subject=>(await db.query('SELECT progression FROM sheet_abyss_profiles WHERE subject=$1',[subject])).rows[0].progression
 const a={shards:40,hulls:{'1-blue':{xp:10}}}
 assert.deepEqual(stowGround(a,{id:'11111111-1111-4111-8111-111111111111/5',shards:1,at:1766500000000},5),{crystals:1,fxp:25})
 assert.deepEqual(stowFlight(a,{runId:'22222222-2222-4222-8222-222222222222',simulation:{status:'extracted',stage:6,bossCargo:6,bossesDown:1}},1766500005000),{crystals:6,fxp:10})
 await save('google:a',a)
 assert.equal((await depositLoot(pool,'google:a')).status,409,'a faction comes first; the loot waits')
 assert.equal((await read('google:a')).vault.length,3)
 const joined=await joinFaction(pool,'google:a','concord')
 assert.equal(joined.status,200);assert.deepEqual(joined.data.vault,{lines:3,crystals:7,fxp:35})

 const done=await depositLoot(pool,'google:a')
 assert.equal(done.status,200)
 assert.deepEqual(done.data.deposited,{crystals:7,fxp:35,levels:0,types:[]})
 assert.equal(done.data.standing.total,35);assert.equal(done.data.standing.level,1);assert.equal(done.data.faction.contributed,35)
 const after=await read('google:a')
 assert.deepEqual(after.vault,[]);assert.equal(after.shards,40,'depositing never spends shards');assert.equal(after.faction.fxp,35)
 assert.deepEqual(after.hulls,a.hulls)
 const ledger=(await db.query('SELECT settlement_key,subject,faction,kind,stage,crystals,fxp,rules_version FROM sheet_abyss_faction_ledger ORDER BY fxp DESC')).rows
 assert.deepEqual(ledger.map(r=>[r.kind,r.stage,r.crystals,r.fxp,r.faction]),[['ground',5,1,25,'concord'],['spaceMajor',6,1,5,'concord'],['spaceMini',6,5,5,'concord']])
 assert.ok(ledger.every(r=>r.settlement_key.endsWith(':google:a')&&r.rules_version===1))
 // Same loot again (a restored vault, a repeated request): the ledger keys refuse it.
 await save('google:a',{...after,vault:a.vault})
 const replay=await depositLoot(pool,'google:a')
 assert.equal(replay.data.deposited.fxp,0);assert.equal(replay.data.standing.total,35);assert.equal((await read('google:a')).faction.fxp,35)

 // Two more pilots, one on each side; a deposit that crosses a civilization type.
 await db.query("UPDATE sheet_abyss_faction_totals SET fxp=$1 WHERE faction='concord'",[cumulativeFor(5)-20])
 for(const [subject,faction,stage] of [['google:b','concord',9],['google:c','dominion',13]]){
  const p={shards:0,hulls:{}}
  stowGround(p,{id:subject+'/'+stage,shards:1,at:1766500009000},stage)
  await save(subject,p)
  assert.equal((await joinFaction(pool,subject,faction)).status,200)
 }
 const b=await depositLoot(pool,'google:b')
 assert.equal(b.data.deposited.fxp,60);assert.equal(b.data.deposited.levels,1);assert.deepEqual(b.data.deposited.types,[1])
 // Both at once: every deposit lands, none is lost or doubled.
 const c=await Promise.all([depositLoot(pool,'google:c'),depositLoot(pool,'google:c')])
 assert.deepEqual(c.map(r=>r.data.deposited.fxp).sort((x,y)=>x-y),[0,150])

 const board=await factionBoard(pool)
 assert.deepEqual(board.standings.map(r=>[r.id,r.rank,r.total]),[['concord',1,cumulativeFor(5)+40],['dominion',2,150]])
 assert.deepEqual(board.pilots.map(r=>[r.rank,r.pilot,r.faction,r.value,r.crystals]),
  [[1,'Pilot 001','dominion',150,1],[2,'Bo','concord',60,1],[3,'Ada Vance','concord',35,7]])
 assert.ok(!JSON.stringify(board).includes('google:')&&!JSON.stringify(board).includes('@'),'no account data on the public board')
 await db.query("INSERT INTO sheet_community_exclusions VALUES ('google:c')")
 assert.deepEqual((await factionBoard(pool)).pilots.map(r=>r.pilot),['Bo','Ada Vance'])
 assert.equal((await joinFaction(pool,'google:a','dominion')).status,409,'the choice is permanent')
})
