import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {startAuthority} from '../server/abyss-authority.js'
import {enableEncounters,leaveOrbit,wormholeGate} from '../server/abyss-simulation.js'
import {parseExpedition,operatePlanet} from '../server/expedition.js'
import {raceRulesMatch,FIRST_RACE_RULES} from '../server/wormhole.js'
import {packDrive,unpackDrive,rollingGrid} from '../quantum/src/wormhole.mjs'
import {race,bot,tick,RACE_RULES} from '../quantum/src/sim.mjs'

// Directive V2.0 G-3: the race rules carry a version, the page sends it and the server refuses another.
function atGate(){
 const run=startAuthority(0,73,'red')
 run.ship={shipNum:2,color:'red'};run.loaner=false
 const s=enableEncounters(run.simulation)
 s.tick=360;run.lastAt=6000
 Object.assign(s.encounter,{phase:'choice',cleared:1,nextStage:2,until:950})
 leaveOrbit(s);s.encounter.wormholeUntil-=165
 const gate=wormholeGate(s)
 s.player.x=gate.x-s.player.width/2;s.player.y=gate.y-s.player.height/2
 return run
}
const send=(run,op,now,fields={})=>{
 const action=parseExpedition({action:'planet',runId:run.runId,stage:2,op,...fields})
 return action?operatePlanet(run,action,now,{shards:9}):{status:400,data:{}}
}
function lap(run,rules,now=6100){
 // The page builds the race the server laid out: the layout comes back with the start.
 const game=rollingGrid(race(0,1,'Quick Race',1,[[2,'red']]),2,run.visit.layout),replies=[]
 for(let seq=1;!game.cars[0].done&&seq<50;seq++){
  let drive=''
  for(let i=0;i<240&&!game.cars[0].done;i++){const word=packDrive(bot(game,game.cars[0]));drive+=word;tick(game,[unpackDrive(word)])}
  now+=4000
  const reply=send(run,'raceInput',now,{seq,drive,...(rules===undefined?{}:{rules})});replies.push(reply)
  if(reply.status!==200)break
 }
 return {replies,now}
}

test('the version is a plain tag, and the server names it when a race starts',()=>{
 assert.match(RACE_RULES,/^[a-z0-9-]{1,40}$/)
 const run=atGate(),start=send(run,'raceStart',6100)
 assert.equal(start.status,200);assert.equal(start.data.rules,RACE_RULES)
 assert.equal(raceRulesMatch(RACE_RULES),true);assert.equal(raceRulesMatch('wormhole-race-v0'),false)
 // A page from before the tag sends none: it is on the first version, and is refused once that is no longer current.
 assert.equal(raceRulesMatch(undefined),RACE_RULES===FIRST_RACE_RULES)
})

test('matching rules, and a page from before the tag while the first version is current, race to a verified finish',()=>{
 for(const rules of [RACE_RULES,...(RACE_RULES===FIRST_RACE_RULES?[undefined]:[])]){
  const run=atGate();send(run,'raceStart',6100)
  const {replies,now}=lap(run,rules)
  assert.ok(replies.every(r=>r.status===200))
  const done=send(run,'raceFinish',now+2,rules===undefined?{}:{rules}).data
  assert.equal(done.finished,true);assert.ok(done.rank>=1&&done.rank<=6)
  // The route for the debrief carries the race and its place, as a copy.
  assert.deepEqual(done.space.trail,[{kind:'race',stage:2,rank:done.rank}])
  done.space.trail.push({kind:'x'});assert.equal(run.trail.length,1)
 }
})

test('other rules are refused with a reason, change nothing, and cannot claim a finish',()=>{
 const run=atGate();send(run,'raceStart',6100)
 const before=JSON.stringify(run.visit.game)
 const {replies,now}=lap(run,'wormhole-race-v0')
 assert.equal(replies.length,1)
 assert.equal(replies[0].status,409);assert.equal(replies[0].data.reason,'race-rules');assert.equal(replies[0].data.rules,RACE_RULES)
 assert.equal(JSON.stringify(run.visit.game),before,'the server race did not advance')
 // Even with the car driven home under matching rules, a finish that names other rules is an exit.
 const fair=atGate();send(fair,'raceStart',6100)
 const ran=lap(fair,RACE_RULES)
 const out=send(fair,'raceFinish',ran.now+2,{rules:'wormhole-race-v0'}).data
 assert.equal(out.finished,false);assert.equal(out.rank,0)
})

test('a page still on version 2 is told the game was updated, on the first batch and at the finish',()=>{
 assert.equal(RACE_RULES,'wormhole-race-v3');assert.equal(raceRulesMatch('wormhole-race-v2'),false)
 const run=atGate();send(run,'raceStart',6100)
 const before=JSON.stringify(run.visit.game)
 const {replies}=lap(run,'wormhole-race-v2')
 assert.equal(replies.length,1);assert.equal(replies[0].status,409)
 assert.deepEqual(replies[0].data,{error:'The game was updated. Reload to race this wormhole.',reason:'race-rules',rules:'wormhole-race-v3'})
 assert.equal(JSON.stringify(run.visit.game),before)
 // A page from before the tag (version 1) names no rules and gets the same answer.
 const old=atGate();send(old,'raceStart',6100)
 const silent=lap(old,undefined)
 assert.equal(silent.replies[0].status,409);assert.equal(silent.replies[0].data.reason,'race-rules')
 // A finish that names version 2 is an exit: no place, no shortcut.
 const fair=atGate();send(fair,'raceStart',6100)
 const ran=lap(fair,RACE_RULES)
 const out=send(fair,'raceFinish',ran.now+2,{rules:'wormhole-race-v2'}).data
 assert.equal(out.finished,false);assert.equal(out.rank,0)
})

test('the field is accepted only where it belongs, and only as a short tag',()=>{
 const base={action:'planet',runId:'00000000-0000-4000-8000-000000000000',stage:2}
 assert.ok(parseExpedition({...base,op:'raceInput',seq:1,drive:'',rules:RACE_RULES}))
 assert.ok(parseExpedition({...base,op:'raceFinish',rules:RACE_RULES}))
 assert.ok(parseExpedition({...base,op:'raceExit',rules:RACE_RULES}))
 for(const bad of [{op:'raceStart',rules:RACE_RULES},{op:'land',loadout:'scout',rules:RACE_RULES},{op:'input',seq:1,input:{},rules:RACE_RULES},
   {op:'raceFinish',rules:7},{op:'raceFinish',rules:''},{op:'raceFinish',rules:'x'.repeat(41)},{op:'raceFinish',rules:'Wormhole Race'}])
  assert.equal(parseExpedition({...base,...bad}),null,JSON.stringify(bad))
})

test('the race page sends the tag with every batch and the finish, and co-op checks it too',()=>{
 const page=readFileSync(new URL('../orbit/src/racing.ts',import.meta.url),'utf8')
 assert.match(page,/notify\('drive',\{drive,rules:RACE_RULES\}\)/);assert.match(page,/notify\('finish',\{rank,rules:RACE_RULES,/)
 const wing=readFileSync(new URL('../server/wing-tour.js',import.meta.url),'utf8')
 assert.match(wing,/op==='raceInput'&&!raceRulesMatch\(action\.rules\)\)return staleRace/)
})
