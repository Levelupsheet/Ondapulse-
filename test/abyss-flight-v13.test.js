// Flight rules v13 (directive V2.0, package D: D-2 clock, D-3 intro, D-4 bosses, D-5 auto shield, D-7 gate).
// This file exists in both repositories with only its import paths changed.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import * as S from '../server/abyss-simulation.js'
import {makePilots} from './flight-pilots.js'
const {RULES_VERSION,CLOCK,SHIELD_COOLDOWN,BOSS_RULES,SENTINELS,SENTINEL_SHEETS,GATE_DURATION,GATE_OPENING,GATE_BAND,TICK_HZ,
 createSimulation,enableEncounters,stepSimulation,stepWing,publicState,leaveOrbit,wormholeGate,wormholeOpen,touchingGate,NEUTRAL_INPUT:idle}=S
const P=makePilots(S),HZ=TICK_HZ
const quiet=s=>{s.nextSpawn=s.nextTime=s.nextDrop=1e9;return s}
const bullet=s=>({x:s.player.x+s.player.width/2-5,y:s.player.y+s.player.height/2-9,width:10,height:18,vx:0,vy:0})
// One enemy shot lands on the ship this tick, whatever its brief invulnerability says.
const hit=(s,input=idle)=>{s.player.hurtUntil=0;s.enemyBullets.push(bullet(s));stepSimulation(s,input)}
const pickup=(s,kind)=>{s.powerups.push({kind,x:s.player.x,y:s.player.y,width:44,height:44,vy:0});stepSimulation(s,idle)}
const guardian=(stage=1,level=1)=>{
 const s=enableEncounters(createSimulation(123,'red',stage,level,0))
 s.score=publicState(s).quota.of
 while(!s.boss)stepSimulation(s,idle)
 return s
}

test('rules are v13 and the two copies of the simulation are byte-identical',t=>{
 assert.equal(RULES_VERSION,'abyss-fixed-step-v13')
 const mine=new URL('../server/abyss-simulation.js',import.meta.url),other=new URL('../../SheeT/src/abyss-simulation.js',import.meta.url)
 if(!existsSync(other))return t.skip('the other repository is not checked out beside this one')
 assert.ok(readFileSync(mine).equals(readFileSync(other)),'client and server abyss-simulation.js differ')
 for(const [a,b] of [['../server/abyss-loadout.js','../../SheeT/src/abyss-loadout.js']])
  assert.ok(readFileSync(new URL(a,import.meta.url)).equals(readFileSync(new URL(b,import.meta.url))),'abyss-loadout.js differs')
})

