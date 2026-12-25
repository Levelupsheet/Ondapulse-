// Directive V2.0 G-2 and G-4: hazards placed for each race from its layout, jump-wells that drop
// a racer who is not boosting, a richer boost economy, a shorter race and a guarded finish.
import test from 'node:test'
import assert from 'node:assert/strict'
import {race,tick,bot,order,specs,RACE_RULES,JUMP,BOOST,FLOW,FINAL_GUARD,POWERS,FIELD,rivalPace,rivalAce} from '../quantum/src/sim.mjs'
import {rollingGrid,circuitFor,rivalLevel,LAYOUT} from '../quantum/src/wormhole.mjs'
import {layoutFor} from '../server/wormhole.js'

const stages=[2,3,4,5,6,7,8,9,12,16]
const grid=(stage,layout)=>rollingGrid(race(circuitFor(stage),1,'Quick Race',1,[[1,'blue']]),stage,layout)
const hazards=c=>c.zones.filter(z=>['well','jumpwell','meteor','beam'].includes(z.kind))
// The rules' own driver for the line, with the boost decided here.
function drive(g,boost,limit=240){
 const p=g.cars[0],c=g.c
 for(let n=0;n<limit*60&&!p.done;n++){
  const b=bot(g,p),z=c.zones[p.zone%20],d=z.s-p.s
  tick(g,[[b[0],1,0,boost(z,d,p),0,0]])
 }
 return p
}
const atLip=(z,d)=>z.kind==='jumpwell'&&d>=0&&d<210

test('the race rules are version 3 and the layout is the same for the same seed, different for another',()=>{
 assert.equal(RACE_RULES,'wormhole-race-v3')
 const a=grid(4,12345).c.zones,b=grid(4,12345).c.zones
 assert.deepEqual(a,b)
 const seen=new Set()
 for(let seed=1;seed<=24;seed++)seen.add(grid(4,seed).c.zones.map(z=>z.kind[0]+Math.round(z.s)).join())
 assert.ok(seen.size>=20,'24 seeds gave '+seen.size+' layouts')
 // No seed is the stage's default on both sides (a wing race, a local run).
 assert.deepEqual(grid(6).c.zones,grid(6,6*7919+1).c.zones)
})

test('placement: counts by stage, clear of the start and the exit, spaced, and jump-wells on the straight',()=>{
 for(const stage of stages)for(let seed=1;seed<=20;seed++){
  const c=grid(stage,seed*7717+stage).c,span=c.length-c.start,h=hazards(c),where=stage+'/'+seed
  const holes=h.filter(z=>z.kind==='well'||z.kind==='jumpwell').length,jumps=h.filter(z=>z.kind==='jumpwell').length
  assert.equal(holes,LAYOUT.holes(stage),where);assert.equal(jumps,LAYOUT.jumps(stage),where)
  assert.ok(holes>=3&&holes<=5&&jumps>=1&&jumps<=3)
  assert.equal(c.zones.length,20)
  for(let i=1;i<20;i++)assert.ok(c.zones[i].s>c.zones[i-1].s,where)
  for(const z of h){
   assert.ok(z.s>=c.start+span*LAYOUT.clear[0],where+' early '+z.kind);assert.ok(z.s<=c.length-span*LAYOUT.clear[1],where+' late '+z.kind)
   assert.ok(Math.abs(z.x)+z.b<=c.w+.01)
  }
  for(let i=1;i<h.length;i++)assert.ok(h[i].s-h[i-1].s>=span*LAYOUT.apart,where+' gap '+((h[i].s-h[i-1].s)/span).toFixed(3))
  // An ordinary black hole sits to one side; a jump-well spans the track and has room to land.
  for(const z of h)if(z.kind==='well')assert.ok(Math.abs(z.x)>=c.w*.4)
  for(const z of h)if(z.kind==='jumpwell'){
   assert.equal(z.x,0);assert.equal(z.b,c.w)
   const next=c.zones[c.zones.indexOf(z)+1];assert.ok(!next||next.s>z.s+JUMP.gap+200)
   for(const item of c.items)assert.ok(item.s<z.s-80||item.s>z.s+JUMP.gap+60,'no pod over the gap')
   // The straightest places on the route: no bend a ship cannot hold at boost speed.
   for(let s=z.s-JUMP.warn;s<=z.s+JUMP.gap;s+=20)assert.ok(Math.abs(c.at(s).k)<.5,where+' bend '+c.at(s).k.toFixed(2))
  }
  assert.ok(span<=LAYOUT.distance+1&&span>=17000,'race distance '+span)
 }
})

