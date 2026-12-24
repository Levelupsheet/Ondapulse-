import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {EFFECTS,FIRST_EFFECTS,EVENTS,TIERS,TIER_NAMES,LAYER_KINDS,MEANING_KINDS,DROP_ORDER,FLASH,BASE_BUDGET,TICKS_PER_SECOND,
 validate,validateAll,cost,fit,reduce,budget,tierFor,effectFor,worst,spanOf,lengthOf} from '../src/fx/defs.js'
import {createCore,paintAtlas,ATLAS,STRIDE} from '../src/fx/core.js'

// Directive V2.0 foundation 5.3 (one effect kit), 5.5 (tiers and budgets) and 2.7 rule 9 (flash limits).
const REQUIRED=['ground.telegraph.circle','ground.telegraph.lane','ground.telegraph.cone','ground.melee.slash','ground.bolt','ground.mortar',
 'ground.charge.streak','ground.leap.land','pilot.dodge','pilot.pulse','hit.spark','death.small','death.medium','death.large','flight.blaster',
 'flight.laser','pickup.collect','shield.up','boss.death','race.boost','race.emp','warp.streak']
const PARTICLE=['sprite','flipbook','mesh']
const inside=(c,cap)=>c.particles<=cap.particles&&c.overdraw<=cap.overdraw+1e-9&&c.lights<=cap.lights&&c.meshes<=cap.meshes&&(cap.distortion||c.distortion===0)

test('the first effects exist and every definition validates',()=>{
 for(const name of REQUIRED)assert.ok(EFFECTS[name],name+' is missing')
 assert.ok(FIRST_EFFECTS.length>=20)
 assert.deepEqual(validateAll(),[])
 for(const [name,def] of Object.entries(EFFECTS))assert.deepEqual(validate(name,def),[],name)
})

test('the first effects use every layer kind between them',()=>{
 const used=new Set(Object.values(EFFECTS).flatMap(d=>d.layers.map(l=>l.kind)))
 for(const kind of LAYER_KINDS)assert.ok(used.has(kind),'no effect uses a '+kind+' layer')
})

test('every effect names one meaning layer, of a kind no tier can remove',()=>{
 for(const [name,def] of Object.entries(EFFECTS)){
  const meaning=def.layers.filter(l=>l.role==='meaning')
  assert.equal(meaning.length,1,name)
  assert.equal(meaning[0].id,def.meaning,name)
  assert.ok(MEANING_KINDS.includes(meaning[0].kind),name+' means a '+meaning[0].kind)
 }
})

test('every drawn layer declares its worst-case count and overdraw, and the count is not understated',()=>{
 for(const [name,def] of Object.entries(EFFECTS))for(const l of def.layers){
  if(['camera','screen','cue'].includes(l.kind))continue
  assert.ok(Number.isInteger(l.max)&&l.max>=1,name+'.'+l.id+' max')
  assert.ok(typeof l.overdraw==='number'&&l.overdraw>=0,name+'.'+l.id+' overdraw')
  assert.ok(l.max>=worst(l,spanOf(def)),name+'.'+l.id+' can exceed its declared max')
 }
})

test('all timings are whole simulation ticks',()=>{
 assert.equal(TICKS_PER_SECOND,60)
 const tickFields=['at','life','sweep','trail','hot','linger','hitStop']
 for(const [name,def] of Object.entries(EFFECTS)){
  assert.ok(Number.isInteger(def.peak),name+' peak')
  if(def.defaults?.ticks!==undefined)assert.ok(Number.isInteger(def.defaults.ticks),name+' defaults.ticks')
  assert.ok(Number.isInteger(lengthOf(def)),name+' length')
  for(const l of def.layers){
   for(const key of tickFields)if(l[key]!==undefined)assert.ok(Number.isInteger(l[key]),name+'.'+l.id+'.'+key+' = '+l[key])
   for(const key of Object.keys(l))assert.ok(!/(ms|millis|seconds|secs|frames|fps|duration)$/i.test(key),name+'.'+l.id+'.'+key+' is not a tick field')
   if(PARTICLE.includes(l.kind))assert.ok(l.age.every(Number.isInteger),name+'.'+l.id+'.age')
   if(l.repeat)assert.ok(Number.isInteger(l.repeat.count)&&Number.isInteger(l.repeat.every),name+'.'+l.id+'.repeat')
   if(l.haptic)assert.ok(l.haptic.every(Number.isInteger),name+'.'+l.id+'.haptic')
  }
 }
 // A definition that slips a fraction of a tick or a millisecond field in is refused.
 const base=EFFECTS['death.small']
 assert.ok(validate('x',{...base,layers:base.layers.map((l,i)=>i?l:{...l,at:.5})}).length>0)
 assert.ok(validate('x',{...base,layers:base.layers.map((l,i)=>i?l:{...l,fadeMs:120})}).length>0)
})

