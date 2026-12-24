import {endRace} from '../server/abyss-simulation.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {NEUTRAL_INPUT as idle,enableEncounters,createSimulation,stepSimulation,stepWing,singularityField} from '../server/abyss-simulation.js'
import {hull,launch,loadWarps,settle,repair,storeChrono} from '../server/abyss-progress.js'
import {chooseUnowned,FREE_WEIGHTS,BOOST_WEIGHTS} from '../server/abyss-respin.js'

function singularity(stage=4){
 const s=enableEncounters(createSimulation(123,'blue',stage,15,2))
 Object.assign(s.encounter,{phase:'recovery',until:1})
 s.enemies.push({role:'rock'})
 stepSimulation(s,idle)
 Object.assign(s.boss,{entered:true,y:250})
 return s
}
function position(s,d){
 const {x,y}=singularityField(s)
 s.player.x=x-s.player.width/2;s.player.y=y+d-s.player.height/2
}
test('the horizon drains the local clock, pulls the hull and inflicts tidal damage',()=>{
 const near=singularity(),middle=singularity(),far=singularity()
 position(near,50);position(middle,210);position(far,700)
 const hp=near.player.hp,y=middle.player.y
 for(const s of [near,middle,far])for(let i=0;i<10;i++)stepSimulation(s,idle)
 assert.ok(near.remaining<middle.remaining&&middle.remaining<far.remaining)
 assert.ok(near.player.hp<hp);assert.ok(middle.player.y<y)
 assert.equal(far.player.hp,hp)
 assert.equal(far.tick,near.tick)
})
test('the singularity owns an empty arena across tiers and all attack cycles',()=>{
 for(const stage of [4,20,36]){
  // Rules v13: under 34% the Warden adds a collapse that draws an idle ship in (below), so this
  // holds the hull at its post in the second phase. The orbiting debris are parts, not enemies.
  const s=singularity(stage),modes=new Set(),post={...s.player}
  s.boss.hp=Math.ceil(s.boss.maxHP*.5);s.invincible=2000
  for(let i=0;i<1000;i++){
   Object.assign(s.player,{x:post.x,y:post.y})
   stepSimulation(s,idle)
   if(s.boss.warning)modes.add(s.boss.warning.mode)
   assert.equal(s.enemies.length,0)
  }
  assert.equal(s.status,'active')
  assert.deepEqual([...modes],['well','ring'])
  assert.ok(s.boss.attackIndex>2)
  assert.equal(s.boss.nodes.filter(n=>n.part==='debris').length,4)
 }
})
test('under 34% the collapse draws in a ship that does not fly against it',()=>{
 const run=input=>{
  const s=singularity(),modes=new Set()
  s.boss.hp=5;s.invincible=5000
  for(let i=0;i<840&&s.status==='active';i++){stepSimulation(s,input);if(s.boss?.warning)modes.add(s.boss.warning.mode)}
  return {s,modes}
 }
 const still=run(idle)
 assert.ok(still.modes.has('collapse'));assert.equal(still.s.status,'death')
 // Holding the stick away from the well is enough: the pull is under half the ship's speed.
 const away=run({...idle,dy:1})
 assert.ok(away.modes.has('collapse'));assert.equal(away.s.status,'active')
})
test('winning slows world motion and the equipped clock without slowing player input',()=>{
 const s=singularity()
 s.boss.hp=0;stepSimulation(s,idle)
 assert.ok(s.chrono);assert.equal(s.stage,4)
 for(let i=0;i<120;i++)stepSimulation(s,idle)
 stepSimulation(s,{...idle,use:'continue'})
 endRace(s,false)
 s.nextSpawn=9999
 const start=s.remaining
 s.enemyBullets.push({x:0,y:0,width:2,height:2,vx:0,vy:10})
 const baseline=structuredClone(s);delete baseline.chrono
 for(let i=0;i<10;i++){stepSimulation(s,{...idle,dx:1});stepSimulation(baseline,{...idle,dx:1})}
 assert.equal(s.remaining,start-8)
 assert.ok(Math.abs(s.enemyBullets[0].y-72)<.001)
 assert.equal(s.player.x,baseline.player.x)
})
test('only surviving pilots earn the effect, including on the same tick as the kill',()=>{
 for(const lose of [true,false]){
  const a=singularity(),b=singularity()
  a.boss=b.boss;a.tick=b.tick=2
  if(lose){b.player.x+=155;b.player.hp=1;b.enemyBullets=a.enemyBullets=[{...b.player,vx:0,vy:0}]}
  a.boss.hp=0
  stepWing(a,b,idle,idle)
  assert.equal(a.chrono,true);assert.equal(!!b.chrono,!lose)
  assert.equal(b.status,lose?'death':'active')
 }
})
test('chrono persists at victory, survives extraction on this hull, and ends permanently on hull death',async()=>{
 const ship={shipNum:2,color:'blue'},other={shipNum:1,color:'red'}
 let progress={shards:213,hulls:{'1-red':{xp:100,stage:2},'2-blue':{xp:200,stage:4}}},writes=0
 const db={query:async(sql,a)=>{
  if(sql.startsWith('SELECT'))return {rows:[{progression:structuredClone(progress)}]}
  writes++;progress=JSON.parse(a[1])
 }}
 const s=singularity(),run={ship,simulation:s}
 s.boss.hp=0;stepSimulation(s,idle)
 await storeChrono(db,'test',run);await storeChrono(db,'test',run)
 assert.equal(writes,1);assert.equal(launch(progress,ship).chrono,true)
 assert.equal(launch(progress,other).chrono,undefined)
 s.status='extracted';settle(progress,run)
 const bank=progress.shards
 const next={ship,simulation:singularity()}
 // Pre-V3 launches retain their original wreck rules.
 delete next.simulation.encounter.repairable
 loadWarps(next,launch(progress,ship))
 assert.ok(next.simulation.chrono)
 position(next.simulation,10);next.simulation.player.hp=1
 stepSimulation(next.simulation,idle);settle(progress,next)
 assert.equal(hull(progress,ship).destroyed,true)
 assert.equal(hull(progress,ship).chrono,undefined)
 assert.equal(repair(progress,ship),false);assert.equal(launch(progress,ship),null)
 assert.equal(launch(progress,other).stage,2);assert.equal(progress.shards,bank)
})
test('all 21 rarity slots are weighted before choosing a frame',()=>{
 for(const [weights,rare] of [[FREE_WEIGHTS,5],[BOOST_WEIGHTS,13]]){
  const slots=Array.from({length:21},(_,i)=>chooseUnowned([],n=>n===21?i:0,weights))
  assert.equal(slots.filter(s=>!['red','green'].includes(s.color)).length,rare)
 }
})
test('lost V3 encounter disables the ship and permits the quoted repair without losing XP or saved stage',()=>{
 const ship={shipNum:1,color:'blue'}
 const inventory={shards:9000,hulls:{'1-blue':{stage:3,saved:true,xp:360,repairs:2}}}
 const s=singularity()
 s.status='death';s.player.hp=0;s.loot=53
 settle(inventory,{ship,simulation:s})
 const h=hull(inventory,ship)
 assert(h.disabled&&!h.destroyed&&h.cost>0)
 assert.equal(inventory.shards,9000)
 assert.equal(launch(inventory,ship).loaner,true)
 assert.equal(repair(inventory,ship),true)
 assert.equal(repair(inventory,ship),false)
 assert.equal(inventory.shards,9000-h.cost)
 assert.equal(hull(inventory,ship).stage,3)
 assert(hull(inventory,ship).xp>=360)
 assert.equal(hull(inventory,ship).repairs,3)
})