test('a racer who boosts at the lip clears every jump-well on every route and never falls',()=>{
 for(const stage of stages)for(const seed of [3,11]){
  const g=grid(stage,seed*131+stage),p=drive(g,atLip),jumps=g.c.zones.filter(z=>z.kind==='jumpwell').length
  assert.ok(p.done>0,'stage '+stage);assert.equal(p.cleared,jumps,'stage '+stage+' seed '+seed);assert.equal(p.falls||0,0)
 }
})

test('a racer who never boosts falls into every jump-well, is set down past it, and still finishes',()=>{
 for(const stage of stages){
  const g=grid(stage,stage*17+1),p=drive(g,()=>0),jumps=g.c.zones.filter(z=>z.kind==='jumpwell').length
  assert.ok(p.done>0,'stage '+stage);assert.equal(p.falls,jumps,'stage '+stage);assert.equal(p.cleared||0,0)
 }
})

test('a fall costs between two and a half and three seconds, an Aegis shortens it, and nothing strikes a falling ship',()=>{
 const alone=boost=>{const g=grid(2,77);for(const q of g.cars.slice(1))q.out=1;return drive(g,boost)}
 const clear=alone(atLip),fell=alone(()=>0)
 const lost=(fell.done-clear.done)/fell.falls
 assert.ok(lost>=2.4&&lost<=3.1,'lost '+lost.toFixed(2))
 // The fall itself, step by step.
 const g=grid(2,77),p=g.cars[0],z=g.c.zones.find(q=>q.kind==='jumpwell'),index=g.c.zones.indexOf(z)
 for(const q of g.cars.slice(1))q.out=1
 p.zone=index;p.s=z.s-30;p.v=250;p.itemIndex=g.c.items.filter(i=>i.s<p.s).length
 while(!p.fall)tick(g,[[0,1,0,0,0,0]])
 assert.equal(p.s,z.s);assert.equal(p.v,0)
 assert.ok(Math.abs(p.fall.until-p.fall.at-JUMP.fall[0])<1e-9)
 const hull=p.h;g.shots=[{s:p.s-5,x:p.x,v:400,by:1,to:0,life:1}]
 let ticks=0;while(p.fall){tick(g,[[1,1,0,1,0,0]]);ticks++}
 assert.equal(p.h,hull,'a falling ship is not struck')
 assert.ok(Math.abs(ticks/60-JUMP.fall[0])<.05)
 assert.ok(Math.abs(p.s-(z.s+JUMP.gap))<5);assert.equal(p.falls,1);assert.ok(p.immune>0&&p.turbo>0)
 assert.ok(g.fx.some(e=>e.kind==='jump-fall')&&g.fx.some(e=>e.kind==='jump-reset'))
 // With an Aegis running the reset comes sooner.
 const h=grid(2,77),q=h.cars[0],y=h.c.zones.find(k=>k.kind==='jumpwell')
 q.zone=h.c.zones.indexOf(y);q.s=y.s-30;q.v=250;q.active={kind:'Aegis',until:99,span:5}
 while(!q.fall)tick(h,[[0,1,0,0,0,0]])
 assert.ok(Math.abs(q.fall.until-q.fall.at-JUMP.fall[1])<1e-9);assert.ok(JUMP.fall[1]<JUMP.fall[0])
})

