import test from 'node:test'
import assert from 'node:assert/strict'
import {KEEPER,MARSHAL,MATRIARCH,KITS,HZ,REST,expedition,stepExpedition} from '../server/expedition-sim.js'

// A Keeper alone on the deck, the pilot `gap` metres in front of it, nothing else alive.
function duel(stage=1,gap=5){
 const g=expedition('scout',stage);g.phase='active';g.wave=2;g.spawnAt=1
 stepExpedition(g,REST)
 const k=g.enemies.find(e=>e.type==='keeper')
 g.enemies=[k];k.x=0;k.z=-10;k.next=g.tick
 g.player.x=0;g.player.z=-10+gap
 return {g,k}
}
const until=(g,done,limit=400)=>{for(let i=0;i<limit&&!done();i++)stepExpedition(g,REST);assert(done(),'state reached')}

test('Kestrel Keeper repeats slam, slam, lance, then vents; the warning always leads by 31 ticks',()=>{
 const {g,k}=duel();g.player.max=g.player.hp=1e6
 const seen=[]
 for(let i=0;i<3;i++){
  until(g,()=>k.warn)
  assert.equal(k.warn.at-g.tick,KEEPER.lead);assert.equal(KEEPER.lead,31)
  seen.push([k.warn.kind,k.warn.areas.length]);until(g,()=>!k.warn)
 }
 assert.deepEqual(seen,[['slam',1],['slam',1],['lance',4]])
 assert.equal(k.open-g.tick,KEEPER.vent[0],'vents right after the lance')
 assert(g.events.some(e=>e.kind==='vent'&&e.end===k.open))
 const at={x:k.x,z:k.z};g.player.z=k.z+12
 for(let i=1;i<KEEPER.vent[0];i++){stepExpedition(g,REST);assert.equal(k.warn,null);assert.deepEqual({x:k.x,z:k.z},at,'holds still while venting')}
 until(g,()=>k.warn);assert.equal(k.warn.kind,'slam','the cycle starts again')
})
test('a lance runs down the line from the Keeper through the pilot: backing away is caught, a side step is clear',()=>{
 const L=KEEPER.lance
 for(const [name,input,hit] of [['back',{x:0,z:1,buttons:0},true],['side',{x:1,z:0,buttons:0},false],['still',REST,true]]){
  const {g,k}=duel();k.n=2
  until(g,()=>k.warn);assert.equal(k.warn.kind,'lance')
  const p0={x:g.player.x,z:g.player.z}
  assert.deepEqual(k.warn.areas.map(a=>[+a.x.toFixed(3),+(a.z-p0.z).toFixed(3),a.r]),L.reach.map(r=>[0,+(r*L.step).toFixed(3),L.r]))
  const hp=g.player.hp
  for(let i=0;i<KEEPER.lead;i++)stepExpedition(g,input)
  assert.equal(g.player.hp<hp,hit,name)
  const impacts=g.events.filter(e=>e.kind==='impact')
  assert.equal(impacts.length,4);assert.equal(impacts.every(e=>e.hit===true),hit,name+': impact events say whether the release hurt anyone')
  if(!hit)assert(impacts.every(e=>!('hit' in e)))
 }
})
test('the danger radius is exact: just inside is hit, just outside is not',()=>{
 for(const [offset,hit] of [[-.01,true],[.01,false]]){
  const {g,k}=duel()
  until(g,()=>k.warn);const a=k.warn.areas[0]
  for(let i=0;i<KEEPER.lead-1;i++)stepExpedition(g,REST)
  g.player.x=a.x+a.r+offset;g.player.z=a.z
  const hp=g.player.hp;stepExpedition(g,REST)
  assert.equal(k.warn,null);assert.equal(g.player.hp<hp,hit,String(offset))
 }
})
test('venting takes half again as much damage; the second phase ends a vent and adds two guards',()=>{
 const {g,k}=duel();g.player.max=g.player.hp=1e6
 k.n=2;until(g,()=>k.open>g.tick)
 const strike=()=>{const hp=k.hp;g.player.ready[0]=0;stepExpedition(g,{x:0,z:0,buttons:1});return hp-k.hp}
 const shot=KITS.vanguard.carbine.damage
 g.player.heat=0;assert.equal(strike(),Math.round(shot*KEEPER.exposed))
 until(g,()=>!(k.open>g.tick));g.player.heat=0;assert.equal(strike(),shot)
 k.n=2;k.warn=null;k.next=g.tick;until(g,()=>k.open>g.tick)
 k.hp=Math.floor(k.max/2)+5;strike()
 assert.equal(k.phase,2);assert.equal(k.open,0);assert.equal(g.enemies.length,3)
 assert.equal(KEEPER.vent[1]<KEEPER.vent[0],true)
})
test('Kestrel Keeper health is the tuned figure and still rises with the stage; other planets keep their bosses',()=>{
 assert.equal(duel(1).k.max,Math.round(550*KEEPER.hp));assert.equal(duel(4).k.max,Math.round(550*KEEPER.hp*1.27))
 // The other two worlds have bosses of their own since ground-v3 (test/ground-bosses.test.js),
 // each with its own health; every attack of theirs says its kind.
 for(const stage of [2,3]){
  const {g,k}=duel(stage);g.player.max=g.player.hp=1e6
  assert.equal(k.max,Math.round(550*[MARSHAL.hp,MATRIARCH.hp][stage-2]*(1+.09*(stage-1))))
  for(let i=0;i<4;i++){until(g,()=>k.warn);assert.notEqual(k.warn.kind,undefined);assert(!['lance','spin','panels'].includes(k.warn.kind));until(g,()=>!k.warn)}
 }
 assert.equal(HZ,30)
})