test('the budget table is the one in 5.5',()=>{
 const pct=Object.fromEntries(TIER_NAMES.map(t=>[t,TIERS[t].pct]))
 assert.deepEqual(pct,{'phone-high':1,'phone-balanced':.6,'phone-saver':.35,'desktop-ultra':2,'desktop-high':1.5,'desktop-balanced':1,'desktop-low':.6})
 for(const t of TIER_NAMES){
  const b=budget(t)
  assert.equal(b.particles,Math.round(BASE_BUDGET.particles*TIERS[t].pct))
  assert.ok(Math.abs(b.overdraw-BASE_BUDGET.overdraw*TIERS[t].pct)<1e-6)
 }
 assert.throws(()=>budget('console'))
 // Stored settings (src/settings.js). Ultra is not offered on a touch device and reads as High.
 assert.equal(tierFor('ultra',true),'phone-high');assert.equal(tierFor('auto',true),'phone-high')
 assert.equal(tierFor('balanced',true),'phone-balanced');assert.equal(tierFor('saver',true),'phone-saver')
 assert.equal(tierFor('ultra',false),'desktop-ultra');assert.equal(tierFor('high',false),'desktop-high')
 assert.equal(tierFor('auto',false),'desktop-balanced');assert.equal(tierFor('balanced',false),'desktop-balanced');assert.equal(tierFor('saver',false),'desktop-low')
})

test('fit keeps the meaning layer and lands inside every tier\'s budget',()=>{
 for(const [name,def] of Object.entries(EFFECTS))for(const tier of TIER_NAMES){
  const fitted=fit(def,tier),cap=budget(tier),c=cost(fitted)
  assert.ok(fitted.layers.some(l=>l.id===def.meaning),name+' lost its meaning on '+tier)
  assert.ok(!fitted.dropped.includes(def.meaning),name+' dropped its meaning on '+tier)
  assert.ok(inside(c,cap),name+' is over budget on '+tier+': '+JSON.stringify(c)+' > '+JSON.stringify(cap))
  assert.equal(fitted.layers.length+fitted.dropped.length,def.layers.length,name)
  // Camera, screen and cue layers are not a tier's to drop.
  for(const l of def.layers)if(['camera','screen','cue'].includes(l.kind))assert.ok(fitted.layers.includes(l),name+'.'+l.id+' dropped on '+tier)
  assert.equal(def.layers.length,EFFECTS[name].layers.length,'fit must not change the definition')
 }
})

test('fit drops in the declared order: mesh, lights, distortion, secondary sprites',()=>{
 assert.deepEqual(DROP_ORDER.slice(0,4),['mesh','light','distortion','secondary-sprite'])
 const group=l=>l.kind==='mesh'?0:l.kind==='light'?1:l.kind==='distortion'?2:l.role==='secondary'&&(l.kind==='sprite'||l.kind==='flipbook')?3:l.role==='secondary'?4:5
 for(const [name,def] of Object.entries(EFFECTS))for(const tier of TIER_NAMES){
  const dropped=fit(def,tier).dropped.map(id=>group(def.layers.find(l=>l.id===id)))
  assert.deepEqual(dropped,[...dropped].sort((a,b)=>a-b),name+' on '+tier+' dropped out of order')
 }
 // Nothing is dropped where the budget is double, and the smallest tier really is smaller.
 for(const def of Object.values(EFFECTS))assert.deepEqual(fit(def,'desktop-ultra').dropped,[])
 assert.ok(fit(EFFECTS['boss.death'],'phone-saver').dropped.length>fit(EFFECTS['boss.death'],'phone-high').dropped.length)
 const saver=fit(EFFECTS['boss.death'],'phone-saver')
 assert.ok(!saver.layers.some(l=>l.kind==='mesh'||l.kind==='light'||l.kind==='distortion'))
 // An effect too heavy for any tier still keeps what it means.
 const heavy={...EFFECTS['death.small'],layers:[...EFFECTS['death.small'].layers,
  {id:'flood',kind:'sprite',role:'primary',at:0,life:0,burst:900,age:[10,10],size:[1,1],max:900,overdraw:9}]}
 const least=fit(heavy,'phone-saver')
 assert.ok(least.dropped.includes('flood'));assert.ok(least.layers.some(l=>l.role==='meaning'))
})