test('the charging strip means nobody reaches the lip without boost, even jammed and empty',()=>{
 const g=grid(4,5),p=g.cars[0],z=g.c.zones.find(q=>q.kind==='jumpwell')
 for(const q of g.cars.slice(1))q.out=1
 p.zone=g.c.zones.indexOf(z);p.s=z.s-JUMP.warn-20;p.v=260;p.e=0;p.jam=g.t+30
 while(!p.fall&&!p.cleared)tick(g,[[0,1,0,z.s-p.s<210,0,0]])
 assert.equal(p.cleared,1);assert.ok(g.fx.some(e=>e.kind==='jump-clear'))
 assert.ok(p.air===JUMP.air&&p.jump>g.t)
})

test('boost refills at six a second, more for a near miss, a clean jump and a slipstream',()=>{
 assert.equal(BOOST.refill,6)
 const g=grid(2,9),p=g.cars[0];for(const q of g.cars.slice(1))q.out=1
 p.e=10;for(let i=0;i<60;i++)tick(g,[[0,1,0,0,0,0]])
 assert.ok(Math.abs(p.e-16)<.01,'one second gave '+(p.e-10))
 // Behind a rival, in its line.
 const h=grid(2,9),a=h.cars[0],b=h.cars[1];for(const q of h.cars.slice(2))q.out=1
 a.e=10;a.x=b.x=0;b.s=a.s+20;b.v=a.v
 tick(h,[[0,1,0,0,0,0],[0,1,0,0,0,0]]);assert.equal(a.draft,true);assert.ok(a.e>10+BOOST.refill/60+1e-6)
 // Past a hazard by less than a ship's width.
 const n=grid(2,9),c=n.c,q=n.cars[0],z=c.zones.find(k=>k.kind==='meteor');for(const r of n.cars.slice(1))r.out=1
 q.zone=c.zones.indexOf(z);q.s=z.s-3;q.v=250;q.x=z.x+(z.x>0?-1:1)*(z.b+BOOST.nearBy-1);q.e=20;q.immune=0
 const hull=q.h;tick(n,[[0,1,0,0,0,0]])
 assert.equal(q.h,hull);assert.ok(q.e>=20+BOOST.near);assert.ok(n.fx.some(e=>e.kind==='near'))
})

test('clean driving raises top speed; a hit takes it away',()=>{
 const g=grid(3,4),p=g.cars[0];for(const q of g.cars.slice(1))q.out=1
 const top=specs[p.ship[0]-1][0]
 for(let i=0;i<60*(FLOW.build+6);i++){const b=bot(g,p);tick(g,[[b[0],1,0,0,0,0]]);if(p.hits)break}
 if(!p.hits){assert.equal(p.flow,1);assert.ok(p.v>top*1.02&&p.v<=top*(1+FLOW.top)+.5,'speed '+p.v+' top '+top)}
 p.flow=1;p.x=g.c.w;tick(g,[[1,1,0,0,0,0]]);assert.ok(p.flow<.05)
})

test('nobody is struck inside the last 300 m before the exit',()=>{
 const g=grid(2,3),c=g.c,p=g.cars[0],q=g.cars[1];for(const r of g.cars.slice(2))r.out=1
 p.zone=q.zone=20;p.itemIndex=q.itemIndex=18
 q.s=c.length-FINAL_GUARD+20;q.v=200;p.s=q.s-60;p.v=200;p.stored='EMP';p.charge=1
 const hull=q.h,speed=q.v
 tick(g,[[0,1,0,0,0,1],[0,1,0,0,0,0]])
 assert.ok(!(q.jam>g.t));assert.ok(g.fx.some(e=>e.kind==='EMP'&&e.blocked&&e.final))
 g.shots=[{s:q.s-6,x:q.x,v:q.v+200,by:0,to:1,life:1}]
 tick(g,[[0,1,0,0,0,0],[0,1,0,0,0,0]])
 assert.equal(q.h,hull);assert.ok(g.fx.some(e=>e.kind==='Seeker'&&e.final))
 assert.equal(POWERS.Seeker.damage,22)
})

