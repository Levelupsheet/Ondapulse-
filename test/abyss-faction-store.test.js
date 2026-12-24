import test from 'node:test'
import assert from 'node:assert/strict'
import {factionsEnabled,factionsReady,factionBoard,joinFaction,membership,settleContribution,stowGround,stowFlight,depositLoot} from '../server/abyss-faction-store.js'
import {FACTIONS,cumulativeFor} from '../server/abyss-faction.js'

// An in-memory stand-in for the two faction tables and the profile row.
function store(){
 const profiles=new Map(),totals=new Map(),ledger=new Map(),names=new Map(),excluded=new Set(),tables={ok:true}
 const db={release(){},async query(sql,a=[]){
  if(['BEGIN','COMMIT','ROLLBACK'].includes(sql))return {rows:[]}
  if(sql.startsWith('SELECT progression FROM sheet_abyss_profiles'))return {rows:profiles.has(a[0])?[{progression:structuredClone(profiles.get(a[0]))}]:[]}
  if(sql.startsWith('UPDATE sheet_abyss_profiles SET progression')){profiles.set(a[0],JSON.parse(a[1]));return {rows:[],rowCount:1}}
  if(sql.startsWith('SELECT faction,fxp'))return {rows:[...totals].map(([faction,fxp])=>({faction,fxp:String(fxp)}))}
  if(sql.startsWith('SELECT l.faction,sum(l.fxp)')){
   const sums=new Map()
   for(const a of ledger.values()){const k=a[1]+'|'+a[2],v=sums.get(k)||{faction:a[2],fxp:0,crystals:0,display_name:names.get(a[1])??null,subject:a[1]};v.fxp+=a[6];v.crystals+=a[5];sums.set(k,v)}
   return {rows:[...sums.values()].filter(r=>!excluded.has(r.subject)).sort((a,b)=>b.fxp-a.fxp||a.subject.localeCompare(b.subject)).slice(0,10).map(r=>({...r,fxp:String(r.fxp),crystals:String(r.crystals)}))}
  }
  if(sql.startsWith("SELECT to_regclass"))return {rows:[{ok:tables.ok}]}
  if(sql.startsWith('INSERT INTO sheet_abyss_faction_ledger')){if(ledger.has(a[0]))return {rows:[],rowCount:0};ledger.set(a[0],a);return {rows:[],rowCount:1}}
  if(sql.startsWith('INSERT INTO sheet_abyss_faction_totals')){totals.set(a[0],(totals.get(a[0])||0)+a[1]);return {rows:[{fxp:String(totals.get(a[0]))}]}}
  throw Error('Unexpected SQL '+sql)
 }}
 return {db,pool:{connect:async()=>db,query:db.query},profiles,totals,ledger,names,excluded,tables}
}
test('two factions, original names, on unless the owner switches them off',()=>{
 assert.deepEqual(FACTIONS.map(f=>f.id),['concord','dominion'])
 assert.equal(factionsEnabled({}),true);assert.equal(factionsEnabled({ABYSS_FACTIONS_V1:'1'}),true)
 assert.equal(factionsEnabled({ABYSS_FACTIONS_V1:'0'}),false)
})
test('factions stay closed on a database without both tables, and reopen without a restart',async()=>{
 const {pool,tables}=store()
 tables.ok=false
 assert.equal(await factionsReady(pool,{},1000),false)
 tables.ok=true
 assert.equal(await factionsReady(pool,{},30000),false,'a recent no is remembered for a minute')
 assert.equal(await factionsReady(pool,{},70000),true)
 tables.ok=false
 assert.equal(await factionsReady(pool,{},9e9),true,'a yes is remembered: tables are never dropped')
 assert.equal(await factionsReady(pool,{ABYSS_FACTIONS_V1:'0'},9e9),false)
 const broken={query:async()=>{throw Error('down')}}
 assert.equal(await factionsReady(broken,{},1),false)
})
test('a pilot joins once; the same choice repeats safely and the other side is refused',async()=>{
 const {pool,profiles}=store()
 assert.equal((await joinFaction(pool,'google:a','concord')).status,409,'no ship yet')
 profiles.set('google:a',null)
 assert.equal((await joinFaction(pool,'google:a','horde')).status,400)
 const joined=await joinFaction(pool,'google:a','dominion')
 assert.equal(joined.status,200);assert.equal(joined.data.faction.name,'The Dominion');assert.equal(joined.data.faction.contributed,0)
 const at=profiles.get('google:a').faction.at
 assert.equal((await joinFaction(pool,'google:a','dominion')).status,200)
 assert.equal(profiles.get('google:a').faction.at,at,'a repeat does not rewrite the membership')
 assert.equal((await joinFaction(pool,'google:a','concord')).status,409)
 assert.equal(profiles.get('google:a').faction.id,'dominion')
 assert.deepEqual(profiles.get('google:a').hulls,{},'a profile with no progress gets an empty one, nothing else')
})
test('an extracted crystal is credited once, to the pilot\'s faction, at the server\'s weight',async()=>{
 const {db,totals,ledger}=store()
 const p={shards:1,hulls:{},faction:{id:'concord',at:1,fxp:0}}
 const receipt={id:'run-1/9',shards:1,items:[],at:1766500000000}
 const credit=await settleContribution(db,'google:a',p,receipt,9)
 assert.deepEqual(credit,{id:'concord',fxp:60,contributed:60,level:1,levels:0,types:[]})
 assert.equal(await settleContribution(db,'google:a',p,receipt,9),null,'a replay credits nothing')
 assert.equal(totals.get('concord'),60);assert.equal(p.faction.fxp,60);assert.equal(ledger.size,1)
 assert.equal(await settleContribution(db,'google:a',p,{...receipt,id:'run-1/10',shards:0},10),null,'no crystal, no credit')
 assert.equal(await settleContribution(db,'google:b',{shards:0,hulls:{}},receipt,9),null,'no faction, no credit')
 assert.equal(ledger.size,1)
 const q={shards:0,hulls:{},faction:{id:'dominion',at:1}}
 await settleContribution(db,'google:b',q,receipt,9)
 assert.equal(totals.get('dominion'),60,'another pilot on the same receipt id is a separate line')
})
test('a gain that crosses levels and a civilization type reports them once',async()=>{
 const {db,totals}=store()
 totals.set('concord',cumulativeFor(5)-10)
 const p={shards:0,hulls:{},faction:{id:'concord',at:1,fxp:0}}
 const credit=await settleContribution(db,'google:a',p,{id:'run-2/5',shards:1,at:5},5)
 assert.equal(credit.fxp,25);assert.equal(credit.level,5);assert.equal(credit.levels,1);assert.deepEqual(credit.types,[1])
})
test('the board lists both factions, ranked, with zero for an empty side',async()=>{
 const {db,totals}=store()
 totals.set('dominion',260)
 const b=await factionBoard(db)
 assert.deepEqual(b.standings.map(r=>[r.id,r.rank,r.total,r.level]),[['dominion',1,260,3],['concord',2,0,1]])
 assert.equal(b.standings[0].name,'The Dominion');assert.equal(b.factions.length,2)
 assert.equal(membership({}),null);assert.equal(membership({faction:{id:'gone'}}),null)
})

