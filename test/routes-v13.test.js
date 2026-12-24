import test from 'node:test'
import assert from 'node:assert/strict'
import {createSimulation,enableEncounters,publicState,endRace,gravityCore,leaveOrbit,stepSimulation,touchingGate,wormholeGate,GATE_DURATION,GATE_OPENING,GATE_BAND,wormholeOpen,NEUTRAL_INPUT} from '../server/abyss-simulation.js'
import {worldFor,expedition,stepExpedition,walkingRoute} from '../server/expedition-sim.js'
import {course,race,tick} from '../quantum/src/sim.mjs'
import {rollingGrid,packDrive,unpackDrive} from '../quantum/src/wormhole.mjs'

// Rules v13 (directive V2.0, D-7): the gate no longer falls from under the HUD. It opens in
// the middle band on the far side of the pilot, is shut for a second, then counts six.
test('the portal opens in the middle band, counts only once open, and can be entered from either side while combat continues',()=>{
 for(const side of [-1,1])for(const join of [false,true]){
  const s=enableEncounters(createSimulation(72,'green'))
  const p=s.player
  p.x=360-side*78-p.width/2
  Object.assign(s.encounter,{phase:'choice',nextStage:2})
  leaveOrbit(s)
  const clock=s.remaining
  let g=wormholeGate(s),lastY=g.y,contact=null
  assert.equal((g.x-360)*side>0,true,'on the far side of the pilot')
  assert.equal(g.opening,true);assert.equal(g.opensIn,GATE_OPENING)
  assert(!touchingGate(s))
  for(let i=0;i<GATE_OPENING+GATE_DURATION;i++){
   const target=join?{x:g.x,y:g.y}:null
   stepSimulation(s,{...NEUTRAL_INPUT,fire:i<15,...(target?{target}:{})})
   if(i===75){assert(s.enemies.length);assert(s.shots>0);assert.equal(s.remaining,clock-76)}
   if(!wormholeOpen(s))break
   g=wormholeGate(s)
   assert(g.y>=lastY);assert(g.y-g.radius>=GATE_BAND.top&&g.y+g.radius<=GATE_BAND.bottom)
   assert.deepEqual(g,wormholeGate(publicState(s)));assert.deepEqual(publicState(s).gate,g)
   lastY=g.y
   if(g.opening)assert(!touchingGate(s),'shut while it opens')
   else if(touchingGate(s)){contact=i;break}
  }
  assert.equal(contact!==null,join)
  // The joining pilot was already in the mouth: it is let through on the tick the gate opens.
  if(join)assert.equal(contact,GATE_OPENING-1)
  else{assert(!wormholeOpen(s));assert.equal(s.remaining,clock-GATE_OPENING-GATE_DURATION)}
 }
})
test('a crossing singularity warns, pulls, allows escape, and consumes a lingering pilot',()=>{
 const s=enableEncounters(createSimulation(72,'green',2))
 s.tick=850;s.nextSpawn=s.nextDrop=5000
 assert(gravityCore(s).warning)
 s.tick=1245
 const c=gravityCore(s),p=s.player
 p.x=c.x-p.width/2+32;p.y=c.y-p.height/2
 const safe=structuredClone(s);safe.player.y-=145
 const clock=safe.remaining
 stepSimulation(s,NEUTRAL_INPUT)
 assert(s.collapse);assert(safe.remaining===clock)
 for(let i=0;i<60;i++){
  stepSimulation(s,NEUTRAL_INPUT)
  stepSimulation(safe,{...NEUTRAL_INPUT,dy:-1})
 }
 assert.equal(s.status,'death');assert.equal(safe.status,'active');assert(safe.remaining<clock-60)
})
test('every long circuit is navigable, with level scaling and three working pickups',()=>{
 let previous=0
 for(let id=0;id<8;id++){
  const g=rollingGrid(race(id,1,'Quick Race',1,[]),id+2)
  assert(g.c.length>course(id).length*1.6)
  assert(g.level>previous);previous=g.level
  const p=g.cars[0]
  for(const [i,item] of g.c.items.slice(0,3).entries()){
   Object.assign(p,{x:item.x,s:item.s-1,v:180,h:45,e:10,turbo:0,immune:0})
   const rival=g.cars[1]
   Object.assign(rival,{s:p.s+42,v:220,immune:0})
   tick(g,[[0,1,0,0,0,0]])
   assert.equal(p.itemIndex,i+1);assert.equal(p.stored,item.kind)
   tick(g,[[0,1,0,0,0,1]])
   assert.equal(p.stored,null)
   if(item.kind==='EMP')assert(rival.v<160)
   if(item.kind==='Aegis')assert(p.h>45&&p.immune>2)
   if(item.kind==='Hyperdrive')assert(p.turbo>2&&p.e===100)
  }
 }
})
test('distinct ground routes support component recovery and upgraded gear',()=>{
 const bosses=new Set()
 for(let stage=1;stage<=3;stage++){
  const map=worldFor(stage),s=expedition('scout',stage,{suit:2,pulse:2,rifle:2})
  bosses.add(map.boss);assert.equal(s.player.hp,144)
  assert.equal(s.planet,map.id)
  s.phase='active'
  for(let i=0;i<2400&&['active','return'].includes(s.phase);i++){
   const p=s.player,goal=s.shard||s.pad||s.enemies[0]||p
   const {next,length}=walkingRoute(p,goal)
   const dx=next.x-p.x,dz=next.z-p.z
   const factor=length>(s.phase==='return'?1:3)?1/(Math.hypot(dx,dz)||1):0
   // Step sideways out of anything that is marked; otherwise close in and use the whole kit.
   const marked=s.enemies.flatMap(e=>e.warn?.areas||[]).some(a=>Math.hypot(a.x-p.x,a.z-p.z)<a.r+.4)||(s.shots||[]).some(o=>Math.hypot(o.x-p.x,o.z-p.z)<2.2)
   const k=1/(Math.hypot(dx,dz)||1)
   stepExpedition(s,marked?{x:dz*k,z:-dx*k,buttons:31}:{x:dx*factor,z:dz*factor,buttons:s.phase==='return'?0:29})
  }
  assert.equal(s.phase,'extracted',map.id);assert(s.shardTaken);assert(s.loot.includes(2))
 }
 assert.equal(bosses.size,3)
})

