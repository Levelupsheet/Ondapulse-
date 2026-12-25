// The ground fight's sound table and the pause sheet's move list (directive V2.0 K-3, F-9).
import test from 'node:test'
import assert from 'node:assert/strict'
import {EVENT_KINDS,MOVES,SLOT_NAMES,movesFor} from '../src/ground-kit.js'
import {CUES,STATE_CUES,SOUNDS,CUE_NAMES,IMMINENT,BEAM_EVERY,cueFor,deathCue} from '../src/ground-audio.js'
import {CATEGORIES,createAudioLayer} from '../src/audio-layer.js'
import {KITS,ROSTER} from '../../server/expedition-sim.js'
import {readFileSync} from 'node:fs'

const kinds=[...EVENT_KINDS.pilot,...EVENT_KINDS.hostile]

test('every event kind in the ground contract has a cue, and no cue is for a kind that does not exist',()=>{
 for(const kind of kinds){
  const name=cueFor(kind)
  assert.ok(name,'no cue for '+kind)
  assert.ok(SOUNDS[name],kind+' names a sound that is not defined: '+name)
 }
 assert.deepEqual(Object.keys(CUES).filter(kind=>!kinds.includes(kind)),[])
 assert.equal(cueFor('no-such-kind'),null)
 assert.equal(cueFor('constructor'),null)
})

test('every kind the simulation can emit is in the contract, so it has a cue',()=>{
 const source=readFileSync(new URL('../../server/expedition-sim.js',import.meta.url),'utf8')
 const emitted=new Set([...source.matchAll(/\bevent\(s,'([a-z]+)'/g)].map(m=>m[1]))
 assert.ok(emitted.size>30)
 for(const kind of emitted)assert.ok(cueFor(kind),'the simulation emits "'+kind+'" and nothing is heard for it')
})

test('the cues for state without an event are defined, and deaths go by size',()=>{
 for(const [what,name] of Object.entries(STATE_CUES))assert.ok(SOUNDS[name],what+' names '+name)
 assert.equal(deathCue('keeper'),null)
 const sizes=new Set()
 for(const type of Object.keys(ROSTER)){
  const name=deathCue(type)
  assert.ok(SOUNDS[name],type);sizes.add(name)
 }
 assert.equal(deathCue('sentry'),STATE_CUES.deathSmall)
 assert.equal(deathCue('elite'),STATE_CUES.deathLarge)
 assert.equal(deathCue('something-new'),STATE_CUES.deathMedium)
 assert.ok(sizes.size>=2)
 assert.ok(IMMINENT>0&&BEAM_EVERY>0)
})

test('every sound is a recipe the layer can play: a known category, layers as data, short and quiet enough',()=>{
 assert.deepEqual([...CUE_NAMES].sort(),Object.keys(SOUNDS).sort(),'a sound nothing asks for, or a cue with no sound')
 for(const [name,def] of Object.entries(SOUNDS)){
  assert.match(name,/^[a-z]+(\.[a-z]+)+$/,name)
  assert.ok(CATEGORIES[def.category],name+' is in an unknown category '+def.category)
  assert.ok(Array.isArray(def.synth)&&def.synth.length>0&&def.synth.length<=4,name)
  assert.ok(Object.isFrozen(def)&&Object.isFrozen(def.synth),name)
  let end=0
  for(const layer of def.synth){
   assert.ok(['tone','noise'].includes(layer.kind),name)
   assert.equal(typeof layer.duration,'number');assert.ok(layer.duration>0&&layer.gain>0&&layer.gain<=.4,name)
   for(const value of Object.values(layer))assert.notEqual(typeof value,'function',name)
   end=Math.max(end,(layer.delay||0)+layer.duration)
  }
  // No file, no address: nothing here can reach the network.
  assert.equal(def.url,undefined)
  assert.ok(end<=2.2,name+' lasts '+end)
 }
})

// A context that counts what is made on it, enough for the layer's synthesiser.
function fakeContext(){
 const made={sources:0}
 const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){},cancelScheduledValues(){}})
 const node=more=>({connect(){},disconnect(){},...more})
 const source=()=>{made.sources++;return node({frequency:param(),detune:param(),playbackRate:param(),start(){},stop(){},type:'',buffer:null,loop:false,onended:null})}
 return {made,state:'running',currentTime:1,sampleRate:44100,destination:node({}),
  resume:async()=>{},suspend:async()=>{},close:async()=>{},
  createGain:()=>node({gain:param()}),createOscillator:source,createBufferSource:source,
  createBuffer:(c,length)=>({length,duration:length/44100,getChannelData:()=>new Float32Array(length)}),
  createBiquadFilter:()=>node({frequency:param(),Q:param(),gain:param(),type:''}),
  createDynamicsCompressor:()=>node({threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()}),
  createStereoPanner:()=>node({pan:param()})}
}

test('the layer plays every ground cue, holds each category to its voice limit and is silent when muted',async()=>{
 const ctx=fakeContext()
 const layer=createAudioLayer({contextFactory:()=>ctx,document:{hidden:false,addEventListener(){},removeEventListener(){}},navigator:{}})
 for(const [name,def] of Object.entries(SOUNDS))layer.define(name,def)
 // Before a gesture there is no context: a cue is dropped, not queued.
 assert.equal(layer.play('weapon.carbine.fire'),null)
 await layer.unlock()
 for(const name of CUE_NAMES){
  ctx.currentTime+=1
  assert.ok(layer.play(name,{x:.5,gain:1}),name+' did not start')
 }
 assert.deepEqual(layer.stats().dropped.missing,0)
 // A burst of everything at once: no category goes over its limit.
 for(let round=0;round<6;round++){
  ctx.currentTime+=.3
  for(const name of CUE_NAMES)layer.play(name,{x:.5,gain:1})
  const voices=layer.stats().voices
  for(const [category,count] of Object.entries(voices))assert.ok(count<=CATEGORIES[category].limit,category+' has '+count)
 }
 const before=layer.stats().played
 layer.settings({sound:false})
 ctx.currentTime+=1
 assert.equal(layer.play('impact.pilot.hit'),null)
 assert.equal(layer.stats().played,before)
 layer.dispose()
})

test('the pause sheet has five moves for every kit: a name, a drawing and one plain line',()=>{
 assert.deepEqual(Object.keys(MOVES).sort(),Object.keys(KITS).sort())
 assert.equal(SLOT_NAMES.length,5)
 const html=readFileSync(new URL('../planet.html',import.meta.url),'utf8')
 for(const kit of Object.keys(KITS)){
  const moves=movesFor(kit)
  assert.equal(moves.length,5,kit)
  moves.forEach((move,slot)=>{
   const where=kit+' '+SLOT_NAMES[slot]
   assert.ok(move.name&&move.short,where)
   assert.ok(html.includes('id="m-'+move.icon+'"'),where+' has no drawing m-'+move.icon)
   assert.equal(typeof move.use,'string',where)
   assert.ok(move.use.length>=20&&move.use.length<=110,where+': '+move.use.length+' characters')
   assert.match(move.use,/^[A-Z].*\.$/,where)
   // No figure that the rules table could change under it.
   assert.doesNotMatch(move.use,/\d/,where)
  })
 }
 // An unknown kit lists the first pilot's moves, as the action bar does.
 assert.equal(movesFor('nobody').length,5)
})
