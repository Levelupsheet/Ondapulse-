import test from 'node:test'
import assert from 'node:assert/strict'
import {startAuthority,advanceAuthority} from '../server/abyss-authority.js'
import {enableEncounters,stepSimulation,leaveOrbit,wormholeGate,endRace,publicState,NEUTRAL_INPUT,wormholeOpen,EXTRACT_TICKS} from '../server/abyss-simulation.js'
import {parseExpedition,operatePlanet} from '../server/expedition.js'
import {buyCharger,launch,loadWarps,settle,repair} from '../server/abyss-progress.js'
import {packDrive,unpackDrive,rollingGrid} from '../quantum/src/wormhole.mjs'
import {race,bot,tick,RACE_RULES} from '../quantum/src/sim.mjs'

const ship={shipNum:2,color:'red'}
function checkpoint(){
 const run=startAuthority(0,73,'red')
 run.ship=ship;run.loaner=false
 const s=enableEncounters(run.simulation)
 s.tick=360;s.loot=24;s.score=522;s.warp=1
 run.lastAt=6000
 Object.assign(s.encounter,{phase:'choice',cleared:1,nextStage:2,until:950})
 leaveOrbit(s)
 // Mid-pass snapshot, with the pilot inside the visible mouth.
 s.encounter.wormholeUntil-=165
 const gate=wormholeGate(s)
 s.player.x=gate.x-s.player.width/2;s.player.y=gate.y-s.player.height/2
 return run
}
function send(run,op,now,fields={}){
 const action=parseExpedition({action:'planet',runId:run.runId,stage:2,op,...fields})
 assert(action)
 assert(JSON.stringify(action).length<1024)
 return operatePlanet(run,action,now,{shards:9})
}
test('flight extraction and bought warp work during a wave after planet departure',()=>{
 for(const fast of [false,true]){
  const s=checkpoint().simulation
  assert(publicState(s).extractReady)
  stepSimulation(s,fast?{...NEUTRAL_INPUT,use:'warp'}:{...NEUTRAL_INPUT,extract:true})
  assert(!wormholeOpen(s))
  for(let i=0;i<EXTRACT_TICKS;i++)stepSimulation(s,NEUTRAL_INPUT)
  assert.equal(s.status,'extracted')
  assert.equal(s.stage,2)
  assert.equal(s.loot,24)
 }
})
test('a complete verified rolling lap moves only wave progress, once',()=>{
 let run=checkpoint(),now=6100
 const initial=publicState(run.simulation)
 assert.equal(send(run,'raceStart',now).status,200)
 const game=rollingGrid(race(0,1,'Quick Race',1,[[2,'red']]),2,run.visit.layout)
 assert.equal(game.cars.length,6)
 assert(game.cars.every(c=>c.v>0))
 for(let seq=1;!game.cars[0].done;seq++){
  assert(seq<50)
  let drive=''
  for(let i=0;i<240&&!game.cars[0].done;i++){
   const word=packDrive(bot(game,game.cars[0]))
   drive+=word;tick(game,[unpackDrive(word)])
  }
  const fields={seq,drive,rules:RACE_RULES}
  if(seq===1)assert.equal(send(run,'raceInput',now,fields).status,409)
  now+=4000
  assert.equal(send(run,'raceInput',now,fields).data.sequence,seq)
  run=JSON.parse(JSON.stringify(run))
  const elapsed=run.visit.game.t
  assert.equal(send(run,'raceInput',now+1,fields).data.sequence,seq)
  assert.equal(run.visit.game.t,elapsed)
 }
 const result=send(run,'raceFinish',now+2,{rules:RACE_RULES}).data
 assert(result.finished)
 const s=result.space
 assert.equal(s.quota.done,Math.floor([0,.9,.75,.6,.45,.3,.15][run.lastRace.rank]*s.quota.of))
 assert.equal(s.tick,initial.tick)
 assert.equal(s.score,initial.score)
 assert.equal(s.loot,initial.loot)
 assert(s.extractReady)
 assert.deepEqual(send(run,'raceFinish',now+3).data,result)
 assert.equal(send(run,'raceStart',now+4).status,409)
 assert.equal(advanceAuthority(run,{runId:run.runId,action:'input',sequence:1,input:NEUTRAL_INPUT},now+100).state.status,'active')
 assert.equal(send(run,'raceFinish',now+110).status,409)
})
test('no credit for skipping, leaving, forged completion or expired/paired entry',()=>{
 for(const op of ['raceFinish','raceExit']){
  const run=checkpoint()
  const forged={runId:run.runId,stage:2,op,action:'planet',finished:true}
  assert.equal(parseExpedition(forged),null)
  assert.equal(send(run,'raceStart',6100).status,200)
  assert.equal(send(run,'raceInput',6200,{seq:1,drive:'___'}).status,409)
  const result=send(run,op,6600).data
  assert(!result.finished);assert.equal(result.space.quota.done,0)
  assert(!wormholeOpen(run.simulation))
 }
 const run=checkpoint()
 run.partner='other'
 assert.equal(send(run,'raceStart',6100).status,409)
 delete run.partner;run.simulation.tick+=961
 assert.equal(send(run,'raceStart',6200).status,409)
})
test('shield charges cost banked shards, cap at three and cannot stack on an active shield',()=>{
 const p={shards:45,hulls:{}}
 for(let i=0;i<3;i++)assert(buyCharger(p))
 assert.equal(p.shards,0)
 p.shards=100;assert.equal(buyCharger(p),false);assert.equal(p.shards,100)
 const run=checkpoint(),s=run.simulation
 endRace(s,false)
 loadWarps(run,launch(p,ship));assert.equal(p.chargers,0)
 for(let i=0;i<5;i++)stepSimulation(s,{...NEUTRAL_INPUT,use:'charger'})
 assert.equal(s.chargers,2);assert.equal(s.shieldHits,2)
 s.combatTicks=3599;stepSimulation(s,NEUTRAL_INPUT)
 assert.equal(s.wear,1);assert.equal(s.player.hp,s.player.maxHP)
 s.status='extracted';settle(p,run)
 assert.equal(p.chargers,2);assert.equal(p.hulls['2-red'].damage,1)
 assert(repair(p,ship));assert.equal(p.hulls['2-red'].damage,0)
})
test('new damage restarts the quiet interval before HP charges',()=>{
 const s=checkpoint().simulation
 endRace(s,false)
 s.player.hurtUntil=0
 s.nextSpawn=100000;s.nextSupply=100000
 const hit=()=>{s.enemyBullets.push({id:1,x:s.player.x,y:s.player.y,width:8,height:8,vx:0,vy:0});stepSimulation(s,NEUTRAL_INPUT)}
 hit()
 for(let i=0;i<240;i++)stepSimulation(s,NEUTRAL_INPUT)
 hit()
 for(let i=0;i<359;i++)stepSimulation(s,NEUTRAL_INPUT)
 assert.equal(s.player.hp,s.player.maxHP-2)
 stepSimulation(s,NEUTRAL_INPUT);assert.equal(s.player.hp,s.player.maxHP-1)
 for(let i=0;i<120;i++)stepSimulation(s,NEUTRAL_INPUT)
 assert.equal(s.player.hp,s.player.maxHP)
})
test('short extractions carry partial wear to the same hull without reducing starting HP',()=>{
 const p={shards:100,hulls:{}},first=checkpoint(),second=checkpoint()
 loadWarps(first,launch(p,ship))
 Object.assign(first.simulation,{combatTicks:3599,status:'extracted'})
 settle(p,first)
 loadWarps(second,launch(p,ship))
 endRace(second.simulation,false)
 stepSimulation(second.simulation,NEUTRAL_INPUT)
 assert.equal(second.simulation.wear,1)
 assert.equal(second.simulation.player.hp,second.simulation.player.maxHP)
 second.simulation.status='extracted'
 settle(p,second)
 assert(repair(p,ship))
 const repaired=checkpoint()
 loadWarps(repaired,launch(p,ship))
 assert.equal(repaired.simulation.combatTicks,0)
 assert.equal(repaired.simulation.wear,0)
})
test('late rift phase telegraphs crossfire before launching the marked shots',()=>{
 const s=enableEncountersForRift()
 for(let i=0;i<250&&!s.boss?.warning;i++)stepSimulation(s,NEUTRAL_INPUT)
 const {mode,lanes,at}=s.boss.warning
 assert.equal(mode,'rift')
 assert.equal(lanes.length,2)
 assert(Math.abs(lanes[0]-lanes[1])>140)
 assert(at-s.tick>=40)
 while(s.tick<at-1)stepSimulation(s,NEUTRAL_INPUT)
 assert.equal(s.enemyBullets.length,0)
 stepSimulation(s,NEUTRAL_INPUT)
 for(const x of lanes)assert(s.enemyBullets.some(b=>Math.abs(b.x+b.width/2-x)<1&&b.vy===9))
 function enableEncountersForRift(){
  const s=checkpoint().simulation
  s.stage=8
  Object.assign(s.encounter,{phase:'recovery',until:s.tick+1})
  stepSimulation(s,NEUTRAL_INPUT)
  s.boss.hp=Math.floor(.3*s.boss.maxHP)
  return s
 }
})