test('manual throttle coasts to a stop while the five other racers finish',()=>{
 const idle=unpackDrive(packDrive([0,0,0,0,0,0]))
 assert.equal(idle[1],0)
 const game=rollingGrid(race(0,1,'Quick Race',1,[[2,'red']]),2)
 // The slowest rival of the strung-out field needs a little over 100 s on this course.
 for(let i=0;i<7800;i++)tick(game,[idle])
 assert.equal(game.cars[0].v,0)
 assert(!game.cars[0].done)
 assert(game.cars.slice(1).every(p=>p.done))
})
test('place grants wave progress once without creating score or loot',()=>{
 for(const [rank,percent] of [0,90,75,60,45,30,15].entries()){
  const s=enableEncounters(createSimulation(72,'red'))
  Object.assign(s.encounter,{phase:'choice',nextStage:2})
  leaveOrbit(s)
  const score=s.score,loot=s.loot
  assert(endRace(s,rank>0,rank))
  const {done,of}=publicState(s).quota
  assert.equal(done,Math.floor(percent/100*of))
  assert.equal(s.score,score)
  assert.equal(s.loot,loot)
  assert(!endRace(s,true,1))
 }
})
test('either suit can recover the wing without double counting pad time',()=>{
 for(const seat of ['player','ally','both']){
  const s=expedition('scout',1)
  s.ally=structuredClone(s.player)
  s.phase='return'
  const pad=worldFor(1).extraction
  for(const key of ['player','ally']){
   s[key].x=0;s[key].z=seat===key||seat==='both'?pad.z:0
  }
  const neutral={x:0,z:0,buttons:0}
  for(let i=1;i<pad.hold;i++)stepExpedition(s,neutral,neutral)
  assert.equal(s.phase,'return')
  stepExpedition(s,neutral,neutral)
  assert.equal(s.phase,'extracted')
 }
})

test('the gravity well crosses in one direction, clears the arena and returns from the other side',()=>{
 for(const stage of [3,8,10,14]){
  const s=enableEncounters(createSimulation(91,'blue',stage))
  s.stageTick=210
  const passes=[]
  let prev=null
  for(s.tick=s.stageTick;s.tick<s.stageTick+45*60;s.tick++){
   const c=gravityCore(s)
   if(s.tick<s.stageTick+360)assert.equal(c,null)
   if(c){
    if(!prev)passes.push([c])
    else assert((prev.x-c.x)*c.side>0)
    passes.at(-1)[1]=c
    if(s.tick%45===0)assert.deepEqual(publicState(s).core,c)
   }
   prev=c
  }
  assert.ok(passes.length>=2)
  for(const [start,finish] of passes.slice(0,2)){
   assert((start.x-360)*start.side>360+start.radius)
   assert((finish.x-360)*start.side < -360-finish.radius)
  }
  assert.equal(passes[0][0].side,-passes[1][0].side)
 }
})
