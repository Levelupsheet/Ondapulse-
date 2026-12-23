import test from 'node:test'
import assert from 'node:assert/strict'
import {expedition,stepExpedition,REST,HZ} from '../server/expedition-sim.js'

function arrival(pair=false){
 const s=expedition('scout',2)
 Object.assign(s,{phase:'active',wave:1,spawnAt:0,tick:109})
 Object.assign(s.player,{hp:1,x:-10,z:-4})
 if(pair)s.ally={...expedition('warden',2).player,hp:1}
 s.player.ready[1]=158
 stepExpedition(s,REST)
 return s
}

test('Frost Marshal arrival restores both suits once, even near a pulsing hazard',()=>{
 const s=arrival(true)
 for(const p of [s.player,s.ally]){
  assert.equal(p.hp,p.max)
  assert.ok(p.ready[1]<=s.tick)
  assert.ok(p.inv>=s.spawnAt+HZ)
 }
 while(s.spawnAt)stepExpedition(s,REST)
 assert.equal(s.enemies[0].type,'keeper')
 assert.equal(s.player.hp,s.player.max)
 const resumed=structuredClone(s)
 resumed.player.hp=20
 stepExpedition(resumed,REST)
 assert.equal(resumed.player.hp,20)
})

test('neutral Dodge clears an incoming slam, steering still controls the landing',()=>{
 const s=arrival()
 Object.assign(s.player,{x:-6,z:-12})
 while(!s.enemies[0]?.warn&&s.tick<350)stepExpedition(s,REST)
 const warn=s.enemies[0].warn
 assert.ok(warn)
 const directed=structuredClone(s)
 stepExpedition(directed,{...REST,buttons:2,x:-1})
 assert.ok(directed.player.x<s.player.x-3)
 stepExpedition(s,{...REST,buttons:2})
 for(const a of warn.areas)assert.ok(Math.hypot(a.x-s.player.x,a.z-s.player.z)>a.r)
 while(s.tick<warn.at)stepExpedition(s,REST)
 assert.equal(s.player.hp,s.player.max)
})

test('real defeat records the cause and still loses only unsecured cargo',()=>{
 const s=arrival()
 Object.assign(s.player,{x:-6,z:-12})
 while(!s.enemies[0]?.warn&&s.tick<350)stepExpedition(s,REST)
 const at=s.enemies[0].warn.at
 s.player.hp=5;s.player.regenAt=at+50;s.player.inv=0
 while(s.tick<at&&s.phase==='active')stepExpedition(s,REST)
 assert.equal(s.phase,'failed')
 assert.deepEqual(s.fatalHit,{source:'keeper',damage:24})
 assert.equal(s.player.hp,0)
 assert.deepEqual(s.loot,[])
})

test('a pilot can fight both Frost Marshal phases, collect the shard and board',()=>{
 const s=expedition('scout',2)
 s.phase='active'
 const phases=new Set()
 while(s.tick<90*HZ&&['active','return'].includes(s.phase)){
  const p=s.player,boss=s.enemies.find(e=>e.type==='keeper')
  if(boss)phases.add(boss.phase)
  const returning=s.phase==='return'
  const target=returning?s.shard||s.pad:boss||s.enemies[0]
  if(!target){stepExpedition(s,REST);continue}
  const dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz)||1
  const range=boss?6:4
  const speed=returning?(d>1?1:0):d>range+1?1:d<range-1?-1:0
  const marked=s.enemies.some(e=>e.warn?.areas.some(a=>Math.hypot(a.x-p.x,a.z-p.z)<a.r+.6))
  stepExpedition(s,{
   x:(marked?-dz:dx*speed)/d,z:(marked?dx:dz*speed)/d,
   buttons:returning?0:1|4|(p.hp<p.max*.5?8:0)
  })
 }
 assert.deepEqual([...phases],[1,2])
 assert.equal(s.phase,'extracted')
 assert.equal(s.shardTaken,true)
})
