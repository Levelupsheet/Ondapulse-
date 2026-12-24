import test from 'node:test'
import assert from 'node:assert/strict'
import {race,bot,tick,order,fieldHome,FIELD_GRACE} from '../../quantum/src/sim.mjs'
import {circuitFor,rollingGrid} from '../../quantum/src/wormhole.mjs'

// Rolling wormhole lap as the flight embeds it: car 0 is the pilot, five rivals follow the rules' own driver.
function lap(stage,drive,limit=600){
 const g=rollingGrid(race(circuitFor(stage),1,'Quick Race',1,[[1,'blue']]),stage),p=g.cars[0]
 let released=0
 while(g.t<limit&&!p.done&&!(released=fieldHome(g)?g.t:0))tick(g,[drive(g,p)])
 return {g,p,rank:order(g).indexOf(p)+1,released}
}
const idle=()=>[0,0,0,0,0,0]
const throttle=()=>[0,1,0,0,0,0]
const skilled=(g,p)=>{const keep=g.level;g.level=5;const b=bot(g,p);g.level=keep;return [b[0],1,0,b[3],0,b[5]]}
const stages=[2,3,4,5,6,7,8,9,12,16]

test('released controls never finish, never place, and are sent back to flight soon after the field is home',()=>{
 for(const stage of stages){
  const {g,p,rank,released}=lap(stage,idle)
  assert.equal(p.done,undefined,'stage '+stage)
  assert.equal(rank,6)
  const last=Math.max(...g.cars.slice(1).map(c=>c.done))
  assert.ok(released>=last+FIELD_GRACE&&released<last+FIELD_GRACE+1,'stage '+stage+' released at '+released)
  // The old behavior held an idle pilot for the full ten-minute server window.
  assert.ok(released<200,'stage '+stage+' took '+released)
 }
})

test('a pilot who holds the throttle and never steers still finishes inside the grace period, never on the podium',()=>{
 for(const stage of stages){
  const {p,rank,released}=lap(stage,throttle)
  assert.ok(p.done>0&&!released,'stage '+stage)
  assert.ok(rank>=4,'stage '+stage+' rank '+rank)
 }
})

test('a pilot driving the rivals\' own line at full throttle reaches the podium on every circuit but one, without rival catch-up',()=>{
 let podiums=0
 for(const stage of stages){
  const {g,p,rank}=lap(stage,skilled)
  assert.ok(p.done>0)
  if(rank<=3)podiums++
  // Rivals run a fixed pace for the stage: none of them may gain speed because the pilot is ahead.
  const again=lap(stage,idle).g.cars.slice(1).map(c=>c.done)
  for(const c of g.cars.slice(1))if(c.done)assert.ok(c.done>=Math.min(...again)-6,'stage '+stage)
 }
 assert.ok(podiums>=stages.length-1,'podiums '+podiums)
})

test('the field-home rule leaves a finished or multi-lap race alone',()=>{
 const g=rollingGrid(race(0,1,'Quick Race',1,[[1,'blue']]),2)
 assert.equal(fieldHome(g),false)
 for(const c of g.cars.slice(1))c.done=10
 g.t=10+FIELD_GRACE-.5;assert.equal(fieldHome(g),false)
 g.t=10+FIELD_GRACE;assert.equal(fieldHome(g),true)
 g.cars[0].done=50;assert.equal(fieldHome(g),false)
 assert.equal(fieldHome({t:999,cars:[{}]}),false)
})

// Human-like drivers: the rivals' own steering at a given skill, seen late, with a wandering hand.
// These are models, not people: they show the shape of the field, the owner's play decides the feel.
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
test('an ordinary driver races in the pack and can win; a skilled one usually wins; neither is ever last',()=>{
 let ordinaryWins=0,ordinaryPodiums=0,skilledWins=0,n=0
 for(const stage of stages)for(const seed of [1,2,3]){
  const a=lap(stage,person(2.2,10,.14,.6,seed+stage)).rank,b=lap(stage,person(4.2,5,.05,1,seed+stage)).rank
  assert.ok(a<6&&b<6,'stage '+stage+' ranks '+a+' '+b)
  n++;ordinaryWins+=a===1;ordinaryPodiums+=a<=3;skilledWins+=b===1
 }
 assert.ok(ordinaryPodiums>=n*.6,'ordinary podiums '+ordinaryPodiums+' of '+n)
 assert.ok(ordinaryWins>=2&&ordinaryWins<=n*.7,'ordinary wins '+ordinaryWins+' of '+n)
 assert.ok(skilledWins>=n*.5,'skilled wins '+skilledWins+' of '+n)
})
// Web directive V1.8: the flagship route (Quantum Gateway) and the four driver models on it.
import {course,FLAGSHIP} from '../../quantum/src/sim.mjs'
import {profile} from './course-profile.mjs'
import {distribution} from './race-dist.mjs'
test('the flagship route has S-curves, a crest and a technical section, and the other circuits are untouched',()=>{
 const p=profile(0)
 assert.ok(p.km>22&&p.km<23.5,'length '+p.km)
 assert.ok(p.turns>=16&&p.esses>=10,'turns '+p.turns+' esses '+p.esses)
 assert.ok(p.sharpKm>=.5,'sharp '+p.sharpKm)
 assert.ok(p.longestStraightM<450)
 const c=course(0,619,true),at=u=>c.points[Math.round(u*2048)]
 // A readable opening and a straight run to the exit: no sharp bend in the first or last 3 %.
 for(const q of c.points)if(q.u<.03||q.u>.965)assert.ok(Math.abs(q.k)<.3,'bend at '+q.u)
 assert.deepEqual(Object.keys(FLAGSHIP),['0'])
 assert.equal(Math.round(course(1,620,true).length),25238)
 assert.equal(Math.round(course(0).length),Math.round(course(0,619,false).length))
})
test('flagship placements: inactive last, a novice finishes mid-field, ordinary drivers win some, skilled win more',()=>{
 for(const stage of [2,10]){
  const d=distribution(stage,12),r=k=>d[k].ranks.split(' ').map(Number),mean=k=>r(k).reduce((a,n,i)=>a+n*(i+1),0)/12
  assert.equal(r('inactive')[5],12)
  assert.equal(d.novice.finished,'12/12');assert.ok(mean('novice')>=2&&mean('novice')<=4.5,'novice '+d.novice.ranks)
  assert.ok(r('ordinary')[0]>=2&&mean('ordinary')<mean('novice'),'ordinary '+d.ordinary.ranks)
  assert.ok(mean('skilled')<=mean('ordinary'),'skilled '+d.skilled.ranks+' ordinary '+d.ordinary.ranks)
 }
})
