// The score engine and interface sounds shared with the flight (directive V2.0, K-2 and K-3):
// the copies are one file, the race's build can join it, and the planet's choice of state is right.
// The engine's own tests (scheduler, bar lines, levels) are SheeT tests/music.test.mjs.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {ABYSS_MUSIC as M} from '../src/music.js'
import {createAudioLayer} from '../src/audio-layer.js'

test('orbit, quantum and the flight use one music.js',()=>{
 const here=readFileSync(new URL('../src/music.js',import.meta.url))
 assert.ok(readFileSync(new URL('../../quantum/src/music.js',import.meta.url)).equals(here),'quantum/src/music.js differs from orbit/src/music.js')
 const flight=new URL('../../../SheeT/src/music.js',import.meta.url)
 if(existsSync(flight))assert.ok(readFileSync(flight).equals(here),'SheeT/src/music.js differs from orbit/src/music.js')
})

test('both race builds join music.js before the file that uses it',()=>{
 for(const file of ['../../quantum/build.mjs','../vite.config.mjs']){
  const text=readFileSync(new URL(file,import.meta.url),'utf8'),list=text.match(/\['sim\.mjs',[^\]]+\]/)?.[0]||''
  assert.ok(list.includes("'music.js'"),file)
  assert.ok(list.indexOf("'music.js'")<list.indexOf("'state.js'"),file)
 }
 // Joined into one function body, as both builds do, the file still parses and names one thing.
 const body=readFileSync(new URL('../src/music.js',import.meta.url),'utf8').replace(/^export /gm,'')
 const made=new Function(body+'\nreturn ABYSS_MUSIC')()
 assert.deepEqual(Object.keys(made.STATES),Object.keys(M.STATES))
})

test('every state is valid and the states the planet and the race ask for exist',()=>{
 for(const [name,st] of Object.entries(M.STATES))assert.deepEqual(M.validate(st),[],name)
 for(const name of ['descent','ground','groundBoss','race','debriefWin','debriefLoss','hub'])assert.ok(M.STATES[name],name)
 assert.equal(M.STATES.ground.levels.length,3)
 assert.equal(M.STATES.groundBoss.levels.length,3)
 assert.equal(M.STATES.race.levels.length,2)
 for(const s of ['phase','kill','extract','fail','final'])assert.ok(M.STINGERS[s],s)
})

test('the planet: which state plays for what is on screen',async()=>{
 const {groundScene,groundKey}=await import('../src/ground-sound.ts').catch(()=>({}))
 if(!groundScene){console.log('skipped: this Node cannot import the TypeScript source');return}
 const was={state:'descent',intensity:0},v={film:false,play:true,phase:'fight',keeper:0,keeperLow:false,hostiles:false}
 assert.deepEqual(groundScene({...v,film:true},was),{state:'descent',intensity:0})
 assert.deepEqual(groundScene(v,was),{state:'ground',intensity:0})
 assert.deepEqual(groundScene({...v,hostiles:true},was),{state:'ground',intensity:1})
 assert.deepEqual(groundScene({...v,keeper:1,hostiles:true},was),{state:'groundBoss',intensity:0})
 assert.deepEqual(groundScene({...v,keeper:2},was),{state:'groundBoss',intensity:1})
 assert.deepEqual(groundScene({...v,keeper:2,keeperLow:true},was),{state:'groundBoss',intensity:2})
 assert.deepEqual(groundScene({...v,keeper:1,keeperLow:true},was),{state:'groundBoss',intensity:2})
 assert.deepEqual(groundScene({...v,phase:'failed'},was),{state:'debriefLoss',intensity:0})
 assert.deepEqual(groundScene({...v,phase:'extracted',play:false},was),{state:'debriefWin',intensity:0})
 // Paused, or a sheet over the fight: the music stays where it was.
 const held={state:'groundBoss',intensity:1}
 assert.equal(groundScene({...v,play:false},held),held)
 for(const scene of [groundScene(v,was),groundScene({...v,keeper:2,keeperLow:true},was)])assert.ok(M.STATES[scene.state].levels[scene.intensity])
 // A key per planet, a few semitones either way.
 for(let stage=1;stage<=12;stage++){const k=groundKey(stage);assert.ok(Number.isInteger(k)&&k>=-3&&k<=3)}
 assert.equal(groundKey(NaN),0);assert.equal(groundKey(0),0)
 assert.ok(new Set([1,2,3,4,5,6,7].map(groundKey)).size>=5)
})

test('the interface cues are recipes the audio layer plays, three voices at most',async()=>{
 const starts=[]
 const param=()=>({value:0,setValueAtTime(){},exponentialRampToValueAtTime(){},linearRampToValueAtTime(){},setTargetAtTime(){},cancelScheduledValues(){}})
 const node=()=>({connect(){},disconnect(){},start(t){starts.push(t)},stop(){},gain:param(),frequency:param(),pan:param(),Q:param(),threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()})
 const ctx={state:'running',currentTime:0,sampleRate:8000,destination:node(),resume:async()=>{},suspend:async()=>{},
  createGain:node,createOscillator:node,createBiquadFilter:node,createBufferSource:node,createDynamicsCompressor:node,createStereoPanner:node,
  createBuffer:(c,n)=>({getChannelData:()=>new Float32Array(n)})}
 const layer=createAudioLayer({contextFactory:()=>ctx,document:{hidden:false,addEventListener(){}},navigator:{}})
 assert.equal(await layer.unlock(),true)
 for(const name in M.UI_CUES)layer.define('ui.'+name,{category:'ui',synth:M.UI_CUES[name]})
 for(const name in M.UI_CUES){ctx.currentTime+=5;assert.ok(layer.play('ui.'+name),name)}
 ctx.currentTime+=5
 for(const name of ['reveal5','reveal4','reveal3','reveal2','reveal1'])layer.play('ui.'+name)
 assert.equal(layer.stats().voices.ui,3)
})