test('D-2 clock: the table of starting values',()=>{
 assert.deepEqual({...CLOCK},{start:80*HZ,stage:70*HZ,guardian:45*HZ,major:75*HZ,boss:15*HZ,quota:10*HZ,core:12*HZ,cores:2,cap:180*HZ})
 assert.equal(createSimulation(1,'red').remaining,80*HZ)
 assert.equal(enableEncounters(createSimulation(1,'red')).remaining,80*HZ)
 // A new stage tops the clock up to 70 s, and never takes time away.
 for(const [have,want] of [[5*HZ,70*HZ],[100*HZ,100*HZ]]){
  const s=enableEncounters(createSimulation(2,'red'))
  Object.assign(s.encounter,{phase:'choice',nextStage:2});s.remaining=have
  leaveOrbit(s);assert.equal(s.stage,2);assert.equal(s.remaining,want)
 }
 // A Chrono Core is worth 12 s and the clock stops at 180 s.
 const s=quiet(createSimulation(3,'red'));s.remaining=60*HZ
 pickup(s,'time');assert.equal(s.remaining,60*HZ-1+12*HZ)
 s.remaining=175*HZ;pickup(s,'time');assert.equal(s.remaining,180*HZ)
})
test('D-2 clock: at most two Chrono Cores fall in a stage',()=>{
 const s=enableEncounters(createSimulation(9,'red'));let seen=0
 for(let i=0;i<150*HZ&&s.status==='active';i++){
  s.remaining=60*HZ;s.invincible=s.tick+10;s.score=s.stageStart
  const before=s.timeSpawns;stepSimulation(s,idle);if(s.timeSpawns>before)seen++
 }
 assert.equal(seen,2);assert.equal(s.timeSpawns,2)
})
test('D-2 and D-3: the clock is frozen for an intro of 144 or 192 ticks, and arrival guarantees 45 s or 75 s',()=>{
 assert.equal(BOSS_RULES.intro,144);assert.equal(BOSS_RULES.majorIntro,192)
 // Guardian: the intro runs from the quota to the arrival.
 const s=enableEncounters(createSimulation(123,'red',4,3,0))
 s.remaining=20*HZ;s.score=publicState(s).quota.of
 stepSimulation(s,idle)
 let e=s.encounter,at=s.remaining
 assert.equal(e.phase,'intro');assert.equal(e.until-e.introFrom,144);assert.equal(publicState(s).encounter.introFrom,e.introFrom)
 let ticks=0
 while(!s.boss){assert.equal(s.remaining,at,'frozen');stepSimulation(s,idle);ticks++}
 assert.equal(ticks,144);assert.equal(s.remaining,CLOCK.guardian);assert.equal(s.boss.major,false)
 assert.ok(Math.abs(s.boss.enrageAt-(s.tick+BOSS_RULES.enrage))<=1,'enrage 60 s after the intro ends')
 for(let i=0;i<10;i++)stepSimulation(s,idle)
 assert.equal(s.remaining,CLOCK.guardian-10)
 // Major: stage 4's guardian falls, two seconds of finish, then 3.2 s of intro.
 const b=s.boss;s.invincible=1e9
 for(let i=0;i<90*HZ&&b.hp>0;i++){if(b.entered)b.hp=Math.min(b.hp,1);stepSimulation(s,P.a(s))}
 e=s.encounter;at=s.remaining
 assert.equal(e.phase,'recovery');assert.equal(e.introFrom,e.finishUntil);assert.equal(e.until-e.introFrom,192);assert.equal(e.finishUntil-s.tick,2*HZ)
 s.remaining=at=20*HZ
 while(s.boss===b||!s.boss){assert.equal(s.remaining,at,'frozen');stepSimulation(s,idle)}
 assert.equal(s.boss.major,true);assert.equal(s.remaining,CLOCK.major)
 assert.ok(Math.abs(s.boss.enrageAt-(s.tick+BOSS_RULES.majorEnrage))<=1,'enrage 90 s after the intro ends')
})
test('D-2 clock: a boss cleared adds 15 s in the encounter loop and in the classic campaign; a quota stage adds 10 s',()=>{
 const s=guardian();s.remaining=CLOCK.guardian
 const b=s.boss;let before=s.remaining
 for(let i=0;i<60*HZ&&s.boss===b&&b.hp>0;i++){if(b.entered&&s.encounter.phase==='boss')b.hp=Math.min(b.hp,1);before=s.remaining;stepSimulation(s,P.a(s))}
 assert.ok(b.hp<=0);assert.ok([CLOCK.boss,CLOCK.boss-1].includes(s.remaining-before),`boss bonus ${s.remaining-before}`)
 // Classic: stage 1 clears on quota.
 const c=quiet(createSimulation(15,'blue',1,12,4));c.remaining=30*HZ
 c.score=c.stageStart+S.STAGES[1].quota;stepSimulation(c,idle)
 assert.equal(c.stage,2);assert.equal(c.remaining,70*HZ) // +10 s, then topped up to the new stage's 70 s
 const d=quiet(createSimulation(15,'blue',1,12,4));d.remaining=100*HZ
 d.score=d.stageStart+S.STAGES[1].quota;stepSimulation(d,idle)
 assert.equal(d.remaining,100*HZ-1+CLOCK.quota)
})

