import test from 'node:test'
import assert from 'node:assert/strict'
import {factionsEnabled,factionBoard,joinFaction,membership,settleContribution} from '../server/abyss-faction-store.js'
import {FACTIONS,cumulativeFor} from '../server/abyss-faction.js'

// An in-memory stand-in for the two faction tables and the profile row.
function store(){
 const profiles=new Map(),totals=new Map(),ledger=new Map()
 const db={release(){},async query(sql,a=[]){
  if(['BEGIN','COMMIT','ROLLBACK'].includes(sql))return {rows:[]}
  if(sql.startsWith('SELECT progression FROM sheet_abyss_profiles'))return {rows:profiles.has(a[0])?[{progression:structuredClone(profiles.get(a[0]))}]:[]}
  if(sql.startsWith('UPDATE sheet_abyss_profiles SET progression')){profiles.set(a[0],JSON.parse(a[1]));return {rows:[],rowCount:1}}
  if(sql.startsWith('SELECT faction,fxp'))return {rows:[...totals].map(([faction,fxp])=>({faction,fxp:String(fxp)}))}
  if(sql.startsWith('INSERT INTO sheet_abyss_faction_ledger')){if(ledger.has(a[0]))return {rows:[],rowCount:0};ledger.set(a[0],a);return {rows:[],rowCount:1}}
  if(sql.startsWith('INSERT INTO sheet_abyss_faction_totals')){totals.set(a[0],(totals.get(a[0])||0)+a[1]);return {rows:[{fxp:String(totals.get(a[0]))}]}}
  throw Error('Unexpected SQL '+sql)
 }}
 return {db,pool:{connect:async()=>db,query:db.query},profiles,totals,ledger}
}
test('two factions, original names, off until the flag is set',()=>{
 assert.deepEqual(FACTIONS.map(f=>f.id),['concord','dominion'])
 assert.equal(factionsEnabled({}),false);assert.equal(factionsEnabled({ABYSS_FACTIONS_V1:'1'}),true)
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
