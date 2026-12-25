import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ROSTER,KITS,wavesFor} from '../../server/expedition-sim.js'
import {ROSTER_ATTACK,FOLLOW,leadOf,poseMemo,poseClock} from '../src/roster-pose.js'
import {GROUND_EFFECTS,GROUND_OWN} from '../src/ground-effects.js'
import {validateAll,fit,TIER_NAMES,cost,budget} from '../src/fx/defs.js'

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
// The six bodies of the roster (the rules' table also carries entries that are not bodies).
const TYPES=Object.keys(ROSTER_ATTACK)

test('roster poses: every type winds up over the lead the rules give its attack',()=>{
 for(const type of TYPES){
  const attack=ROSTER_ATTACK[type]
  assert(attack&&ROSTER[type][attack],type+' has no attack in the table')
  assert.equal(leadOf(type),ROSTER[type][attack].lead)
 }
 // The picture file takes its leads from here, not from numbers of its own.
 const body=read('../src/roster.ts')
 assert(body.includes("from './roster-pose.js'")&&body.includes('poseClock('))
})

test('roster poses: the wind-up rises to the release, the follow-through fades, a cancelled attack releases nothing',()=>{
 for(const type of TYPES){
  const lead=leadOf(type),memo=poseMemo(),e={id:7,warn:null}
  assert.equal(poseClock(type,e,100,memo).wind,0)
  e.warn={kind:ROSTER_ATTACK[type],at:100+lead}
  let last=-1
  for(let t=100;t<100+lead;t+=.5){const w=poseClock(type,e,t,memo).wind;assert(w>=last&&w>=0&&w<=1,type+' wind '+w);last=w}
  assert(last>.9,type+' is not wound up at the release')
  // The rules clear the warning on the tick it lands.
  e.warn=null
  assert.equal(poseClock(type,e,100+lead,memo).after,1)
  assert.equal(memo.wind,0)
  const mid=poseClock(type,e,100+lead+FOLLOW/2,memo).after
  assert(mid>0&&mid<1)
  assert.equal(poseClock(type,e,100+lead+FOLLOW,memo).after,0)
  // Stunned out of a second wind-up before its tick: no follow-through.
  e.warn={kind:ROSTER_ATTACK[type],at:300+lead};poseClock(type,e,300,memo)
  e.warn=null
  assert.equal(poseClock(type,e,302,memo).after,0)
  // A longer lead than the table's (a slowed unit) still ends wound up exactly at its tick.
  e.warn={kind:ROSTER_ATTACK[type],at:500+lead*2}
  assert.equal(poseClock(type,e,500,memo).wind,0)
  assert(poseClock(type,e,500+lead*2-.01,memo).wind>.99)
 }
})

test('roster poses: one memo per body, nothing made per frame',()=>{
 const memo=poseMemo()
 assert.equal(poseClock('lobber',{id:1,warn:null},1,memo),memo)
})

test('pilot moves and roster deaths: each has its own effect, valid and within every tier',()=>{
 const mine=['pilot.carbine','pilot.knife','pilot.cinder','pilot.drone.mark','pilot.slam.wind','pilot.flurry','pilot.cut','pilot.vanish','roster.death','roster.splat','roster.shatter']
 assert.deepEqual(validateAll(GROUND_EFFECTS),[])
 const director=read('../src/ground-fx.ts')
 for(const name of mine){
  assert(GROUND_OWN.includes(name),name+' is not in the planet table')
  assert(director.includes("'"+name+"'"),name+' is never spawned')
  const def=GROUND_EFFECTS[name]
  for(const tier of TIER_NAMES){
   const fitted=fit(def,tier),c=cost(fitted),b=budget(tier)
   assert(c.particles<=b.particles&&c.overdraw<=b.overdraw+1e-9,name+' on '+tier)
   assert(fitted.layers.some(l=>l.id===def.meaning),name+' loses its meaning on '+tier)
  }
  for(const l of def.layers)if(l.kind==='screen')assert((l.flash||0)<=.3,name+' flashes')
 }
 // The slam's wind-up is drawn over the rule's own lead and arc.
 const slam=GROUND_EFFECTS['pilot.slam.wind'].defaults
 assert.equal(slam.radius,KITS.bulwark.slam.reach);assert.equal(slam.half,KITS.bulwark.slam.half)
 for(const kind of ['knife','cinder','arc','drone','slamwind','flurry','cut','blink'])assert(director.includes("case '"+kind+"'"),kind+' has no picture of its own')
 for(const type of TYPES)assert(new RegExp('\\b'+type+":\\['roster\\.").test(director),type+' has no death of its own')
})

test('remains: every roster type a stage fields has a collapse; pools are sized from the waves',()=>{
 const body=read('../src/roster.ts'),looks=read('../src/ground-looks.ts'),floor=read('../src/groundwork.ts')
 assert(body.includes('function collapse('))
 for(const type of TYPES)assert(body.includes("kind==='"+type+"'")||type==='warder',type)
 assert(looks.includes('wavesFor(stage)')&&looks.includes('.collapse('))
 assert(floor.includes('looks.update(')&&floor.includes('looks.prepare(')&&floor.includes('looks.dispose()'))
 // Nothing is made while playing: the only constructors are in the builder, before `function update`.
 const play=looks.slice(looks.indexOf(' function update('),looks.indexOf(' /** The hidden ground pass'))
 assert(!/new T\.|new Forge|createHostile\(/.test(play),'ground-looks makes something during play')
 for(let stage=1;stage<=9;stage++)for(const wave of wavesFor(stage))for(const [type] of wave)assert(typeof type==='string')
})
