// The embedded wormhole race as the flight runs it, one row per circuit.
// Records seed, route length, times, placements, rival behaviour and exit state (web directive V1.8).
// usage: node race-audit.mjs [stage ...]   Modelled drivers are models, not people.
import {race,bot,tick,order,fieldHome,tracks} from '../../quantum/src/sim.mjs'
import {circuitFor,rollingGrid,rivalLevel} from '../../quantum/src/wormhole.mjs'
import {createSimulation,enableEncounters,endRace} from '../../server/abyss-simulation.js'
function person(skill,lag,noise,boost,seed){
 let n=seed*7919,queue=[],wob=0
 const r=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)
 return (g,p)=>{
  const keep=g.level;g.level=skill;const b=bot(g,p);g.level=keep
  queue.push(b);const seen=queue.length>lag?queue.shift():queue[0]
  wob=(wob+(r()-.5)*.2)*.97
  return [Math.max(-1,Math.min(1,seen[0]+wob*noise*6)),1,0,seen[3]&&r()<boost?1:0,0,seen[5]]
 }
}
const drivers={ordinary:s=>person(2.2,10,.14,.6,s),skilled:s=>person(4.2,5,.05,1,s)}
// `layout` places the hazards; left out, it is the stage's default layout.
export function lap(stage,drive,layout){
 const id=circuitFor(stage),g=rollingGrid(race(id,1,'Quick Race',1,[[1,'blue']]),stage,layout),p=g.cars[0]
 let released=0,lead=0,changes=0,leader=-1,vmax=0,items=0
 while(g.t<600&&!p.done&&!(released=fieldHome(g)?g.t:0)){
  tick(g,[drive(g,p)])
  const first=order(g)[0].i
  if(first!==leader){if(leader>=0)changes++;leader=first}
  if(first===0)lead+=1/60
  vmax=Math.max(vmax,p.v);if(p.used){items++;p.used=null}
 }
 const rivals=g.cars.slice(1)
 while(g.t<600&&rivals.some(c=>!c.done))tick(g,[[0,0,0,0,0,0]])
 const times=rivals.map(c=>c.done).sort((a,b)=>a-b)
 return {id,seed:619+id,length:g.c.length,level:g.level,rank:order(g).indexOf(p)+1,time:p.done||null,released,
  hits:p.hits,rivalHits:rivals.reduce((a,c)=>a+c.hits,0)/5,first:times[0],last:times[4],lead,changes,vmax,items,
  zones:g.c.zones.map(z=>z.kind)}
}
if(import.meta.url.endsWith(process.argv[1].replace(/\\/g,'/').split('/').pop())){
 const stages=process.argv.slice(2).map(Number).filter(Boolean)
 const f=(n,d=1)=>n==null?'  n/a':n.toFixed(d)
 console.log('stage circuit                    seed  km    rivals  field first..last  | ordinary rank/time/hits/lead s | skilled rank/time/hits | rival hits | exit')
 for(const stage of stages.length?stages:[2,3,4,5,6,7,8,9,12,16]){
  const o=[1,2,3].map(s=>lap(stage,drivers.ordinary(s+stage))),k=[1,2,3].map(s=>lap(stage,drivers.skilled(s+stage))),a=o[0]
  const sim=enableEncounters(createSimulation(7,'blue',stage,12,1));sim.encounter.wormholeUntil=sim.tick+1;endRace(sim,true,a.rank)
  console.log(String(stage).padStart(5),(a.id+' '+tracks[a.id]).padEnd(26),a.seed,f(a.length/1000,2),'L'+f(a.level,2).padStart(4),
   '  '+f(a.first)+'..'+f(a.last)+' s','   |',o.map(r=>r.rank).join(','),f(a.time),o.map(r=>r.hits).join(','),f(a.lead),
   '|',k.map(r=>r.rank).join(','),f(k[0].time),k.map(r=>r.hits).join(','),'|',f(a.rivalHits),'|',sim.status,sim.encounter.phase,'stage',sim.stage)
 }
}