// Rules v3 (issue W-61): the first stages are a gentler field that often misjudges the jump, so its
// best time is slower there; from the middle stages some races have an ace, which is quicker.
test('rivals finish every race, the best of them in 45 to 66 seconds, and judge the jump less well early on',()=>{
 let early=0,late=0
 for(const stage of stages)for(const seed of [1,2]){
  const g=grid(stage,seed*53+stage)
  for(let n=0;n<60*200&&g.cars.slice(1).some(q=>!q.done);n++)tick(g,[[0,0,0,0,0,0]])
  const rivals=g.cars.slice(1)
  assert.ok(rivals.every(q=>q.done>0),'stage '+stage)
  const best=Math.min(...rivals.map(q=>q.done));assert.ok(best>=45&&best<=66,'stage '+stage+' best '+best.toFixed(1))
  // Without an ace the best rival is no quicker than version 2's was.
  if(!rivalAce(g))assert.ok(best>=54,'stage '+stage+' best without an ace '+best.toFixed(1))
  const falls=rivals.reduce((a,q)=>a+(q.falls||0),0);if(stage<=3)early+=falls;if(stage>=9)late+=falls
 }
 for(let seed=3;seed<=10;seed++){
  const g=grid(2,seed*53+2)
  for(let n=0;n<60*200&&g.cars.slice(1).some(q=>!q.done);n++)tick(g,[[0,0,0,0,0,0]])
  early+=g.cars.slice(1).reduce((a,q)=>a+(q.falls||0),0)
 }
 // Twelve first-stage races, five rivals, one jump-well each: about one rival in four falls.
 assert.ok(early>=6&&early<=30,'rivals often fall at the first levels: '+early);assert.equal(late,0)
})

test('rival pace comes from the table: never above the hull, ordered by seat, the same wherever the pilot is',()=>{
 assert.equal(FIELD.pace.length,FIELD.levels.length);assert.equal(FIELD.ace.chance.length,FIELD.levels.length);assert.equal(FIELD.ace.pace.length,FIELD.levels.length)
 for(const row of FIELD.pace){
  assert.equal(row.length,5)
  for(let j=0;j<5;j++){assert.ok(row[j]>.7&&row[j]<=1);if(j)assert.ok(row[j]<row[j-1],'the field is ordered front to back')}
 }
 for(const [i,pace] of FIELD.ace.pace.entries()){assert.ok(pace<=1&&pace>=FIELD.pace[i][FIELD.ace.seat]);if(i)assert.ok(pace>=FIELD.ace.pace[i-1]&&FIELD.ace.chance[i]>=FIELD.ace.chance[i-1])}
 assert.equal(FIELD.ace.chance[0],0,'no ace in the first race')
 for(let stage=2;stage<=20;stage++)for(let layout=1;layout<=40;layout++){
  const g={level:rivalLevel(stage),layout:layout*7717+stage}
  for(let i=1;i<=5;i++){
   const pace=rivalPace(g,{i})
   assert.ok(pace>.7&&pace<=1,'stage '+stage+' car '+i+' pace '+pace)
   // Only the seat and the race decide it: not where the car is, how fast, or who is ahead.
   assert.equal(rivalPace(g,{i,s:9000,v:400,x:3,h:1,e:0}),pace)
   if((i+4)%5!==FIELD.ace.seat)assert.equal(pace,rivalPace({...g,layout:g.layout+1},{i}),'only the ace seat varies from race to race')
  }
 }
 // The front runner of the last stages is quicker than the first stage's, and an ace is quicker still.
 const first={level:rivalLevel(2),layout:1},last={level:rivalLevel(12),layout:1}
 assert.ok(rivalPace(last,{i:1})>rivalPace(first,{i:1}))
 const hot=[...Array(200).keys()].map(n=>({level:rivalLevel(12),layout:n*977+12})).find(rivalAce)
 assert.equal(rivalPace(hot,{i:2}),1);assert.ok(rivalPace(hot,{i:1})<1)
})

