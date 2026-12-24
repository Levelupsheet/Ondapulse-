import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {memberLine,settleContribution,depositLoot,stowGround,stowFlight,joinFaction} from '../server/abyss-faction-store.js'
import {guestStep,transfer} from '../server/abyss-guest.js'
import {settle} from '../server/abyss-progress.js'

// Owner, 24 December 2026: "I do not want guest users to be able to contribute to faction XP."
// These tests state that rule so it cannot become false by accident.
function store(){
 const profiles=new Map(),totals=new Map(),ledger=new Map(),writes=[]
 const db={release(){},async query(sql,a=[]){
  if(['BEGIN','COMMIT','ROLLBACK'].includes(sql))return {rows:[]}
  if(sql.startsWith('SELECT subject FROM sheet_identity_profiles'))return {rows:[{subject:a[0]}]}
  if(sql.startsWith('SELECT ship_number,color,progression FROM sheet_abyss_profiles'))return {rows:profiles.has(a[0])?[{ship_number:1,color:'red',progression:structuredClone(profiles.get(a[0]))}]:[]}
  if(sql.startsWith('SELECT progression FROM sheet_abyss_profiles'))return {rows:profiles.has(a[0])?[{progression:structuredClone(profiles.get(a[0]))}]:[]}
  if(sql.startsWith('UPDATE sheet_abyss_profiles SET progression')){profiles.set(a[0],JSON.parse(a[1]));return {rows:[],rowCount:1}}
  if(sql.startsWith('INSERT INTO sheet_abyss_profiles')||sql.startsWith('INSERT INTO sheet_abyss_owned_ships')||sql.startsWith('DELETE FROM sheet_abyss_pending_rolls')){if(sql.startsWith('INSERT INTO sheet_abyss_profiles'))profiles.set(a[0],{shards:0,hulls:{}});return {rows:[],rowCount:1}}
  if(sql.startsWith('SELECT faction,fxp'))return {rows:[...totals].map(([faction,fxp])=>({faction,fxp:String(fxp)}))}
  if(sql.startsWith('INSERT INTO sheet_abyss_faction_ledger')){writes.push(a);if(ledger.has(a[0]))return {rows:[],rowCount:0};ledger.set(a[0],a);return {rows:[],rowCount:1}}
  if(sql.startsWith('INSERT INTO sheet_abyss_faction_totals')){totals.set(a[0],(totals.get(a[0])||0)+a[1]);return {rows:[{fxp:String(totals.get(a[0]))}]}}
  throw Error('Unexpected SQL '+sql)
 }}
 return {db,pool:{connect:async()=>db,query:db.query},profiles,totals,ledger,writes}
}
const receipt={id:'run-1/9',shards:1,items:[],at:1766500000000}