test('boss loot waits in the vault and is priced by the server when it is stowed',()=>{
 const p={shards:0,hulls:{}}
 assert.deepEqual(stowGround(p,{id:'run-1/9',shards:1,at:5},9),{crystals:1,fxp:60})
 assert.equal(stowGround(p,{id:'run-1/9',shards:1,at:5},9),null,'the same visit is never stowed twice')
 assert.equal(stowGround(p,{id:'run-1/10',shards:0,at:6},10),null,'no crystal, nothing stowed')
 const run={runId:'run-2',loaner:false,simulation:{status:'extracted',stage:8,bossCargo:7,bossesDown:2}}
 assert.deepEqual(stowFlight(p,run,7),{crystals:7,fxp:2*5+5*1})
 assert.equal(stowFlight(p,run,7),null)
 assert.equal(stowFlight(p,{...run,runId:'run-3',simulation:{...run.simulation,status:'death'}},8),null,'only an extraction secures boss shards')
 assert.equal(stowFlight(p,{...run,runId:'run-4',loaner:true},8),null,'loaners collect shards only')
 assert.equal(stowFlight(p,{...run,runId:'run-5',simulation:{status:'extracted',stage:1,bossCargo:0,bossesDown:0}},8),null)
 assert.deepEqual(p.vault.map(v=>[v.key,v.crystals,v.fxp]),[['ground:run-1/9',1,60],['spaceMajor:run-2',2,10],['spaceMini:run-2',5,5]])
})
test('a deposit credits the whole vault once, to the pilot\'s own faction, and empties it',async()=>{
 const {pool,profiles,totals,ledger,names}=store()
 names.set('google:a','Ada Vance')
 assert.equal((await depositLoot(pool,'google:a')).status,409,'no ship yet')
 const p={shards:12,hulls:{}}
 stowGround(p,{id:'run-1/9',shards:1,at:1766500000000},9)
 stowFlight(p,{runId:'run-2',simulation:{status:'extracted',stage:3,bossCargo:3,bossesDown:0}},1766500001000)
 profiles.set('google:a',p)
 const early=await depositLoot(pool,'google:a')
 assert.equal(early.status,409);assert.match(early.data.error,/Choose a faction/)
 assert.equal(profiles.get('google:a').vault.length,2,'loot is kept until the pilot has a faction')
 assert.equal((await joinFaction(pool,'google:a','concord')).data.vault.fxp,63)
 const done=await depositLoot(pool,'google:a')
 assert.equal(done.status,200)
 assert.deepEqual(done.data.deposited,{crystals:4,fxp:63,levels:0,types:[]})
 assert.equal(done.data.faction.contributed,63);assert.deepEqual(done.data.vault,{lines:0,crystals:0,fxp:0})
 assert.equal(done.data.standing.total,63);assert.equal(done.data.standing.id,'concord');assert.equal(done.data.shards,12)
 assert.equal(totals.get('concord'),63);assert.equal(ledger.size,2)
 assert.ok([...ledger.keys()].every(k=>k.endsWith(':google:a')))
 const again=await depositLoot(pool,'google:a')
 assert.deepEqual(again.data.deposited,{crystals:0,fxp:0,levels:0,types:[]},'an empty vault deposits nothing')
 assert.equal(totals.get('concord'),63)
 // A lost reply: the same lines come back in the vault, the ledger refuses them.
 profiles.get('google:a').vault=[{key:'ground:run-1/9',kind:'ground',stage:9,crystals:1,fxp:60,at:1}]
 const replay=await depositLoot(pool,'google:a')
 assert.equal(replay.data.deposited.fxp,0);assert.equal(totals.get('concord'),63);assert.equal(profiles.get('google:a').faction.fxp,63)
 // Forged or damaged lines are ignored and cleared, never credited.
 profiles.get('google:a').vault=[{key:'x',kind:'ground',stage:1,crystals:1,fxp:-5},{key:'',fxp:5,crystals:1,stage:1},null,{key:'y',kind:'ground',stage:1,crystals:1.5,fxp:10}]
 assert.equal((await depositLoot(pool,'google:a')).data.deposited.fxp,0);assert.equal(profiles.get('google:a').vault.length,0)
})
test('a deposit that crosses levels reports them, and the board names its top contributors',async()=>{
 const {pool,db,profiles,totals,names,excluded}=store()
 totals.set('dominion',cumulativeFor(5)-10)
 names.set('google:a','Ada Vance');names.set('google:b','b@example.com');names.set('google:c','Cy')
 for(const [id,fxpStage] of [['google:a',9],['google:b',5],['google:c',1]]){
  const p={shards:0,hulls:{},faction:{id:id==='google:c'?'concord':'dominion',at:1,fxp:0}}
  stowGround(p,{id:'run-'+id+'/'+fxpStage,shards:1,at:5},fxpStage)
  profiles.set(id,p)
 }
 const a=await depositLoot(pool,'google:a')
 assert.equal(a.data.deposited.fxp,60);assert.equal(a.data.deposited.levels,1);assert.deepEqual(a.data.deposited.types,[1])
 await depositLoot(pool,'google:b');await depositLoot(pool,'google:c')
 const b=await factionBoard(db)
 assert.deepEqual(b.pilots.map(r=>[r.rank,r.pilot,r.faction,r.value,r.crystals]),[[1,'Ada Vance','dominion',60,1],[2,'Pilot 002','dominion',25,1],[3,'Cy','concord',10,1]])
 excluded.add('google:a')
 assert.deepEqual((await factionBoard(db)).pilots.map(r=>r.pilot),['Pilot 001','Cy'])
})