test('an ace is settled by the layout alone: none in the first two stages, more often as stages rise',()=>{
 const share=stage=>{let n=0;for(let i=1;i<=400;i++)n+=rivalAce({level:rivalLevel(stage),layout:(Math.imul(i,2654435761)^stage*40503)>>>0});return n/400}
 assert.equal(share(2),0);assert.equal(share(3),0)
 const mid=share(6),late=share(12)
 assert.ok(mid>.15&&mid<.45,'stage 6 '+mid);assert.ok(late>.5&&late<.8,'stage 12 '+late);assert.ok(late>mid)
 for(let layout=1;layout<=100;layout++)assert.equal(rivalAce({level:rivalLevel(30),layout}),rivalAce({level:rivalLevel(12),layout}),'the last level is the ceiling')
 // The page and the server build the same race from the same layout, ace included.
 const a=grid(12,4242),b=grid(12,4242);assert.equal(rivalAce(a),rivalAce(b));assert.equal(a.layout,4242)
 // A race with an ace is won by a quicker rival than one without.
 const best=g=>{for(let n=0;n<60*200&&g.cars.slice(1).some(q=>!q.done);n++)tick(g,[[0,0,0,0,0,0]]);return Math.min(...g.cars.slice(1).map(q=>q.done))}
 const times={true:[],false:[]}
 for(let seed=1;seed<=12;seed++){const g=grid(12,seed*977+12);times[rivalAce(g)].push(best(g))}
 assert.ok(times.true.length>=3&&times.false.length>=2,'both kinds among twelve layouts')
 const mean=a=>a.reduce((x,y)=>x+y,0)/a.length
 assert.ok(mean(times.true)<mean(times.false)-3,'ace '+mean(times.true).toFixed(1)+' no ace '+mean(times.false).toFixed(1))
})

// The balance the table is tuned for (docs/abyss/RACE_RULES_V2.md, version 3), on two scripted
// pilots who hold the rules' own line. These are models: the bounds are loose on purpose.
test('boosting only at the jump-wells wins some first races and none late; burning boost on every straight wins fewer as stages rise',()=>{
 function place(stage,layout,skill,boost){
  const g=grid(stage,layout),p=g.cars[0],c=g.c
  for(let n=0;n<240*60&&!p.done;n++){
   const keep=g.level;g.level=skill;const b=bot(g,p);g.level=keep
   const z=c.zones[p.zone%20]
   tick(g,[[b[0],1,0,boost(z,z.s-p.s,p),0,0]])
  }
  assert.ok(p.done>0);return order(g).indexOf(p)+1
 }
 const every=(z,d,p)=>atLip(z,d)||p.e>20
 const tally=(list,skill,boost)=>{const ranks=[0,0,0,0,0,0];for(const stage of list)for(let seed=1;seed<=8;seed++)ranks[place(stage,seed*7717+stage,skill,boost)-1]++;return ranks}
 const early=tally([2,3],2,atLip),late=tally([11,12,13],2,atLip)
 assert.ok(early[0]>=4,'jump-only, first two stages: '+early);assert.equal(early[4]+early[5],0)
 assert.ok(late[0]<=2,'jump-only, last stages: '+late);assert.equal(late[5],0,'never last')
 assert.ok(late[2]+late[3]>=12,'mid-pack late: '+late)
 const fast=tally([2,3],5,every),hard=tally([11,12,13],5,every)
 assert.ok(fast[0]>=14,'burner, first two stages: '+fast)
 assert.ok(hard[0]>=5&&hard[0]<=19,'burner, last stages: '+hard);assert.ok(hard[0]/24<fast[0]/16)
 assert.equal(hard[3]+hard[4]+hard[5],0)
})

test('the server names a layout for each race and it differs from race to race',()=>{
 const seen=new Set()
 for(let i=0;i<50;i++)seen.add(layoutFor({sequence:i},2,1700000000000+i*4000))
 assert.equal(seen.size,50)
 for(const v of seen)assert.ok(Number.isInteger(v)&&v>=0&&v<2**32)
})