test('D-5 auto shield: fires exactly once at the threshold, after the hit has landed in full',()=>{
 const s=quiet(createSimulation(4,'red',1,1,0));s.chargers=2
 const max=s.player.maxHP,half=Math.floor(max/2)
 assert.equal(publicState(s).shieldReady,0)
 while(s.player.hp>half+1){hit(s);assert.equal(s.chargers,2);assert.equal(s.shieldHits,0);assert.equal(s.shieldUp,undefined)}
 hit(s)
 assert.equal(s.player.hp,half,'the hit to half lands in full')
 assert.equal(s.chargers,1);assert.equal(s.shieldHits,2);assert.ok(s.buffs.shield>s.tick)
 assert.deepEqual(publicState(s).shieldUp,{seq:1,auto:true,tick:s.tick})
 for(let i=0;i<120;i++)stepSimulation(s,idle)
 assert.equal(s.chargers,1,'one charge, not two');assert.equal(s.shieldUp.seq,1)
 // The shield covers what follows.
 hit(s);assert.equal(s.player.hp,half);assert.equal(s.shieldHits,1)
})
test('D-5 auto shield: never during the 20 s cooldown, counted from when the shield ends',()=>{
 assert.equal(SHIELD_COOLDOWN,20*HZ)
 const s=quiet(createSimulation(4,'red',1,1,0));s.chargers=3
 s.player.hp=Math.floor(s.player.maxHP/2);stepSimulation(s,idle)
 assert.equal(s.chargers,2)
 hit(s);hit(s) // broken by its second hit
 const ended=s.tick-1
 assert.equal(s.shieldHits,0);assert.ok(!(s.buffs.shield>s.tick))
 assert.ok(Math.abs(s.shieldReady-(ended+SHIELD_COOLDOWN))<=1);assert.equal(publicState(s).shieldReady,s.shieldReady)
 const ready=s.shieldReady
 hit(s);assert.ok(s.player.hp<Math.floor(s.player.maxHP/2),'unprotected during the cooldown')
 s.player.regenAt=1e9
 while(s.tick<ready-1){stepSimulation(s,s.tick%2?{...idle,use:'charger'}:idle);assert.equal(s.chargers,2)}
 stepSimulation(s,idle);stepSimulation(s,idle)
 assert.equal(s.chargers,1);assert.equal(s.shieldUp.seq,2);assert.equal(s.shieldUp.auto,true)
 // A shield that runs its 12 s starts the same cooldown when it lapses.
 const until=s.buffs.shield
 while(s.tick<=until)stepSimulation(s,idle)
 assert.equal(s.shieldReady,until+SHIELD_COOLDOWN)
 for(let i=0;i<SHIELD_COOLDOWN-5;i++)stepSimulation(s,idle)
 assert.equal(s.chargers,1)
 for(let i=0;i<8;i++)stepSimulation(s,idle)
 assert.equal(s.chargers,0)
})
test('D-5 auto shield: nothing without a charge; a charge gained while low fires at once; a pickup shield starts the cooldown too',()=>{
 const s=quiet(createSimulation(4,'red',1,1,0));s.player.regenAt=1e9
 s.player.hp=2
 for(let i=0;i<30;i++)stepSimulation(s,idle)
 assert.equal(s.shieldHits,0);assert.equal(s.shieldUp,undefined)
 s.chargers=1;stepSimulation(s,idle)
 assert.equal(s.chargers,0);assert.equal(s.shieldHits,2);assert.equal(s.shieldUp.auto,true)
 // A shield from a pickup: no stored charge is spent while it runs or for 20 s after it ends.
 const q=quiet(createSimulation(5,'red',1,1,0));q.player.regenAt=1e9;q.player.hp=2
 pickup(q,'shield');assert.equal(q.shieldHits,2)
 q.chargers=1
 const until=q.buffs.shield
 while(q.tick<=until)stepSimulation(q,idle)
 assert.equal(q.shieldReady,until+SHIELD_COOLDOWN);assert.equal(q.chargers,1)
 while(q.tick<q.shieldReady-1){stepSimulation(q,idle);assert.equal(q.chargers,1)}
 stepSimulation(q,idle);stepSimulation(q,idle)
 assert.equal(q.chargers,0)
})
test("D-5: use:'charger' is an early manual trigger under the same cooldown, and each ship of a wing has its own",()=>{
 const s=quiet(createSimulation(4,'red',1,1,0));s.chargers=2
 stepSimulation(s,{...idle,use:'charger'})
 assert.equal(s.chargers,1);assert.equal(s.shieldUp.auto,false);assert.equal(s.player.hp,s.player.maxHP)
 stepSimulation(s,{...idle,use:'charger'});assert.equal(s.chargers,1,'not while a shield runs')
 hit(s);hit(s)
 const ready=s.shieldReady
 for(let i=0;i<300;i++)stepSimulation(s,{...idle,use:'charger'})
 assert.equal(s.chargers,1,'not during the cooldown')
 while(s.tick<ready)stepSimulation(s,idle)
 stepSimulation(s,{...idle,use:'charger'})
 assert.equal(s.chargers,0);assert.equal(s.shieldUp.seq,2)
 // Wing: the lead is low with a charge, the wingman is low without one.
 const a=quiet(createSimulation(8,'red',1,1,0)),b=quiet(createSimulation(8,'blue',1,1,0))
 a.chargers=1;a.player.hp=1;b.player.hp=1
 stepWing(a,b,idle,idle)
 assert.equal(a.chargers,0);assert.equal(a.shieldHits,2);assert.equal(b.shieldHits,0);assert.equal(b.shieldUp,undefined)
 assert.ok(!(b.buffs.shield>b.tick))
})