// Directive V2.0 F-5: three phases.
test('at 67% the Keeper calls two guards and its cycle gains a beam that sweeps round it',()=>{
 const {g,k}=duel(1,7);const p=g.player;p.max=p.hp=1e6
 k.hp=Math.floor(k.max*KEEPER.phases[0])+3;p.ready[0]=0
 stepExpedition(g,{x:0,z:0,buttons:1})
 assert.equal(k.phase,2);assert.equal(g.enemies.filter(e=>e.type==='guard').length,2);assert.equal(k.n,0)
 g.enemies=[k];k.n=3;k.next=g.tick;k.warn=null
 until(g,()=>k.warn)
 assert.equal(k.warn.kind,'spin');assert.equal(k.warn.at-g.tick,KEEPER.lead)
 // The beam starts off to one side of the pilot, not on them.
 const bearing=Math.atan2(p.x-k.x,p.z-k.z),off=Math.atan2(Math.sin(k.warn.yaw-bearing),Math.cos(k.warn.yaw-bearing))
 assert(Math.abs(Math.abs(off)-KEEPER.spin.start)<1e-9)
 assert(k.warn.areas.every(a=>Math.hypot(a.x-p.x,a.z-p.z)>a.r),'the opening line is clear of the pilot')
 until(g,()=>k.spin);assert(g.events.some(o=>o.kind==='spin'&&o.rate===KEEPER.spin.rate))
 const hp=p.hp,from=g.tick
 until(g,()=>!k.spin)
 assert.equal(g.tick-from,KEEPER.spin.life)
 assert.equal(hp-p.hp,24,'standing still is crossed once');assert(k.open>g.tick,'then it vents')
 // Walking ahead of the beam is never caught.
 const run=duel(1,7),q=run.g.player,b=run.k;q.max=q.hp=1e6
 b.phase=2;b.n=3;b.next=run.g.tick;until(run.g,()=>b.spin)
 for(let i=0;i<KEEPER.spin.life&&b.spin;i++){
  const d=Math.hypot(q.x-b.x,q.z-b.z)||1,tx=(q.z-b.z)/d*b.spin.dir,tz=-(q.x-b.x)/d*b.spin.dir
  // along the beam's direction of travel, eased back toward a 5 m orbit
  const pull=(5-d)*.5
  stepExpedition(run.g,{x:tx+(q.x-b.x)/d*pull,z:tz+(q.z-b.z)/d*pull,buttons:0})
 }
 assert.equal(q.hp,1e6)
})
test('at 34% strips of floor electrify a beat ahead, alternate, and its attacks chain',()=>{
 const P=KEEPER.panels
 const {g,k}=duel(1,7);const p=g.player;p.max=p.hp=1e6
 k.phase=2;k.hp=Math.floor(k.max*KEEPER.phases[1])+3;p.ready[0]=0
 stepExpedition(g,{x:0,z:0,buttons:1})
 assert.equal(k.phase,3);assert.equal(g.enemies.length,1,'no more guards')
 k.next=1e9;k.warn=null
 until(g,()=>k.panels)
 assert.equal(k.panels.at-g.tick,P.lead);assert.equal(k.panels.strips.length,3)
 assert.equal(g.events.filter(o=>o.kind==='panel').length,3)
 const first=k.panels.strips.map(z=>z.z),on=first.some(z=>Math.abs(z-p.z)<=P.width)
 const hp=p.hp;until(g,()=>!k.panels)
 assert.equal(hp-p.hp,on?P.damage:0)
 until(g,()=>k.panels)
 const second=k.panels.strips.map(z=>z.z)
 assert.notEqual(first.some(z=>Math.abs(z-p.z)<=P.width),second.some(z=>Math.abs(z-p.z)<=P.width),'where it was safe to stand is not safe twice running')
 // Standing between strips is safe.
 p.z=second[1]+P.gap/2;const safe=p.hp;until(g,()=>!k.panels);assert.equal(p.hp,safe)
 assert.equal(KEEPER.rest[2]<KEEPER.rest[1]&&KEEPER.rest[1]<KEEPER.rest[0],true)
})
test('the other bosses turn at 66% and 33% too, with no beam and no floor strips',()=>{
 for(const stage of [2,3]){
  const {g,k}=duel(stage,7);g.player.max=g.player.hp=1e6
  // Open, so the Marshal's aegis soaks nothing.
  const shoot=()=>{k.open=g.tick+9;k.next=g.tick+9;k.warn=null;g.player.ready[0]=0;g.player.heat=0;stepExpedition(g,{x:0,z:0,buttons:1})}
  k.hp=Math.floor(k.max*.7);shoot();assert.equal(k.phase,1)
  k.hp=Math.floor(k.max*.66)+3;shoot();assert.equal(k.phase,2)
  k.hp=Math.floor(k.max*.5);shoot();assert.equal(k.phase,2)
  k.hp=Math.floor(k.max*.33)+3;shoot();assert.equal(k.phase,3)
  k.hp=5;shoot();assert.equal(k.phase,3)
  for(let i=0;i<300;i++)stepExpedition(g,REST)
  assert(!k.spin&&!k.panels)
 }
})
