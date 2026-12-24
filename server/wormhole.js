import {race,tick,order,RACE_RULES} from '../quantum/src/sim.mjs'
import {circuitFor,rollingGrid,unpackDrive} from '../quantum/src/wormhole.mjs'
import {touchingGate,wormholeOpen,endRace,NEUTRAL_INPUT,TICK_HZ} from './abyss-simulation.js'
import {inspectAuthority,MAX_INPUT_GAP_MS} from './abyss-authority.js'

const denied={status:409,data:{error:'Wormhole unavailable'}}
// A page that names its race rules must name the server's. A page that names none predates the
// version tag and is taken to be on the first version, so it is refused from the next bump on.
export const FIRST_RACE_RULES='wormhole-race-v1'
export const raceRulesMatch=sent=>(sent??FIRST_RACE_RULES)===RACE_RULES
export const staleRace={status:409,data:{error:'The game was updated. Reload to race this wormhole.',reason:'race-rules',rules:RACE_RULES}}
const ok=data=>({status:200,data})
const circuits=new Map()
const view=run=>ok({space:{...inspectAuthority(run),ship:run.ship,loaner:false},rank:run.lastRace.rank,finished:run.lastRace.finished})
// Called under the flight row lock. Only a lap completed by the server
// simulation grants the shortcut. Neither rank nor progress is a client input.
export function raceOperation(run,{stage,op,seq,drive,rules},now){
 const s=run.simulation
 if(stage!==s.stage||run.partner||run.loaner||run.match||s.status!=='active')return denied
 if(!run.visit&&run.lastRace?.stage===stage){
  return ['raceExit','raceFinish'].includes(op)&&run.sequence===run.lastRace.sequence?view(run):denied
 }
 if(!wormholeOpen(s))return denied
 if(!run.visit){
  if(op!=='raceStart'||!touchingGate(s)||run.input.extract||now<run.lastAt||now-run.lastAt>MAX_INPUT_GAP_MS)return denied
  const id=circuitFor(stage)
  const {c,...game}=rollingGrid(race(id,1,'Quick Race',1,[[run.ship.shipNum,run.ship.color]]),stage)
  circuits.set(id,c)
  run.visit={race:true,stage,id,game,last:now,start:now,sequence:0,steps:0}
 }
 const v=run.visit
 if(!v.race||v.stage!==stage||now<v.last||now-v.last>90000)return denied
 // The reply names the rules, which also tells the page this server understands the field.
 if(op==='raceStart')return ok({sequence:v.sequence,rules:RACE_RULES})
 if(op==='raceInput'){
  if(!raceRulesMatch(rules))return staleRace
  if(seq===v.sequence)return ok({sequence:seq})
  if(seq!==v.sequence+1||v.steps+drive.length/3>Math.floor((now-v.start)*TICK_HZ/1000)+6||now-v.start>600000)return denied
  if(!circuits.has(v.id))circuits.set(v.id,rollingGrid(race(v.id,1,'Quick Race',1,[]),stage).c)
  const g={...v.game,c:circuits.get(v.id)}
  let inputs=[]
  try{for(let i=0;i<drive.length;i+=3)inputs.push(unpackDrive(drive.slice(i,i+3)))}catch{return denied}
  for(const input of inputs)if(!g.cars[0].done)tick(g,[input])
  // Keep everything the race rules wrote on the working copy (clock, shots, mines, events),
  // not only the clock: the next batch must resume from the same state the pilot's client has.
  const {c:_course,...after}=g;Object.assign(v.game,after)
  v.steps+=inputs.length;v.sequence=seq;v.last=now
  return ok({sequence:seq})
 }
 if(op!=='raceExit'&&op!=='raceFinish')return denied
 // A finish claimed under other rules is an exit: the wave resumes, no shortcut is awarded.
 const finished=op==='raceFinish'&&raceRulesMatch(rules)&&Boolean(v.game.cars[0].done)
 const rank=finished?order(v.game).indexOf(v.game.cars[0])+1:0
 endRace(s,finished,rank)
 delete run.visit
 run.lastRace={stage,sequence:run.sequence,rank,finished}
 run.lastAt=now;run.startedAt=now-Math.ceil(s.tick*1000/TICK_HZ)
 run.input={...NEUTRAL_INPUT}
 return view(run)
}
