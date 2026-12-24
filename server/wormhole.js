import {race,tick,order,RACE_RULES} from '../quantum/src/sim.mjs'
import {circuitFor,rollingGrid,unpackDrive} from '../quantum/src/wormhole.mjs'
import {touchingGate,wormholeOpen,endRace,NEUTRAL_INPUT,TICK_HZ} from './abyss-simulation.js'
import {inspectAuthority,MAX_INPUT_GAP_MS,logTrail} from './abyss-authority.js'

const denied={status:409,data:{error:'Wormhole unavailable'}}
// A page that names its race rules must name the server's. A page that names none predates the
// version tag and is taken to be on the first version, so it is refused from the next bump on.
export const FIRST_RACE_RULES='wormhole-race-v1'
export const raceRulesMatch=sent=>(sent??FIRST_RACE_RULES)===RACE_RULES
export const staleRace={status:409,data:{error:'The game was updated. Reload to race this wormhole.',reason:'race-rules',rules:RACE_RULES}}
const ok=data=>({status:200,data})
// One built route for each (circuit, layout) in recent use. A layout belongs to one race, so
// the cache is bounded and the oldest entry goes first.
const circuits=new Map(),CIRCUITS=48
const keep=(key,c)=>{circuits.delete(key);circuits.set(key,c);if(circuits.size>CIRCUITS)circuits.delete(circuits.keys().next().value);return c}
// Where the hazards are is chosen here, once per race, and sent to the page with the start.
export const layoutFor=(run,stage,now)=>(Math.imul(now>>>0,2654435761)^Math.imul(stage,40503)^Math.imul(run.sequence+1,2246822519))>>>0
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
  const id=circuitFor(stage),layout=layoutFor(run,stage,now)
  const {c,...game}=rollingGrid(race(id,1,'Quick Race',1,[[run.ship.shipNum,run.ship.color]]),stage,layout)
  keep(id+':'+layout,c)
  run.visit={race:true,stage,id,layout,game,last:now,start:now,sequence:0,steps:0}
 }
 const v=run.visit
 if(!v.race||v.stage!==stage||now<v.last||now-v.last>90000)return denied
 // The reply names the rules, which also tells the page this server understands the field.
 if(op==='raceStart')return ok({sequence:v.sequence,rules:RACE_RULES,layout:v.layout})
 if(op==='raceInput'){
  if(!raceRulesMatch(rules))return staleRace
  if(seq===v.sequence)return ok({sequence:seq})
  if(seq!==v.sequence+1||v.steps+drive.length/3>Math.floor((now-v.start)*TICK_HZ/1000)+6||now-v.start>600000)return denied
  const key=v.id+':'+v.layout
  const g={...v.game,c:circuits.get(key)||keep(key,rollingGrid(race(v.id,1,'Quick Race',1,[]),stage,v.layout).c)}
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
 logTrail(run,{kind:'race',stage,rank})
 run.lastAt=now;run.startedAt=now-Math.ceil(s.tick*1000/TICK_HZ)
 run.input={...NEUTRAL_INPUT}
 return view(run)
}