test('the one guard: only a signed-in pilot\'s own line, for the faction that pilot pledged to, is written',async()=>{
 const pledged={shards:0,hulls:{},faction:{id:'concord',at:1,fxp:0}}
 const line={key:'k',subject:'google:a',faction:'concord',kind:'ground',stage:9,crystals:1,fxp:60,rules:'v',at:1}
 assert.equal(memberLine(line,pledged),true)
 for(const subject of [null,undefined,'',0,{}])assert.equal(memberLine({...line,subject},pledged),false,'no subject: '+String(subject))
 assert.equal(memberLine(line,{shards:0,hulls:{}}),false,'no pledge')
 assert.equal(memberLine({...line,faction:'dominion'},pledged),false,'a line for the other side')
 assert.equal(memberLine({...line,faction:'guests'},{...pledged,faction:{id:'guests'}}),false,'an unknown faction')
 assert.equal(memberLine(line,{...pledged,guest:true}),false,'a guest record, even one carrying a faction')
 assert.equal(memberLine({...line,fxp:0},pledged),false)
 // No subject reaches the ledger through either settling function.
 const {db,pool,totals,ledger,writes,profiles}=store()
 for(const subject of [null,'',undefined])assert.equal(await settleContribution(db,subject,structuredClone(pledged),receipt,9),null)
 assert.equal(await settleContribution(db,'google:g',{...structuredClone(pledged),guest:true},receipt,9),null)
 profiles.set('',{...structuredClone(pledged),vault:[]});stowGround(profiles.get(''),receipt,9)
 await depositLoot(pool,'')
 assert.equal(ledger.size,0);assert.equal(totals.size,0);assert.equal(writes.length,0,'nothing was even attempted')
 const source=readFileSync(new URL('../server/abyss-faction-store.js',import.meta.url),'utf8')
 assert.equal(source.match(/INSERT INTO sheet_abyss_faction_(ledger|totals)/g).length,2,'faction XP is written in one function')
 assert.match(source,/async function writeLine\(db,line,progress\)\{\s*if\(!memberLine\(line,progress\)\)return null/)
})

test('(a) no request made as a guest can change a faction total, whatever its body',()=>{
 const roll=()=>({shipNum:1,color:'red'})
 for(const body of [{action:'joinFaction',faction:'concord'},{action:'depositLoot'},{action:'profile',faction:'concord'},
   {action:'start',requestId:'r1',faction:'dominion'},{action:'planet',op:'deposit'},{action:'faction'},{action:'linkGuest',guest:'x'}]){
  const g={rolls:1,flights:0,ship:{shipNum:1,color:'red'},key:'1-red',progress:{shards:0,hulls:{}}}
  const before=JSON.stringify(g.progress)
  guestStep(g,body,Date.now(),roll)
  assert.equal(g.progress.faction,undefined,JSON.stringify(body));assert.equal(g.progress.vault,undefined,JSON.stringify(body))
  if(body.action!=='start')assert.equal(JSON.stringify(g.progress),before,JSON.stringify(body))
 }
 // The guest path cannot reach the faction store at all.
 const guest=readFileSync(new URL('../server/abyss-guest.js',import.meta.url),'utf8')
 assert.doesNotMatch(guest,/abyss-faction|stowGround|stowFlight|depositLoot|joinFaction|settleContribution|vault/)
 // Pledging and depositing sit behind the signed-in session in the account route.
 const route=readFileSync(new URL('../server/sheet-id.js',import.meta.url),'utf8')
 const guestRoute=route.slice(route.indexOf("'/api/auth/sheet/abyss-guest'"),route.indexOf("'/api/auth/sheet/abyss-authority'"))
 assert.doesNotMatch(guestRoute,/joinFaction|depositLoot/)
})

test('(b) a guest flight that beats a guardian, a major and a ground boss leaves no vault line and no faction',()=>{
 const g={rolls:1,flights:0,ship:{shipNum:1,color:'red'},key:'1-red',progress:{shards:0,hulls:{}}}
 // What the guest path does when a flight ends: settle() only. Boss cargo held at extraction is not stowed.
 settle(g.progress,{ship:g.ship,loaner:false,simulation:{status:'extracted',stage:5,loot:40,bossCargo:3,bossesDown:1,score:900,kills:30,player:{hp:10,maxHP:16}}})
 assert.equal(g.progress.shards,40);assert.equal(g.progress.vault,undefined);assert.equal(g.progress.faction,undefined)
 // The ground crystal is stowed by the account route only (server/expedition.js), never inside operatePlanet.
 const exp=readFileSync(new URL('../server/expedition.js',import.meta.url),'utf8')
 const operate=exp.slice(exp.indexOf('export function operatePlanet'),exp.indexOf('export async function',exp.indexOf('export function operatePlanet')))
 assert.ok(operate.length>200);assert.doesNotMatch(operate,/stowGround|vault|faction/)
})

test('(c) signing in after guest play moves nothing that can become faction XP',async()=>{
 const {db,profiles,totals,ledger}=store()
 // A hostile guest record: it carries a vault and a faction it should never have had.
 const g={rolls:2,flights:3,best:1200,ship:{shipNum:1,color:'red'},key:'1-red',
  progress:{shards:55,hulls:{'1-red':{stage:4,xp:90,gear:1}},artifacts:{'kestrel-9-v1-0':2},faction:{id:'dominion',at:1,fxp:999},
   vault:[{key:'ground:run-9/3',kind:'ground',stage:3,crystals:1,fxp:60,at:1}]}}
 const member={shards:10,hulls:{'1-red':{stage:2,xp:5,gear:0}},faction:{id:'concord',at:5,fxp:120}}
 profiles.set('google:a',structuredClone(member))
 assert.deepEqual((await transfer(db,'google:a',g)).data,{imported:true})
 const after=profiles.get('google:a')
 assert.equal(after.shards,65);assert.equal(after.artifacts['kestrel-9-v1-0'],2);assert.equal(after.hulls['1-red'].stage,4)
 assert.deepEqual(after.faction,member.faction,'the pledge and its XP are untouched');assert.equal(after.vault,undefined,'no vault line arrives')
 // A first sign-in (no profile yet) gets a ship and progress, never a pledge or a vault.
 await transfer(db,'google:new',structuredClone(g))
 assert.equal(profiles.get('google:new').faction,undefined);assert.equal(profiles.get('google:new').vault,undefined)
 assert.equal(totals.size,0);assert.equal(ledger.size,0)
})

test('(d) beside a pilot with no pledge, a member\'s share is credited in full and the other pilot\'s is not',async()=>{
 const {pool,profiles,totals,ledger}=store()
 const run={runId:'wing-1',simulation:{status:'extracted',stage:4,bossCargo:2,bossesDown:1}}
 const member={shards:0,hulls:{},faction:{id:'concord',at:1,fxp:0}},other={shards:0,hulls:{}}
 stowFlight(member,run,1766500000000);stowFlight(other,run,1766500000000)
 profiles.set('google:m',member);profiles.set('google:o',other)
 const alone=store();const solo={shards:0,hulls:{},faction:{id:'concord',at:1,fxp:0}};stowFlight(solo,run,1766500000000);alone.profiles.set('google:m',solo)
 const expected=(await depositLoot(alone.pool,'google:m')).data.deposited.fxp
 assert.ok(expected>0)
 const refused=await depositLoot(pool,'google:o')
 assert.equal(refused.status,409);assert.equal(totals.size,0)
 const paid=await depositLoot(pool,'google:m')
 assert.equal(paid.data.deposited.fxp,expected,'the partner neither raises nor lowers the member\'s share')
 assert.equal(totals.get('concord'),expected);assert.equal(ledger.size,2)
 assert.ok([...ledger.values()].every(a=>a[1]==='google:m'))
 // Co-op itself is for signed-in pilots: the wing queue is on the account route only.
 assert.equal((await joinFaction(pool,'google:nobody','concord')).status,409)
})
