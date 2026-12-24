import test from 'node:test'
import assert from 'node:assert/strict'
import {race,bot,tick,order,POWERS,POD_RESPAWN,STRUCK_GUARD} from '../../quantum/src/sim.mjs'
import {circuitFor,rollingGrid} from '../../quantum/src/wormhole.mjs'

// Rolling wormhole race as the flight embeds it. Car 0 is the pilot.
const grid=(stage=4)=>rollingGrid(race(circuitFor(stage),1,'Quick Race',1,[[1,'blue']]),stage)
const USE=[0,1,0,0,0,1],HOLD=[0,1,0,0,0,0]
// Put two cars on the same line, `gap` metres apart, away from zones and pods.
function pair(g,gap,dx=0){
 const [me,rival]=g.cars
 for(const car of g.cars){car.s=3000+car.i*400;car.x=0;car.v=180;car.immune=0}
 me.s=1000;rival.s=1000+gap;rival.x=dx
 g.c.items=[];return [me,rival]
}
const run=(g,seconds,input=HOLD)=>{for(let t=0;t<seconds*60;t++)tick(g,[input,...g.cars.slice(1).map(()=>HOLD)])}

test('the track offers all five power-ups and never the same one twice in a row',()=>{
 for(const stage of [2,4,6,8,12,16]){
  const kinds=grid(stage).c.items.map(item=>item.kind)
  assert.deepEqual([...new Set(kinds)].sort(),Object.keys(POWERS).sort(),'stage '+stage)
  assert.ok(kinds.every((kind,i)=>!i||kind!==kinds[i-1]),'stage '+stage)
 }
})

test('a seeker closes on the racer ahead, slows it and damages it; an Aegis blocks it',()=>{
 const g=grid(),[me,rival]=pair(g,160,9)
 me.stored='Seeker';me.charge=1
 const shield=rival.h
 run(g,1/60,USE)
 assert.equal(me.stored,null);assert.equal(g.shots.length,1);assert.equal(g.shots[0].to,rival.i)
 run(g,2.5)
 assert.equal(g.shots.length,0)
 assert.ok(rival.h<shield,'rival took damage');assert.equal(rival.hits,1)
 assert.ok(g.fx.some(e=>e.kind==='Seeker'&&e.by===0&&e.to===rival.i&&!e.blocked))

 const h=grid(),[a,b]=pair(h,160,9)
 a.stored='Seeker';a.charge=1;b.immune=6
 const before=b.h
 run(h,1/60,USE);run(h,2.5)
 assert.equal(b.h,before);assert.ok(h.fx.some(e=>e.kind==='Seeker'&&e.blocked))
})

test('an overcharged seeker fires twice and a seeker with nobody ahead flies straight and expires',()=>{
 const g=grid(),[me]=pair(g,160)
 me.stored='Seeker';me.charge=2
 run(g,1/60,USE);run(g,.5)
 assert.ok((g.fx||[]).filter(e=>e.kind==='Seeker').length+g.shots.length>=2)
 const h=grid(),[a]=pair(h,160)
 for(const car of h.cars)if(car!==a)car.s=a.s-500-car.i*50
 a.stored='Seeker';a.charge=1
 run(h,1/60,USE);assert.equal(h.shots[0].to,-1)
 run(h,4.5);assert.equal(h.shots.length,0);assert.equal((h.fx||[]).filter(e=>e.kind==='Seeker').length,0)
})

test('a mine arms behind the ship that dropped it and catches the next racer on that line only',()=>{
 const g=grid(),[me,rival]=pair(g,-200)
 me.stored='Mine';me.charge=1;rival.v=260
 const shield=rival.h
 run(g,1/60,USE)
 assert.equal(g.mines.length,1);assert.ok(g.mines[0].s<me.s)
 run(g,3)
 assert.equal(g.mines.length,0);assert.ok(rival.h<shield)
 assert.ok(g.fx.some(e=>e.kind==='Mine'&&e.to===rival.i))

 const h=grid(),[a,b]=pair(h,-200,14)
 a.stored='Mine';a.charge=1;b.v=260
 const before=b.h
 run(h,1/60,USE);run(h,3)
 assert.equal(b.h,before,'a racer on another line passes it');assert.equal(h.mines.length,1)

 const k=grid(),[c]=pair(k,-200,14)
 c.stored='Mine';c.charge=2
 run(k,1/60,USE);assert.equal(k.mines.length,3)
})