test('D-7 gate: opens in the middle band, shut for a second, then counts six',()=>{
 assert.equal(GATE_OPENING,HZ);assert.equal(GATE_DURATION,6*HZ)
 for(const side of [-1,1]){
  const s=enableEncounters(createSimulation(72,'green'))
  s.player.x=360-side*78-s.player.width/2
  Object.assign(s.encounter,{phase:'choice',nextStage:2})
  leaveOrbit(s)
  const opened=s.tick
  for(let i=0;wormholeOpen(s);i++){
   const g=wormholeGate(s)
   assert.deepEqual(publicState(s).gate,g)
   assert.equal(Math.sign(g.x-360),side,'far side from the pilot')
   assert.ok(g.y-g.radius>=GATE_BAND.top&&g.y+g.radius<=GATE_BAND.bottom,'inside the band')
   assert.ok(g.y-g.radius>1280*.4&&g.y+g.radius<1280*.7,'clear of the HUD and the dock')
   assert.equal(g.opening,i<GATE_OPENING);assert.equal(g.opensIn,Math.max(0,GATE_OPENING-i))
   if(g.opening){
    // Even a ship sitting in the mouth is not taken while it opens.
    const p=s.player,keep={x:p.x,y:p.y};Object.assign(p,{x:g.x-p.width/2,y:g.y-p.height/2})
    assert.equal(touchingGate(s),false);Object.assign(p,keep)
   }
   stepSimulation(s,idle)
  }
  assert.equal(s.tick-opened,GATE_OPENING+GATE_DURATION)
  assert.equal(publicState(s).gate,undefined)
 }
 const s=enableEncounters(createSimulation(72,'green'))
 Object.assign(s.encounter,{phase:'choice',nextStage:2});leaveOrbit(s)
 for(let i=0;i<GATE_OPENING;i++)stepSimulation(s,idle)
 const g=wormholeGate(s);assert.equal(g.opening,false)
 Object.assign(s.player,{x:g.x-s.player.width/2,y:g.y-s.player.height/2})
 assert.equal(touchingGate(s),true)
})

