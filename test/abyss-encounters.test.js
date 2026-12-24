import {endRace,gravityCore} from '../server/abyss-simulation.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {enableEncounters,createSimulation,publicState,stepSimulation,stepWing,continueAlone,encounterAt,BOSS_RULES,NEUTRAL_INPUT as idle} from '../server/abyss-simulation.js'
// Rules v13: a guardian's intro is 144 ticks; a major's follows the two-second finish and is 192.
const INTRO=BOSS_RULES.intro,RECOVERY=2*60+BOSS_RULES.majorIntro
const make=(n=1)=>enableEncounters(createSimulation(123,'blue',n,15,2))
function shot(s){
 const b=s.boss;b.entered=true;b.hp=1;b.y=120
 s.bullets.push({x:b.x+48,y:296,width:12,height:8,id:98765,vx:0,vy:0,damage:50})
}
test('all 32 stage gates and every major include a separate recovery',()=>{
 for(let i=1;i<=32;i++){
  const s=make(i);s.score=publicState(s).quota.of;s.loot=50;s.warp=1
  const tick=()=>stepSimulation(s,{...idle,extract:false})
  stepSimulation(s,{...idle,use:'warp',extract:true})
  assert.equal(s.status,'active');assert.equal(s.warp,1);assert.equal(s.encounter.phase,'intro')
  for(let n=0;n<INTRO;n++)tick()
  assert.equal(s.boss.kind,encounterAt(i).kind)
  shot(s);tick()
  if(i%4===0){
   assert.equal(s.encounter.phase,'recovery');assert.equal(s.stage,i)
   for(let n=0;n<RECOVERY;n++)tick()
   assert.equal(s.boss.kind,encounterAt(i,true).kind);shot(s);tick()
  }
  const loot=s.loot
  assert.equal(s.bossesDown,Number(i%4===0));assert.equal(s.stage,i);assert.equal(s.encounter.nextStage,i+1);assert(!publicState(s).extractReady)
  for(let n=0;n<350;n++)tick()
  assert.equal(s.loot,loot+1);assert(!s.bossShard);assert.equal(publicState(s).extractReady,true)
  stepSimulation(s,{...idle,use:'warp'});assert.equal(s.status,'extracted');assert.equal(s.stage,i+1)
 }
})
test('shared kill resolves once, pilot departure preserves major gate',()=>{
 const a=make(4),b=make(4);a.teamProgress=b.teamProgress=400
 const tick=()=>stepWing(a,b,idle,idle)
 for(let i=0;i<=INTRO;i++)tick()
 shot(a);shot(b);tick()
 assert.equal(a.loot,b.loot);assert.equal(a.loot,9)
 assert.equal(a.encounter.phase,'recovery');assert.equal(b.encounter.phase,'recovery')
 continueAlone(b)
 for(let i=0;i<RECOVERY;i++)stepSimulation(b,idle)
 assert.equal(b.boss.kind,'graviton')
 shot(b);stepSimulation(b,idle)
 assert.equal(b.loot,48);assert.equal(b.stage,4);assert.equal(b.encounter.nextStage,5);assert.equal(a.stage,4)
})
test('death loses cargo, attack warnings precede bounded fire, no duplicated resolution',()=>{
 const s=make(2);s.score=1000;s.loot=25
 let warned=false
 for(let n=0;n<2000;n++){
  stepSimulation(s,idle)
  if(s.boss?.warning)warned=true
  if(s.enemyBullets.length)assert(warned)
  assert(s.enemyBullets.length<=64)
 }
 assert(warned)
 s.player.hp=1;s.player.hurtUntil=0;s.enemyBullets.push({...s.player,vx:0,vy:0})
 stepSimulation(s,idle);assert.equal(s.status,'death');assert.equal(s.encounter.cleared,0)
})
test('major patterns have independent state and complete a full attack cycle',()=>{
 for(const stage of [4,8,12,16]){
  const s=make(stage)
  Object.assign(s.encounter,{phase:'recovery',until:1})
  const roles=new Set()
  let echo=false,defense=false,shattered=false,well=false,beam=false
  for(let i=0;i<650&&s.status==='active';i++){
   stepSimulation(s,idle)
   const b=s.boss
   if(!b)continue
   if(b.warning)roles.add(b.warning.mode)
   if(b.echoAt){assert.equal(b.segments.length,4);echo=true}
   if(b.kind==='graviton'&&b.warning)well=true
   if(b.kind==='graviton'&&b.openUntil>s.tick&&b.pulse){assert.equal(s.enemyBullets.length,0);beam=true}
   if(publicState(s).boss?.guarded)defense=true
   if(b.nodes.length&&b.entered&&!shattered){
    const n=b.nodes[0]
    if(n.y>0){
     s.bullets.push({x:n.x+10,y:n.y+10,vx:0,vy:0,width:12,height:12,damage:20})
     stepSimulation(s,idle);assert.equal(n.hp,0);assert(b.openUntil>s.tick);shattered=true
    }
   }
  }
  assert(roles.has(encounterAt(stage,true).attack))
  assert(stage===4?well&&beam:stage===8?echo:stage===12?shattered:defense)
 }
})
test('solo route choice advances immediately and cannot bypass encounters',()=>{
 const s=make()
 const command={...idle,use:'continue'}
 stepSimulation(s,command)
 assert.equal(s.encounter.phase,'wave')
 Object.assign(s.encounter,{phase:'choice',cleared:1,until:900})
 stepSimulation(s,command)
 assert.equal(s.encounter.phase,'wave')
 assert.equal(s.stageTick,s.tick)
})