test('EMP jams the drive of every rival in range and reports who it caught',()=>{
 const g=grid(),[me,rival]=pair(g,120)
 me.stored='EMP';me.charge=1;rival.e=100
 const speed=rival.v
 run(g,1/60,USE)
 assert.ok(rival.v<speed*.6);assert.ok(rival.jam>g.t);assert.equal(me.caught,1)
 // Jammed: the boost button does nothing until the drive recovers.
 tick(g,[HOLD,[0,1,0,1,0,0]]);assert.equal(rival.fire,false)
 run(g,POWERS.EMP.jam[0]+.2)
 tick(g,[HOLD,[0,1,0,1,0,0]]);assert.equal(rival.fire,true)
 assert.ok(g.fx.some(e=>e.kind==='EMP-wave'&&e.range===POWERS.EMP.range[0]))
})

test('a second pod overcharges the held item, and the back of the field collects overcharged',()=>{
 const g=grid(),me=g.cars[0]
 for(const car of g.cars){car.s=5000+car.i*300;car.x=0;car.v=170}
 me.s=980;me.x=0
 g.c.items=[{s:1000,x:0,kind:'Aegis'},{s:1300,x:0,kind:'EMP'}]
 for(const car of g.cars){car.itemIndex=car===me?0:2}
 run(g,.3)
 // Five rivals ahead: last place collects at charge 2.
 assert.equal(me.stored,'Aegis');assert.equal(me.charge,2)
 const front=grid(),lead=front.cars[0]
 for(const car of front.cars){car.s=500-car.i*60;car.x=14;car.v=120;car.itemIndex=2}
 lead.s=980;lead.x=0;lead.v=170;lead.itemIndex=0;lead.e=20
 front.c.items=[{s:1000,x:0,kind:'Aegis'},{s:1300,x:0,kind:'EMP'}]
 run(front,.3)
 assert.equal(lead.stored,'Aegis');assert.equal(lead.charge,1)
 const energy=lead.e
 run(front,2.2)
 assert.equal(lead.stored,'Aegis','the held item is kept');assert.equal(lead.charge,2);assert.equal(lead.pickup,'Overcharge')
 assert.ok(lead.e>energy)
 const shield=lead.h=10
 tick(front,[USE]);assert.equal(lead.h,shield+POWERS.Aegis.repair[1]);assert.equal(lead.active.kind,'Aegis');assert.equal(lead.active.span,POWERS.Aegis.immune[1])
})

test('rivals use every power-up they collect over a race, and the race still finishes',()=>{
 const used=new Set()
 for(const stage of [4,8,12]){
  const g=grid(stage),p=g.cars[0]
  const seen=g.cars.map(()=>0)
  while(g.t<600&&!g.cars.every(car=>car.done||car.out)){
   const keep=g.level;g.level=5;const b=bot(g,p);g.level=keep
   tick(g,[[b[0],1,0,b[3],0,b[5]]])
   for(const car of g.cars)if(car.usedAt&&car.usedAt!==seen[car.i]){seen[car.i]=car.usedAt;used.add(car.used)}
  }
  assert.ok(g.cars.every(car=>car.done),'stage '+stage+' finished at '+g.t.toFixed(1))
  assert.equal(order(g).length,6)
 }
 assert.deepEqual([...used].sort(),Object.keys(POWERS).sort())
})

test('a pod is taken by the first racer through it and returns later; a struck racer is briefly protected',()=>{
 const g=grid(),[me,rival]=g.cars
 for(const car of g.cars){car.s=5000+car.i*300;car.x=14;car.v=170;car.itemIndex=1}
 me.s=980;me.x=0;me.itemIndex=0;rival.s=960;rival.x=0;rival.itemIndex=0
 g.c.items=[{s:1000,x:0,kind:'Aegis'}]
 run(g,.4)
 assert.equal(me.stored,'Aegis');assert.equal(rival.stored,undefined,'the second racer finds the pod gone')
 assert.ok(g.taken[0]>g.t&&g.taken[0]<=g.t+POD_RESPAWN)
 const late=g.cars[2];late.s=990;late.x=0;late.itemIndex=0;g.t=g.taken[0]+.1
 run(g,.3);assert.equal(late.stored,'Aegis','the pod is back after the respawn time')

 const h=grid(),[a,b]=pair(h,160,0)
 a.stored='Seeker';a.charge=2
 run(h,1/60,USE);run(h,2.5)
 assert.equal(h.fx.filter(e=>e.kind==='Seeker'&&e.to===b.i&&!e.blocked).length,1,'the second shot of the volley does not land on a racer just struck')
 assert.ok(b.guard>h.t-STRUCK_GUARD)
})