test('reduced-motion variants have no shake, no zoom and no flash above the reduced cap',()=>{
 assert.ok(FLASH.reducedCap<FLASH.luminanceCap&&FLASH.luminanceCap<=.3&&FLASH.perSecond===3&&FLASH.windowTicks===TICKS_PER_SECOND)
 let shakes=0
 for(const [name,def] of Object.entries(EFFECTS)){
  for(const l of def.layers){
   if(l.kind==='camera'&&(l.trauma||l.zoom))shakes++
   if(l.kind==='screen')assert.ok(l.flash<=FLASH.luminanceCap,name+'.'+l.id+' flashes above the cap')
  }
  const calm=reduce(def)
  assert.equal(calm.layers.length,def.layers.length,name)
  for(const l of calm.layers){
   if(l.kind==='camera'){assert.equal(l.trauma,0,name+'.'+l.id);assert.equal(l.zoom,0,name+'.'+l.id)}
   if(l.kind==='screen'){
    assert.ok(l.flash<=FLASH.reducedCap,name+'.'+l.id+' flash');assert.equal(l.speedLines,0,name+'.'+l.id);assert.equal(l.fringe,0,name+'.'+l.id)
   }
  }
  assert.deepEqual(validate(name,calm),[],name+' reduced')
  // The meaning survives both at once.
  assert.ok(reduce(fit(def,'phone-saver')).layers.some(l=>l.id===def.meaning),name)
 }
 assert.ok(shakes>0,'the first effects use the camera layer')
})

test('each runtime has an event table that only names real effects',()=>{
 assert.deepEqual(Object.keys(EVENTS).sort(),['flight','planet','race'])
 const samples=[{},{hit:true,radius:1},{radius:6},{type:'keeper'},{type:'elite'},{type:'guard'},{size:120},{size:70},{size:20}]
 for(const [runtime,table] of Object.entries(EVENTS))for(const [event,entry] of Object.entries(table)){
  for(const sample of samples){
   const name=typeof entry==='function'?entry(sample):entry
   assert.equal(effectFor(runtime,event,sample),name)
   const [effect,part]=name.split('#')
   assert.ok(EFFECTS[effect],runtime+'.'+event+' names '+name)
   if(part)assert.ok(EFFECTS[effect].layers.some(l=>l.part===part),name+' has no such part')
  }
 }
 assert.equal(effectFor('planet','pulse'),'pilot.pulse')
 assert.equal(effectFor('planet','defeat',{type:'keeper'}),'boss.death')
 assert.equal(effectFor('flight','kill',{size:130}),'death.large')
 assert.equal(effectFor('race','nothing'),null)
})

// ---------- the renderer-independent runtime ----------
const origin={x:0,y:0,z:0}
function play(core,from,to,each){for(let t=from;t<=to;t++){core.update(t,0);each?.(t)}}