test('timing out keeps legacy cargo but never banks an unextracted boss pickup',()=>{
 const s=make();s.score=publicState(s).quota.of;s.loot=21
 for(let i=0;i<=INTRO;i++)stepSimulation(s,idle)
 shot(s);stepSimulation(s,idle)
 const ordinary=s.loot
 for(let i=0;i<185;i++)stepSimulation(s,idle)
 assert.equal(s.bossCargo,1);assert.equal(s.loot,ordinary+1)
 stepSimulation(s,{...idle,use:'continue'})
 endRace(s,false)
 s.remaining=1;stepSimulation(s,idle);stepSimulation(s,idle)
 assert.equal(s.status,'timeout');assert.equal(s.loot,ordinary);assert.equal(s.lootLost,1)
})
// Web directive V1.8: the Rift Leviathan was the outlier among the majors (an on-curve
// ship usually died to it). It now holds still while exposed and fires no unmarked fan.
test('the Rift Leviathan holds its place through each exposed window and marks every aimed shot',()=>{
 const s=make(8)
 Object.assign(s.encounter,{phase:'recovery',until:1})
 let held=0,glided=0,volleys=0,last=null
 for(let i=0;i<2600&&s.status==='active';i++){
  const b=s.boss,before=b&&{x:b.x,index:b.attackIndex,open:s.tick+1<b.openUntil,warning:!!b.warning,count:s.enemyBullets.length}
  if(b?.entered)b.hp=Math.min(b.hp,Math.ceil(b.maxHP*.3)) // last phase from the first volley
  s.player.hp=s.player.maxHP
  stepSimulation(s,idle)
  if(!b||!before||s.boss!==b||!b.entered)continue
  if(before.open&&!before.warning&&!b.warning){assert.equal(b.x,before.x,'still while exposed');held++}
  else if(!before.warning&&!b.warning&&!before.open&&b.x!==before.x)glided++
  if(b.attackIndex>before.index){
   volleys++
   // Everything fired on the release tick is a column shot (straight down) or a ring
   // shot from the body: no bullet travels faster than the ring except down a marked column.
   const ring=4.25+3*.35
   for(const q of s.enemyBullets.slice(before.count)){
    const speed=Math.hypot(q.vx,q.vy)
    assert(Math.abs(q.vx)<1e-9&&q.vy===9||speed<=ring+1e-9,'unmarked fast shot '+speed.toFixed(2))
   }
  }
  last=b
 }
 assert(volleys>=6);assert(held>=6*30,'held '+held);assert(glided>0,'and it still glides between attacks')
 assert.equal(last.kind,'rift')
})
test('a core-hazard stage stays quiet for six seconds after it begins and after a race hands back to flight',()=>{
 for(const stage of [8,10,14]){
  for(const viaRace of [false,true]){
   const s=make(stage)
   if(viaRace){s.encounter.wormholeUntil=s.tick+960;assert.equal(endRace(s,true,3),true)}
   const from=s.tick
   let first=null
   for(let i=0;i<60*9&&s.status==='active';i++){
    s.invincible=s.tick+600
    stepSimulation(s,{...idle,fire:true,target:{x:600,y:600}})
    if(first===null&&gravityCore(s))first=(s.tick-from)/60
   }
   assert.ok(first>=5.9&&first<6.2,'stage '+stage+' core first seen at '+first)
   assert.ok(!s.collapse||(s.tick-from)/60>6,'stage '+stage+' lost early')
  }
 }
})