test('D-4 tables: every sentinel has a frozen sheet with three phases of moves, a warning and a window',()=>{
 assert.deepEqual(Object.keys(SENTINEL_SHEETS),Object.keys(SENTINELS))
 assert.deepEqual({armour:BOSS_RULES.armour,exposed:BOSS_RULES.exposed,thresholds:[...BOSS_RULES.thresholds],stagger:BOSS_RULES.stagger,enrage:BOSS_RULES.enrage,majorEnrage:BOSS_RULES.majorEnrage},
  {armour:.4,exposed:1.5,thresholds:[.67,.34],stagger:HZ,enrage:60*HZ,majorEnrage:90*HZ})
 assert.equal(BOSS_RULES.rage,.8) // a gap of 80% is 25% faster
 for(const [kind,sheet] of Object.entries(SENTINEL_SHEETS)){
  assert.ok(Object.isFrozen(sheet)&&Object.isFrozen(sheet.moves)&&Object.isFrozen(sheet.moves[2]),kind)
  assert.equal(sheet.moves.length,3);assert.ok(sheet.warning>=40,'a readable warning');assert.ok(sheet.exposure>=100)
  assert.ok(sheet.moves[1].length>=sheet.moves[0].length&&sheet.moves[2].length>=sheet.moves[1].length)
  assert.throws(()=>{sheet.warning=1})
 }
})
test('D-4 armour: 40% outside the window, 150% inside; stagger at 67% and 34% with a supply drop; enrage on time',()=>{
 const shot=s=>{const b=s.boss;s.bullets.push({x:b.x+b.width/2-5,y:b.y+b.height/2,width:10,height:22,vx:0,vy:0,damage:1,pierce:0,id:1e6+s.tick})}
 const s=guardian();s.invincible=1e9
 const b=s.boss
 for(let i=0;i<600&&!b.entered;i++)stepSimulation(s,idle)
 assert.equal(b.entered,true)
 let closed=null,open=null
 for(let i=0;i<900&&(closed===null||open===null);i++){
  b.hp=b.maxHP;b.remainder=0 // damage is kept in hundredths of a hull point
  const view=publicState(s).boss,hp=b.hp
  s.bullets=[];shot(s);stepSimulation(s,idle)
  const took=(hp-b.hp)*100+b.remainder
  if(took>0&&!view.staggered){if(view.open&&s.tick<b.openUntil)open=took;else if(!view.open&&s.tick>b.openUntil+1&&!publicState(s).boss.open)closed=took}
 }
 assert.ok(closed>0&&open>0);assert.ok(Math.abs(open/closed-1.5/.4)<.05,`open ${open} closed ${closed}`)
 // Stagger.
 for(const [at,phase] of [[.67,2],[.34,3]]){
  b.hp=Math.ceil(b.maxHP*at)-1;const drops=s.powerups.filter(u=>u.kind===BOSS_RULES.supply).length
  s.bullets=[];stepSimulation(s,idle);stepSimulation(s,idle)
  const view=publicState(s).boss
  assert.equal(view.phase,phase);assert.equal(view.staggered,true);assert.equal(view.stagger.until-view.stagger.at,BOSS_RULES.stagger)
  assert.equal(s.powerups.filter(u=>u.kind===BOSS_RULES.supply).length,drops+1,'one small supply')
  const until=view.stagger.until,shots=s.enemyBullets.length
  while(s.tick<until-1){stepSimulation(s,idle);assert.equal(publicState(s).boss.warning,null);assert.ok(s.enemyBullets.length<=shots)}
  stepSimulation(s,idle);stepSimulation(s,idle)
  assert.equal(publicState(s).boss.staggered,false)
  for(let i=0;i<200;i++)stepSimulation(s,idle)
  assert.equal(s.powerups.filter(u=>u.kind===BOSS_RULES.supply).length<=drops+1,true,'and only one')
 }
 assert.equal(publicState(s).boss.enraged,s.tick>=b.enrageAt)
 s.tick=b.enrageAt-1;assert.equal(publicState(s).boss.enraged,false)
 s.tick=b.enrageAt;assert.equal(publicState(s).boss.enraged,true)
})

// Scripted pilots, flown through the public step function on a starting hull (red, no gear,
// the level the stage recommends). a: dodges and fires only into windows. b: holds fire and
// never moves. c: holds fire and only dodges. Bands are the directive's: 25-35 s and 60-90 s.
const BAND={false:[25,35],true:[60,90]}
for(const [kind,[stage,isMajor]] of Object.entries(P.FIRST).filter(([,[,m]])=>true||!m)){
 const [low,high]=BAND[isMajor]
 test(`${SENTINELS[kind].name}: a skilled pilot wins in ${low}-${high} s, a parked one dies with it above half, a dodger takes over twice as long or fails`,()=>{
  const a=P.fight({stage,major:isMajor,pilot:P.a})
  assert.equal(a.status,'won',JSON.stringify(a))
  assert.ok(a.seconds>=low&&a.seconds<=high,`a took ${a.seconds}s`)
  assert.deepEqual(a.phases,[1,2,3])
  const b=P.fight({stage,major:isMajor,pilot:P.b})
  assert.equal(b.status,'death',JSON.stringify(b));assert.ok(b.left>.5,`boss at ${b.left}`);assert.equal(b.half,null)
  const c=P.fight({stage,major:isMajor,pilot:P.c,clock:'free',limit:2*high+1})
  assert.ok(c.status!=='won',`c won in ${c.seconds}s`)
  if(c.status==='unfinished')assert.ok(c.seconds>2*high)
 })
}
test('an ordinary stage leaves time on the clock and the hull intact',()=>{
 const r=P.stage({stage:1})
 assert.equal(r.status,'cleared',JSON.stringify(r))
 assert.ok(r.inHand>=20&&r.inHand<=60,`in hand ${r.inHand}`)
})