test('the core plays every effect on every tier inside its pools',()=>{
 for(const tier of TIER_NAMES){
  const core=createCore({tier})
  core.update(99,0)
  for(const name of FIRST_EFFECTS)assert.ok(core.spawn(name,{position:origin,tick:100})>0,name)
  let peak=0
  play(core,100,400,()=>{const s=core.stats();peak=Math.max(peak,s.particles);assert.ok(s.particles<=core.cap.sprites&&s.meshes<=core.cap.meshes&&s.lights<=core.cap.lights)})
  const s=core.stats()
  assert.ok(peak>0,tier);assert.equal(s.refused,0);assert.equal(s.poolOverwrites,0,tier+' overwrote a live particle')
  assert.equal(core.spawn('no.such.effect'),0);assert.equal(core.stats().refused,1)
  if(!TIERS[tier].distortion)assert.equal(core.cap.distorts,0)
  if(!TIERS[tier].lights)assert.equal(core.lights.length,0)
 }
})

test('a telegraph lasts exactly its lead, and timing does not depend on how often update is called',()=>{
 const run=step=>{
  const core=createCore({tier:'phone-high'});core.update(999,0)
  core.spawn('ground.telegraph.circle',{position:origin,radius:3,ticks:26,tick:1000})
  core.spawn('death.medium',{position:origin,tick:1000})
  for(let t=1000;t<=1040;t+=step)core.update(t,0)
  core.update(1040,0)
  return {flat:Array.from(core.flat.slice(0,24)),sprites:Array.from(core.sprite.slice(0,STRIDE.sprite*8))}
 }
 const every=run(1),third=run(3),slow=run(7)
 assert.deepEqual(third,every,'20 Hz updates draw what 60 Hz updates draw')
 assert.deepEqual(slow,every)
 assert.equal(every.flat[3],1000,'spawn tick');assert.equal(every.flat[7],26,'life is the lead')
 assert.equal(every.flat[4],3,'radius comes from the event')
})

test('the same events give the same particles',()=>{
 const run=()=>{const core=createCore({tier:'desktop-ultra'});core.update(0,0);core.spawn('boss.death',{position:{x:2,y:0,z:-1},tick:1});play(core,1,160);return core.sprite.slice()}
 assert.deepEqual(run(),run())
})

test('parameters come from the event: colour, radius, scale, direction, variant, part',()=>{
 const core=createCore({tier:'phone-high',linear:false})
 core.update(9,0)
 core.spawn('pickup.collect',{position:{x:5,y:1,z:-2},color:0xff0000,radius:2,tick:10});core.update(10,0)
 const flatAt=i=>Array.from(core.flat.slice(i*STRIDE.flat,i*STRIDE.flat+12))
 assert.deepEqual(flatAt(0).slice(0,3),[5,1,-2]);assert.deepEqual(flatAt(0).slice(8,11),[1,0,0],'the ring takes the event colour')
 assert.ok(Math.abs(flatAt(0)[4]-2*1.1*1.06)<1e-5,'the ring grows to the event radius')
 // A part fired on its own happens at once and where it is told.
 const before=core.stats().particles
 core.spawn('ground.bolt#impact',{position:{x:1,y:1,z:1},tick:11});core.update(11,0)
 assert.ok(core.stats().particles>before)
 assert.equal(core.spawn('ground.bolt#nothing'),0)
 // A variant picks the material's colours.
 const metal=createCore({linear:false}),shield=createCore({linear:false})
 for(const [c,variant] of [[metal,'metal'],[shield,'shield']]){c.update(0,0);c.spawn('hit.spark',{position:origin,variant,tick:1});c.update(1,0)}
 assert.notDeepEqual(Array.from(metal.sprite.slice(8,11)),Array.from(shield.sprite.slice(8,11)))
})

test('stop removes a telegraph without its release, and move carries a held beam',()=>{
 const core=createCore({tier:'phone-high'});core.update(0,0)
 const warn=core.spawn('ground.telegraph.lane',{position:origin,direction:0,length:8,radius:1,ticks:30,tick:1})
 play(core,1,5);assert.equal(core.stats().flats,1)
 assert.ok(core.stop(warn));core.update(6,0);assert.equal(core.stats().flats,0)
 assert.equal(core.stop(warn),false,'a handle dies with its effect')
 const beam=core.spawn('flight.laser',{position:origin,to:{x:0,y:0,z:9},ticks:20,tick:7});core.update(7,0)
 assert.ok(core.move(beam,{x:3,y:0,z:0}))
 assert.deepEqual(Array.from(core.beam.slice(0,3)),[3,0,0]);assert.deepEqual(Array.from(core.beam.slice(4,7)),[3,0,9])
 play(core,8,40);assert.equal(core.move(beam,origin),false)
})

