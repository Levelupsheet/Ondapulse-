// Placement distribution on one stage for four modelled drivers over repeatable seeds.
import {lap} from './race-audit.mjs'
import {bot} from '../../quantum/src/sim.mjs'
function person(skill,lag,noise,boost,seed,commit=.5+boost*.5){
 let n=seed*7919,queue=[],wob=0,jump={}
 const r=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)
 return (g,p)=>{
  const keep=g.level;g.level=skill;const b=bot(g,p);g.level=keep
  queue.push(b);const seen=queue.length>lag?queue.shift():queue[0]
  wob=(wob+(r()-.5)*.2)*.97
  // A jump-well is called out 400 m ahead: a driver decides once whether to go for it and
  // then holds the boost, instead of tapping it by chance at the lip.
  const z=g.c.zones[p.zone%20],d=z.s-p.s
  if(z.kind==='jumpwell'&&d<400){if(jump.zone!==p.zone)jump={zone:p.zone,go:r()<commit};return [Math.max(-1,Math.min(1,seen[0]+wob*noise*6)),1,0,jump.go&&d<230?1:0,0,seen[5]]}
  return [Math.max(-1,Math.min(1,seen[0]+wob*noise*6)),1,0,seen[3]&&r()<boost?1:0,0,seen[5]]
 }
}
export const drivers={inactive:()=>()=>[0,0,0,0,0,0],novice:s=>person(1.2,16,.3,.25,s),ordinary:s=>person(2.2,10,.14,.6,s),skilled:s=>person(4.2,5,.05,1,s)}
export function distribution(stage,seeds=12){
 const out={}
 for(const [name,make] of Object.entries(drivers)){
  const ranks=[0,0,0,0,0,0];let time=0,fin=0,hits=0,gap=0,lead=0
  for(let s=1;s<=seeds;s++){const r=lap(stage,make(s*13+stage),s*977+stage);ranks[r.rank-1]++;hits+=r.hits;lead+=r.lead;if(r.time){fin++;time+=r.time;gap+=r.time-r.first}}
  out[name]={ranks:ranks.join(' '),finished:fin+'/'+seeds,time:fin?+(time/fin).toFixed(1):null,gapToFirstRival:fin?+(gap/fin).toFixed(1):null,hits:+(hits/seeds).toFixed(1),leadSeconds:+(lead/seeds).toFixed(1)}
 }
 return out
}
if(process.argv[1].endsWith('race-dist.mjs'))for(const st of process.argv.slice(2).map(Number)){console.log('stage',st,'(places 1st..6th over 12 seeds)');console.table(distribution(st))}