test('no more than three large flashes a second, and never above the cap',()=>{
 const core=createCore({tier:'desktop-ultra'});core.update(0,0)
 let peak=0,starts=0,last=0
 for(let t=1;t<=240;t++){
  if(t%8===1&&t<120)core.spawn('death.large',{position:origin,tick:t})
  core.update(t,0)
  for(const alpha of [0,.5]){core.update(t,alpha);peak=Math.max(peak,core.screen.flash)}
  if(core.screen.flash>=FLASH.largeFrom*.5&&last<FLASH.largeFrom*.5)starts++
  last=core.screen.flash
 }
 const s=core.stats()
 assert.ok(peak>0&&peak<=FLASH.luminanceCap+1e-9)
 assert.ok(s.flashesSuppressed>=9,'fifteen explosions in two seconds: most flashes are refused')
 assert.equal(15-s.flashesSuppressed,6,'three in each of the two seconds')
 assert.ok(starts<=6)
})

test('reduced motion: the camera does not move and the flash stays under the reduced cap',()=>{
 const core=createCore({tier:'desktop-ultra',reducedMotion:true});core.update(0,0)
 for(const name of FIRST_EFFECTS)core.spawn(name,{position:origin,tick:1})
 let flash=0,hitStop=0
 play(core,1,200,()=>{
  assert.equal(core.camera.x,0);assert.equal(core.camera.y,0);assert.equal(core.camera.roll,0);assert.equal(core.camera.zoom,0);assert.equal(core.camera.trauma,0)
  assert.equal(core.screen.speedLines,0);assert.equal(core.screen.fringe,0)
  flash=Math.max(flash,core.screen.flash);hitStop=Math.max(hitStop,core.camera.hitStop)
 })
 assert.ok(flash<=FLASH.reducedCap+1e-9);assert.ok(hitStop>0,'hit-stop holds a pose; it is not motion of the view')
 // The same run with motion on does shake.
 const lively=createCore({tier:'desktop-ultra'});lively.update(0,0);lively.spawn('boss.death',{position:origin,tick:1})
 let moved=0;play(lively,1,130,()=>{moved=Math.max(moved,Math.abs(lively.camera.x)+lively.camera.zoom)})
 assert.ok(moved>0)
})

test('cues are handed over as data, once',()=>{
 const core=createCore();core.update(0,0)
 core.spawn('ground.mortar',{position:origin,to:{x:0,y:0,z:6},ticks:20,tick:1})
 const heard=[];play(core,1,30,()=>core.drainCues(c=>heard.push([c.sound,c.tick,c.haptic&&c.haptic.join('-')])))
 assert.deepEqual(heard,[['mortar.launch',1,null],['mortar.land',21,'2-1-3']])
 assert.equal(core.drainCues(),0)
})

test('the sprite sheet is generated, the same every time, and has something in every named cell',()=>{
 const a=paintAtlas(32),b=paintAtlas(32)
 assert.equal(a.length,(32*ATLAS.cols)**2*4);assert.deepEqual(a,b)
 for(const [name,[first,count]] of Object.entries(ATLAS.frames))for(const f of [first,first+count-1]){
  let lit=0;const cx=(f%ATLAS.cols)*32,cy=Math.floor(f/ATLAS.cols)*32
  for(let y=0;y<32;y++)for(let x=0;x<32;x++)lit+=a[4*((cy+y)*32*ATLAS.cols+cx+x)+3]
  if(!(name==='blast'&&f===first+count-1))assert.ok(lit>0,name+' frame '+f+' is empty')
 }
})

test('the flight carries the same definitions and core, byte for byte',t=>{
 const here=new URL('../src/fx/',import.meta.url),there=new URL('../../../SheeT/src/fx/',import.meta.url)
 if(!existsSync(new URL('defs.js',there)))return t.skip('the SheeT checkout is not beside this one')
 for(const file of ['defs.js','core.js'])assert.ok(readFileSync(new URL(file,here)).equals(readFileSync(new URL(file,there))),file+' differs between the two checkouts')
})
