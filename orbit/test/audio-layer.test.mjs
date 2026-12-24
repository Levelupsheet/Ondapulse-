// K-1: the shared audio layer, against a fake Web Audio graph. No browser, no sound files.
// Run: node --test orbit/test/audio-layer.test.mjs   (from the Ondapulse root, or test/... from orbit/)
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {createAudioLayer,sharedAudioLayer,AUDIO_KEY,BUSES,CATEGORIES,DEFAULT_SETTINGS} from '../src/audio-layer.js'

// ---- a fake AudioContext: nodes record connections, params record their automation ----
class Param{
 constructor(value=0){this.value=value;this.events=[]}
 setValueAtTime(v,t){this.events.push({k:'set',v,t});this.value=v;return this}
 linearRampToValueAtTime(v,t){this.events.push({k:'lin',v,t});return this}
 exponentialRampToValueAtTime(v,t){this.events.push({k:'exp',v,t});return this}
 // The fake jumps to the target at once; the time and time constant are kept for assertions.
 setTargetAtTime(v,t,tc){this.events.push({k:'target',v,t,tc});this.value=v;return this}
 cancelScheduledValues(t){this.events.push({k:'cancel',t});return this}
}
class Node{
 constructor(ctx,kind){this.ctx=ctx;this.kind=kind;this.outs=[];ctx.nodes.push(this)}
 connect(to){this.outs.push(to);return to}
 disconnect(){this.outs=[];this.disconnected=true}
}
class Source extends Node{
 constructor(ctx,kind){super(ctx,kind);this.started=null;this.stopped=null;this.onended=null}
 start(when=0,offset,duration){this.started={when,offset,duration}}
 stop(when=0){this.stopped=when}
 end(){this.onended?.()}
}
class FakeContext{
 constructor({stereo=true}={}){
  this.currentTime=0;this.state='suspended';this.sampleRate=8000;this.nodes=[];this.calls=[]
  this.destination=new Node(this,'destination')
  if(!stereo)this.createStereoPanner=undefined
 }
 createGain(){const n=new Node(this,'gain');n.gain=new Param(1);return n}
 createDynamicsCompressor(){
  const n=new Node(this,'compressor')
  for(const k of ['threshold','knee','ratio','attack','release'])n[k]=new Param(0)
  return n
 }
 createStereoPanner(){const n=new Node(this,'stereo');n.pan=new Param(0);return n}
 createPanner(){const n=new Node(this,'panner');n.setPosition=(x,y,z)=>{n.position=[x,y,z]};return n}
 createBiquadFilter(){const n=new Node(this,'filter');n.frequency=new Param(350);return n}
 createOscillator(){const n=new Source(this,'oscillator');n.frequency=new Param(440);return n}
 createBufferSource(){const n=new Source(this,'buffer');n.playbackRate=new Param(1);return n}
 createBuffer(channels,length,rate){return {duration:length/rate,getChannelData:()=>new Float32Array(length)}}
 createMediaElementSource(element){const n=new Node(this,'media');n.element=element;return n}
 decodeAudioData(bytes){return bytes.bad?Promise.reject(Error('bad')):Promise.resolve({duration:bytes.duration??1,url:bytes.url})}
 resume(){this.calls.push('resume');this.state='running';return Promise.resolve()}
 suspend(){this.calls.push('suspend');this.state='suspended';return Promise.resolve()}
 close(){this.calls.push('close');this.state='closed';return Promise.resolve()}
 of(kind){return this.nodes.filter(n=>n.kind===kind)}
}
const reaches=(from,to,seen=new Set())=>from===to||(!seen.has(from)&&(seen.add(from),(from.outs||[]).some(n=>reaches(n,to,seen))))
// The path from a node to the destination, as node kinds.
function path(from,to,trail=[]){
 if(from===to)return [...trail,from]
 for(const n of from.outs||[]){const p=path(n,to,[...trail,from]);if(p)return p}
 return null
}
class FakeDocument{
 constructor(){this.hidden=false;this.listeners={}}
 addEventListener(type,fn){(this.listeners[type]??=new Set()).add(fn)}
 removeEventListener(type,fn){this.listeners[type]?.delete(fn)}
 set(hidden){this.hidden=hidden;for(const fn of this.listeners.visibilitychange??[])fn()}
}
// Files by URL: {duration} decodes, {bad:true} fails to decode, anything not listed is a 404.
const fetcher=(files,log=[])=>async url=>{
 log.push(url)
 const f=files[url]
 return f?{ok:true,arrayBuffer:async()=>({...f,url})}:{ok:false}
}
function rig(options={}){
 const ctx=new FakeContext(options.fake),doc=new FakeDocument(),nav=options.navigator??{}
 const layer=createAudioLayer({contextFactory:()=>ctx,document:doc,navigator:nav,random:()=>.5,setTimeout:(fn)=>fn(),...options})
 return {ctx,doc,nav,layer}
}
// A layer with a running context and two plain sounds.
async function live(options={}){
 const r=rig({fetch:fetcher({'a.ogg':{duration:.5},'b.ogg':{duration:.5},'sprite.ogg':{duration:10}}),...options})
 await r.layer.load({'weapon.blaster.fire.1':{url:'a.ogg',category:'weapon'},'impact.hull.metal.1':{url:'b.ogg',category:'impact'}})
 await r.layer.unlock()
 return r
}
const busNode=(layer,name)=>layer.bus(name)

test('buses feed the master and a limiter sits before the destination',()=>{
 const {ctx,layer}=rig()
 assert.equal(layer.stats().state,'none','no context until something needs one')
 layer.context()
 assert.equal(layer.stats().state,'suspended','created suspended')
 const limiter=ctx.of('compressor')[0]
 assert.ok(limiter,'a compressor exists')
 assert.deepEqual([limiter.threshold.value,limiter.knee.value,limiter.ratio.value],[-3,0,20])
 assert.deepEqual(limiter.outs,[ctx.destination],'the limiter is the only thing on the destination')
 for(const name of BUSES){
  const kinds=path(busNode(layer,name),ctx.destination).map(n=>n.kind)
  assert.deepEqual(kinds.slice(-3),['gain','compressor','destination'],name+' ends master, limiter, destination')
  // Only the music bus passes through the duck gain.
  assert.equal(kinds.length,name==='music'?5:4,name)
 }
 assert.equal(ctx.nodes.filter(n=>n.outs.includes(ctx.destination)).length,1)
})

test('volume, per-bus levels and mute follow the settings object',()=>{
 const {ctx,layer}=rig({settings:{sound:true,volume:.5,music:.4,effects:.9,interface:.3,silentMode:false,haptics:true,quality:'auto'}})
 layer.context()
 const master=path(busNode(layer,'effects'),ctx.destination).at(-3)
 assert.equal(master.gain.value,.5)
 assert.equal(busNode(layer,'music').gain.value,.4)
 assert.equal(busNode(layer,'effects').gain.value,.9)
 assert.equal(busNode(layer,'interface').gain.value,.3)
 assert.equal(busNode(layer,'stingers').gain.value,.9,'stingers follow the louder of music and effects')
 layer.settings({volume:.25,music:0})
 assert.equal(master.gain.value,.25)
 assert.equal(busNode(layer,'music').gain.value,0)
 layer.settings({sound:false})
 assert.equal(master.gain.value,0)
 assert.equal(layer.stats().master,0)
 // SheeT's stored settings have only sound and volume: the rest keep their defaults.
 layer.settings({sound:true,volume:.8})
 assert.equal(master.gain.value,.8)
 assert.equal(busNode(layer,'interface').gain.value,.3)
 layer.mute(true);assert.equal(master.gain.value,0)
 layer.mute(false);assert.equal(master.gain.value,.8)
 layer.trim('music',.5);layer.settings({music:.6})
 assert.equal(busNode(layer,'music').gain.value,.3,'a run-time trim multiplies the setting')
 assert.equal(rig().layer.stats().buses.music,DEFAULT_SETTINGS.music)
})

test('a muted or sound-off layer plays nothing and counts it',async()=>{
 const {ctx,layer}=await live({settings:{sound:false}})
 assert.equal(layer.play('weapon.blaster.fire.1'),null)
 assert.equal(layer.stats().dropped.muted,1)
 assert.equal(ctx.of('buffer').filter(n=>n.buffer?.url).length,0)
})

test('ducking lowers only the music, takes the deepest of overlapping ducks and releases',async()=>{
 const {ctx,layer}=await live()
 const duckNode=busNode(layer,'music').outs[0],p=duckNode.gain
 ctx.currentTime=10
 const end=layer.duck(.6,100,400,500)
 assert.ok(Math.abs(end-11)<1e-9)
 assert.deepEqual(p.events.slice(-5).map(e=>[e.k,+e.v?.toFixed(3),+e.t.toFixed(3)]),[['cancel',NaN,10],['set',1,10],['lin',.4,10.1],['lin',.4,10.5],['lin',1,11]])
 ctx.currentTime=10.05;assert.ok(Math.abs(layer.stats().duck-.7)<1e-6,'half way down the attack')
 ctx.currentTime=10.3;assert.ok(Math.abs(layer.stats().duck-.4)<1e-9)
 // A shallower duck during the hold does not lift the music; a deeper one takes over.
 layer.duck(.2,50,100,100)
 assert.ok(Math.abs(layer.stats().duck-.4)<1e-9)
 ctx.currentTime=10.36;assert.ok(Math.abs(layer.stats().duck-.4)<1e-9)
 layer.duck(.9,40,2000,200)
 ctx.currentTime=10.45;assert.ok(Math.abs(layer.stats().duck-.1)<1e-9,'the deepest wins')
 ctx.currentTime=11.5;assert.ok(Math.abs(layer.stats().duck-.1)<1e-9,'and holds past the first duck')
 ctx.currentTime=12.5;assert.ok(Math.abs(layer.stats().duck-.55)<1e-6,'half way up the release')
 ctx.currentTime=12.7;assert.equal(layer.stats().duck,1)
 assert.equal(p.events.at(-1).v,1,'the last scheduled value is full level')
 assert.ok(!reaches(busNode(layer,'effects'),duckNode),'effects are not ducked')
 assert.ok(!reaches(busNode(layer,'stingers'),duckNode),'stingers are not ducked')
})

test('a sound can carry its own duck',async()=>{
 const {ctx,layer}=await live()
 layer.define('ability.nova.fire.1',{synth:[{kind:'noise',duration:1.1,gain:.45,from:4000,to:60}],category:'ability',duck:[.5,30,600,400]})
 ctx.currentTime=1;layer.play('ability.nova.fire.1')
 ctx.currentTime=1.3;assert.ok(Math.abs(layer.stats().duck-.5)<1e-9)
})

test('a full category steals its oldest voice, others are untouched',async()=>{
 const {ctx,layer}=await live()
 const voices=[]
 for(let i=0;i<CATEGORIES.weapon.limit;i++){ctx.currentTime=i*.06;voices.push(layer.play('weapon.blaster.fire.1'))}
 layer.play('impact.hull.metal.1')
 assert.equal(layer.stats().voices.weapon,6)
 ctx.currentTime=.4
 const seventh=layer.play('weapon.blaster.fire.1')
 const s=layer.stats()
 assert.ok(seventh?.active())
 assert.equal(s.voices.weapon,6,'still at the limit')
 assert.equal(s.voices.impact,1)
 assert.equal(s.stolen,1)
 assert.equal(voices[0].active(),false,'the oldest went')
 assert.ok(voices.slice(1).every(v=>v.active()))
 const first=ctx.of('buffer').find(n=>n.buffer?.url==='a.ogg')
 assert.ok(first.stopped>ctx.currentTime&&first.stopped<ctx.currentTime+.1,'stolen with a short fade, not a click')
})

test('a quietest-first category drops a new voice that is quieter than all of them',async()=>{
 const {ctx,layer}=await live()
 const voices=[]
 for(let i=0;i<CATEGORIES.impact.limit;i++){ctx.currentTime=i*.05;voices.push(layer.play('impact.hull.metal.1',{gain:i===3?.2:.8}))}
 ctx.currentTime=.45
 assert.equal(layer.play('impact.hull.metal.1',{gain:.1}),null)
 assert.equal(layer.stats().dropped.limit,1)
 ctx.currentTime=.5
 assert.ok(layer.play('impact.hull.metal.1',{gain:.9}))
 assert.equal(voices[3].active(),false,'the quietest was stolen')
 assert.equal(layer.stats().voices.impact,8)
})

test('voices leave the count when they end, or when their time has passed',async()=>{
 const {ctx,layer}=await live()
 layer.play('weapon.blaster.fire.1');ctx.currentTime=.1;layer.play('weapon.blaster.fire.1')
 const sources=ctx.of('buffer').filter(n=>n.buffer?.url==='a.ogg')
 sources[0].end()
 assert.equal(layer.stats().voices.weapon,1)
 assert.ok(sources[0].disconnected)
 ctx.currentTime=5
 assert.equal(layer.stats().voices.weapon,0,'a voice whose ended event never came is pruned')
})

test('the same sound cannot retrigger inside its minimum interval',async()=>{
 const {ctx,layer}=await live()
 layer.define('pickup.shard.collect.1',{synth:[{kind:'tone',freq:1480,duration:.09,gain:.07}],category:'pickup',minInterval:.045})
 assert.ok(layer.play('pickup.shard.collect.1'))
 ctx.currentTime=.03;assert.equal(layer.play('pickup.shard.collect.1'),null)
 assert.equal(layer.stats().dropped.throttled,1)
 ctx.currentTime=.05;assert.ok(layer.play('pickup.shard.collect.1'))
 // The category default applies when the sound names none, and a call can override it.
 ctx.currentTime=1;assert.ok(layer.play('weapon.blaster.fire.1'))
 ctx.currentTime=1.02;assert.equal(layer.play('weapon.blaster.fire.1'),null)
 assert.ok(layer.play('weapon.blaster.fire.1',{retrigger:0}))
 // A different name is not held back.
 assert.ok(layer.play('impact.hull.metal.1'))
})

test('x maps the screen position to a stereo pan',async()=>{
 const {ctx,layer}=await live()
 const pans=[0,.5,1,-3,9].map((x,i)=>{
  ctx.currentTime=i;const v=layer.play('impact.hull.metal.1',{x})
  assert.ok(v&&reaches(ctx.of('stereo').at(-1),busNode(layer,'effects')));return ctx.of('stereo').at(-1)
 })
 assert.deepEqual(pans.map(n=>+n.pan.value.toFixed(3)),[-.8,0,.8,-.8,.8])
 const before=ctx.of('stereo').length
 ctx.currentTime=9;layer.play('impact.hull.metal.1')
 assert.equal(ctx.of('stereo').length,before,'no panner without a position')
 ctx.currentTime=10;const v=layer.play('impact.hull.metal.1',{x:0});v.set({x:1})
 assert.equal(+ctx.of('stereo').at(-1).pan.value.toFixed(3),.8,'a voice can be moved')
 const full=await live({panWidth:1});full.layer.play('impact.hull.metal.1',{x:0})
 assert.equal(full.ctx.of('stereo')[0].pan.value,-1)
})

test('without StereoPanner the layer falls back to a positioned panner, then to none',async()=>{
 const a=await live({fake:{stereo:false}})
 assert.ok(a.layer.play('impact.hull.metal.1',{x:1}))
 const p=a.ctx.of('panner')[0]
 assert.equal(p.panningModel,'equalpower')
 assert.deepEqual(p.position.map(v=>+v.toFixed(3)),[.8,0,.2])
 const b=await live({fake:{stereo:false}});b.ctx.createPanner=undefined
 assert.ok(b.layer.play('impact.hull.metal.1',{x:1}),'still plays, centred')
 assert.equal(b.layer.stats().dropped.error,0)
})

test('gain, rate and the start time reach the voice',async()=>{
 const {ctx,layer}=await live()
 ctx.currentTime=2
 layer.play('weapon.blaster.fire.1',{gain:.5,rate:1.25,at:2.5})
 const src=ctx.of('buffer').find(n=>n.buffer?.url==='a.ogg')
 assert.equal(src.playbackRate.value,1.25)
 assert.equal(src.started.when,2.5)
 assert.equal(src.outs[0].gain.value,.5)
 assert.ok(reaches(src,busNode(layer,'effects'))&&!reaches(src,busNode(layer,'interface')))
})

test('an unknown, failed or undecodable sound is a silent counted no-op',async()=>{
 const {ctx,layer}=rig({fetch:fetcher({'bad.ogg':{bad:true},'ok.ogg':{duration:1}})})
 const result=await layer.load({'ui.confirm':'ok.ogg','ui.back':'gone.ogg','ui.error':'bad.ogg','ui.none':{}})
 assert.deepEqual(result,{loaded:['ui.confirm'],failed:['ui.back','ui.error','ui.none']})
 await layer.unlock()
 const before=ctx.nodes.length
 for(const name of ['ui.back','ui.error','ui.none','never.defined','never.defined'])assert.equal(layer.play(name,{x:.5}),null)
 const s=layer.stats()
 assert.equal(s.dropped.missing,5)
 assert.deepEqual(s.missingNames,{'ui.back':1,'ui.error':1,'ui.none':1,'never.defined':2})
 assert.deepEqual(s.failed,['ui.back','ui.error','ui.none'])
 assert.equal(ctx.nodes.length,before,'nothing was built')
 assert.equal(layer.has('ui.confirm'),true);assert.equal(layer.has('ui.back'),false)
 assert.ok(layer.play('ui.confirm',{category:'ui'}))
 assert.deepEqual(await layer.ready(['ui.confirm','ui.back','nope']),{ok:false,missing:['ui.back','nope']})
})

test('every call is safe with no Web Audio at all, and with a factory that throws',async()=>{
 for(const contextFactory of [()=>null,()=>{throw Error('blocked')}]){
  const layer=createAudioLayer({contextFactory,document:new FakeDocument(),navigator:{},fetch:fetcher({'a.ogg':{}})})
  assert.deepEqual(await layer.load({'ui.confirm':'a.ogg'}),{loaded:[],failed:['ui.confirm']})
  assert.equal(await layer.unlock(),false)
  assert.equal(layer.play('ui.confirm'),null)
  assert.equal(layer.tone({freq:440}),null)
  assert.equal(layer.duck(.5),0)
  layer.music.define('hub',{bpm:100,stems:{calm:'x.ogg'}});layer.music.set('hub');layer.music.state('combat');layer.music.stinger('nope')
  layer.settings({volume:.2});layer.mute();layer.trim('music',.2);layer.stopAll()
  assert.equal(layer.stats().state,'unavailable')
  layer.dispose()
 }
})

test('ready resolves once the named sounds are decoded, so a loader can wait before a cut',async()=>{
 let open
 const gate=new Promise(done=>{open=done})
 const files=fetcher({'slow.ogg':{duration:1}})
 const {layer}=rig({fetch:async url=>{await gate;return files(url)}})
 layer.load({'boss.keeper.roar.1':'slow.ogg'})
 let done=false
 const waiting=layer.ready(['boss.keeper.roar.1']).then(r=>{done=true;return r})
 await new Promise(r=>setImmediate(r))
 assert.equal(done,false);assert.equal(layer.stats().loading,1)
 open()
 assert.deepEqual(await waiting,{ok:true,missing:[]})
 assert.equal(layer.stats().loading,0)
 // A fetch that never answers cannot hold the cut for ever when the loader gives a limit.
 const stuck=rig({fetch:()=>new Promise(()=>{}),setTimeout:(fn)=>setImmediate(fn)})
 stuck.layer.load({'ui.confirm':'never.ogg'})
 assert.deepEqual(await stuck.layer.ready(['ui.confirm'],{timeoutMs:50}),{ok:false,missing:['ui.confirm']})
})

test('sprite slices share one decoded file and play their own window',async()=>{
 const log=[]
 const {ctx,layer}=rig({fetch:fetcher({'https://host.test/audio/flight.ogg':{duration:10}},log),base:'https://host.test/orbit/'})
 const result=await layer.load({
  'weapon.blaster.fire.1':{url:'../audio/flight.ogg',start:0,duration:.3,category:'weapon'},
  'weapon.blaster.fire.2':{url:'../audio/flight.ogg',start:.4,duration:.25,category:'weapon'},
  'ambience.flight.loop':{url:'../audio/flight.ogg',start:5,duration:4,category:'ambience',loop:true},
 })
 assert.deepEqual(result.failed,[])
 assert.deepEqual(log,['https://host.test/audio/flight.ogg'],'fetched and decoded once, resolved against the base')
 await layer.unlock()
 layer.play('weapon.blaster.fire.2',{at:1})
 const src=ctx.of('buffer').find(n=>n.buffer?.url)
 assert.deepEqual(src.started,{when:1,offset:.4,duration:.25})
 ctx.currentTime=1.2;assert.equal(layer.stats().voices.weapon,1)
 ctx.currentTime=1.4;assert.equal(layer.stats().voices.weapon,0,'the slice length, not the file length, ends the voice')
 const loop=layer.play('ambience.flight.loop')
 const held=ctx.of('buffer').at(-1)
 assert.deepEqual([held.loop,held.loopStart,held.loopEnd,held.started.offset],[true,5,9,5])
 ctx.currentTime=60;assert.equal(layer.stats().voices.ambience,1,'a loop is held until stopped')
 loop.stop();assert.equal(layer.stats().voices.ambience,0)
})

test('synth voices go through the same mixer, limits and counters',async()=>{
 const {ctx,layer}=await live()
 const t=layer.tone({freq:900,to:450,duration:.2,type:'triangle',gain:.14},{category:'pickup',x:.25,key:'pickup.test'})
 const osc=ctx.of('oscillator')[0]
 assert.ok(t.active())
 assert.equal(osc.type,'triangle')
 assert.deepEqual(osc.frequency.events.map(e=>[e.k,e.v]),[['set',900],['exp',450]])
 assert.ok(reaches(osc,busNode(layer,'effects')))
 assert.ok(path(osc,ctx.destination).some(n=>n.kind==='stereo'))
 layer.noise({duration:.5,from:2400,to:120,gain:.32},{category:'impact'})
 const filter=ctx.of('filter')[0]
 assert.deepEqual(filter.frequency.events.map(e=>[e.k,e.v]),[['set',2400],['exp',120]])
 layer.click()
 assert.ok(reaches(ctx.of('oscillator').at(-1),busNode(layer,'interface')),'a click is an interface sound')
 assert.deepEqual([layer.stats().voices.pickup,layer.stats().voices.impact,layer.stats().voices.ui],[1,1,1])
 // A recipe can be a function of parameters, and several layers are one voice.
 layer.define('pickup.powerup.collect.1',{category:'pickup',synth:p=>[1,1.26,1.5,2].map((m,i)=>({kind:'tone',freq:(p.base??494)*m,duration:.16,type:'triangle',gain:.14,delay:i*.055}))})
 const count=ctx.of('oscillator').length
 ctx.currentTime=1
 layer.play('pickup.powerup.collect.1',{params:{base:220}})
 const made=ctx.of('oscillator').slice(count)
 assert.deepEqual(made.map(o=>o.frequency.events[0].v),[220,220*1.26,330,440])
 assert.deepEqual(made.map(o=>+o.started.when.toFixed(3)),[1,1.055,1.11,1.165])
 assert.equal(layer.stats().voices.pickup,1,'four layers, one voice')
 made.at(-1).end()
 assert.equal(layer.stats().voices.pickup,0)
 // Ui clicks obey their limit of three.
 for(let i=0;i<5;i++){ctx.currentTime=2+i*.031;layer.click({duration:1})}
 assert.equal(layer.stats().voices.ui,3)
})

test('a drone is held, follows set() and stops with a fade',async()=>{
 const {ctx,layer}=await live()
 const hum=layer.drone({type:'sawtooth',freq:110,gain:.045,lfo:{freq:17,depth:12}},{key:'weapon.beam.hum'})
 const osc=ctx.of('oscillator')[0]
 ctx.currentTime=30
 assert.equal(layer.stats().voices.engine,1)
 hum.set({freq:137.5,gain:.5})
 assert.equal(osc.frequency.value,137.5)
 hum.stop(100)
 assert.equal(layer.stats().voices.engine,0)
 assert.ok(Math.abs(osc.stopped-30.12)<1e-9)
 // Turning sound off stops held voices, as stopHum did.
 ctx.currentTime=31;const again=layer.drone({freq:60},{key:'engine.race.thrust'})
 layer.settings({sound:false})
 assert.equal(again.active(),false)
})

test('nothing is started while the context is not running',async()=>{
 const {ctx,layer}=rig({fetch:fetcher({'a.ogg':{duration:1}})})
 await layer.load({'ui.confirm':'a.ogg'})
 assert.equal(layer.play('ui.confirm'),null,'before unlock')
 assert.equal(layer.stats().dropped.suspended,1)
 assert.equal(ctx.of('buffer').length,0)
})

test('the music changes layers on the next bar line',async()=>{
 const stems={'calm.ogg':{duration:16},'combat.ogg':{duration:16},'boss.ogg':{duration:16}}
 const {ctx,layer}=rig({fetch:fetcher(stems)})
 await layer.unlock()
 // 120 bpm in four: a bar is 2 s.
 layer.music.define('flight.stage1',{bpm:120,beatsPerBar:4,stems:{calm:'calm.ogg',combat:'combat.ogg',boss:'boss.ogg'}})
 assert.equal(await layer.music.preload('flight.stage1'),true)
 ctx.currentTime=100
 layer.music.set('flight.stage1')
 const sources=ctx.of('buffer').filter(n=>n.buffer?.url)
 assert.equal(sources.length,3)
 assert.ok(sources.every(s=>s.loop&&Math.abs(s.started.when-100.06)<1e-9),'all stems start on the same sample')
 const gainOf=url=>sources.find(s=>s.buffer.url===url).outs[0].gain
 assert.deepEqual(['calm.ogg','combat.ogg','boss.ogg'].map(u=>gainOf(u).value),[1,0,0])
 assert.ok(sources.every(s=>reaches(s,busNode(layer,'music'))&&reaches(s,busNode(layer,'music').outs[0])),'through the music bus and the duck')
 ctx.currentTime=103
 const at=layer.music.state('combat')
 assert.ok(Math.abs(at-104.06)<1e-9,'the next bar line after 103 is 104.06')
 const event=p=>p.events.filter(e=>e.k==='target').at(-1)
 assert.deepEqual([event(gainOf('combat.ogg')).v,+event(gainOf('combat.ogg')).t.toFixed(2)],[1,104.06])
 assert.deepEqual([event(gainOf('calm.ogg')).v,+event(gainOf('calm.ogg')).t.toFixed(2)],[0,104.06])
 assert.equal(event(gainOf('boss.ogg')).v,0)
 assert.deepEqual(layer.stats().music,{track:'flight.stage1',state:'combat',playing:true,changeAt:at,stems:{calm:0,combat:1,boss:0}})
 // Exactly on a bar line the change is now; immediate ignores the bar.
 ctx.currentTime=106.06;assert.ok(Math.abs(layer.music.state('boss')-106.06)<1e-6)
 ctx.currentTime=106.9;assert.equal(layer.music.state('calm',{immediate:true}),106.9)
 const pos=layer.music.position()
 assert.deepEqual([pos.bar,pos.beat,+pos.nextBar.toFixed(2)],[3,1,108.06])
 // Asking for the track that is playing does not restart it: this is how it survives a seam.
 const nodes=ctx.nodes.length
 layer.music.set('flight.stage1')
 assert.equal(ctx.nodes.length,nodes)
 assert.equal(sources.every(s=>s.stopped===null),true)
 // A stinger on the bar, with the music ducked under it.
 layer.define('stinger.boss.enter',{synth:[{kind:'tone',freq:110,duration:1.5,gain:.3}]})
 ctx.currentTime=107
 const sting=layer.music.stinger('stinger.boss.enter',{quantize:'bar',duck:.5})
 assert.ok(sting)
 assert.ok(Math.abs(ctx.of('oscillator').at(-1).started.when-108.06)<1e-9)
 assert.equal(layer.stats().voices.stinger,1)
 ctx.currentTime=108.5;assert.ok(Math.abs(layer.stats().duck-.5)<1e-9)
 assert.ok(reaches(ctx.of('oscillator').at(-1),busNode(layer,'stingers')))
})

test('a mix table layers stems, a new track cross-fades, and stop fades out',async()=>{
 const {ctx,layer}=rig({fetch:fetcher({'a.ogg':{duration:8},'b.ogg':{duration:8},'hub.ogg':{duration:8}})})
 await layer.unlock()
 layer.music.define('ground.kessa',{bpm:96,stems:{calm:'a.ogg',combat:{url:'b.ogg',gain:.8}},mix:{calm:['calm'],combat:['calm','combat'],boss:['calm','combat']}})
 layer.music.define('hub',{bpm:90,stems:{calm:'hub.ogg'}})
 layer.music.set('ground.kessa',{state:'combat'})
 await new Promise(r=>setImmediate(r))
 assert.deepEqual(layer.stats().music.stems,{calm:1,combat:.8})
 const old=ctx.of('buffer').filter(n=>n.buffer?.url)
 ctx.currentTime=20
 layer.music.set('hub',{fadeMs:1000})
 await new Promise(r=>setImmediate(r))
 assert.ok(old.every(s=>Math.abs(s.stopped-21.05)<1e-9),'the old stems stop after the fade')
 assert.equal(layer.stats().music.track,'hub')
 const hub=ctx.of('buffer').find(n=>n.buffer?.url==='hub.ogg')
 assert.deepEqual(layer.stats().music.stems,{calm:0},'the hub has no combat stem: silence in that state, no error')
 layer.music.state('calm',{immediate:true})
 assert.equal(layer.stats().music.stems.calm,1)
 layer.music.stop({fadeMs:500})
 assert.ok(Math.abs(hub.stopped-20.55)<1e-9)
 assert.equal(layer.stats().music.track,null)
 assert.equal(layer.stats().dropped.error,0)
})

test('absent music files give silence and a running bar clock, never an error',async()=>{
 const {ctx,layer}=rig({fetch:fetcher({})})
 await layer.unlock()
 layer.music.define('race.final',{bpm:150,stems:{calm:'missing-a.ogg',combat:'missing-b.ogg'}})
 layer.music.set('race.final')
 layer.music.set('unknown.track')
 layer.music.set('race.final')
 await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r))
 const s=layer.stats()
 assert.deepEqual([s.music.track,s.music.playing,Object.keys(s.music.stems).length],['race.final',true,0])
 assert.equal(ctx.of('buffer').filter(n=>n.buffer?.url).length,0)
 assert.ok(layer.music.state('combat')>0,'the bar clock still answers')
 assert.equal(layer.music.stinger('stinger.none'),null)
 assert.equal(s.dropped.error,0)
})

test('streamed music uses a media element, starts on unlock and pauses while hidden',async()=>{
 const elements=[]
 const createAudio=()=>{const e={plays:0,pauses:0,play(){this.plays++;return Promise.resolve()},pause(){this.pauses++}};elements.push(e);return e}
 const {ctx,doc,layer}=rig({createAudio})
 layer.music.define('race.phase0',{bpm:140,stream:true,stems:{calm:'data:audio/mpeg;base64,AAAA'}})
 layer.music.set('race.phase0')
 assert.equal(elements.length,1)
 assert.deepEqual([elements[0].src,elements[0].loop,elements[0].plays],['data:audio/mpeg;base64,AAAA',true,0])
 const media=ctx.of('media')[0]
 assert.equal(media.element,elements[0])
 assert.ok(reaches(media,busNode(layer,'music')))
 await layer.unlock()
 assert.equal(elements[0].plays,1,'play is called inside the gesture')
 doc.set(true);assert.equal(elements[0].pauses,1)
 doc.set(false);assert.equal(elements[0].plays,2)
 layer.music.stop({fadeMs:0})
 assert.equal(elements[0].pauses,2)
})

test('unlock resumes the context and plays one silent sample; hidden suspends, visible resumes',async()=>{
 const {ctx,doc,layer}=rig()
 assert.equal(layer.stats().unlocked,false)
 assert.equal(await layer.unlock(),true)
 assert.deepEqual(ctx.calls,['resume'])
 const blip=ctx.of('buffer')[0]
 assert.ok(Math.abs(blip.buffer.duration-1/22050)<1e-12,'one sample')
 assert.deepEqual(blip.outs,[ctx.destination]);assert.deepEqual(blip.started.when,0)
 assert.equal(layer.stats().state,'running')
 doc.set(true)
 assert.deepEqual([ctx.calls.at(-1),layer.stats().state,layer.stats().hidden],['suspend','suspended',true])
 assert.equal(layer.tone({freq:440}),null,'no voice piles up while hidden')
 doc.set(false)
 assert.deepEqual([ctx.calls.at(-1),layer.stats().state],['resume','running'])
 assert.ok(layer.tone({freq:440}))
 // An interruption (a phone call) leaves the context not running: the next visible event resumes it.
 ctx.state='interrupted';doc.set(false);assert.equal(ctx.state,'running')
 // A page that was never unlocked is not resumed by coming back to it.
 const cold=rig();cold.layer.context();cold.doc.set(true);cold.doc.set(false)
 assert.deepEqual(cold.ctx.calls,[])
 // Unlocking while hidden waits for the page to show.
 const away=rig();away.doc.hidden=true
 assert.equal(await away.layer.unlock(),false);assert.deepEqual(away.ctx.calls,[])
 away.doc.set(false);assert.deepEqual(away.ctx.calls,['resume'])
})

test('dispose closes the context, drops the listener and leaves every call inert',async()=>{
 const {ctx,doc,layer}=await live()
 layer.play('weapon.blaster.fire.1')
 layer.dispose();layer.dispose()
 assert.deepEqual(ctx.calls.filter(c=>c==='close'),['close'])
 assert.equal(doc.listeners.visibilitychange.size,0)
 assert.equal(layer.play('weapon.blaster.fire.1'),null)
 assert.equal(layer.stats().state,'closed')
 assert.equal(await layer.unlock(),false)
})

test('the audio session follows the silent-mode setting, and missing support is harmless',async()=>{
 const nav={audioSession:{type:'auto'}}
 const {layer}=rig({navigator:nav})
 assert.equal(nav.audioSession.type,'ambient','by default the ring switch is respected')
 assert.equal(layer.stats().session,'ambient')
 layer.settings({silentMode:true})
 assert.equal(nav.audioSession.type,'playback')
 await layer.unlock();assert.equal(nav.audioSession.type,'playback')
 layer.settings({silentMode:false})
 assert.equal(nav.audioSession.type,'ambient')
 assert.equal(rig({navigator:nav,settings:{silentMode:true}}).layer.stats().session,'playback')
 assert.equal(rig({navigator:{}}).layer.stats().session,'unsupported')
 const hostile={get audioSession(){throw Error('no')}}
 assert.equal(rig({navigator:hostile}).layer.stats().session,'unsupported')
 const frozen={audioSession:Object.freeze({type:'auto'})}
 assert.doesNotThrow(()=>rig({navigator:frozen}).layer.settings({silentMode:true}))
})

test('a frame uses the host page\'s layer and creates its own when opened alone',()=>{
 const options={contextFactory:()=>new FakeContext(),document:new FakeDocument(),navigator:{}}
 const host={};host.parent=host
 const hostLayer=sharedAudioLayer({...options,window:host})
 assert.equal(host[AUDIO_KEY],hostLayer,'the host publishes its layer')
 assert.equal(sharedAudioLayer({...options,window:host}),hostLayer,'asking twice gives the same layer')
 const frame={parent:host}
 assert.equal(sharedAudioLayer({...options,window:frame}),hostLayer,'the frame gets the host layer')
 assert.equal(frame[AUDIO_KEY],undefined)
 const alone={};alone.parent=alone
 const own=sharedAudioLayer({...options,window:alone})
 assert.notEqual(own,hostLayer);assert.equal(alone[AUDIO_KEY],own)
 // A cross-origin parent throws on access: the frame carries on by itself.
 const foreign={get parent(){throw new Error('SecurityError')}}
 assert.ok(sharedAudioLayer({...options,window:foreign}).play)
})

test('the flight uses the same audio layer file',()=>{
 const here=readFileSync(new URL('../src/audio-layer.js',import.meta.url))
 const flight=new URL('../../../SheeT/src/audio-layer.js',import.meta.url)
 // The flight repo is a sibling checkout on a development machine; CI of this repo alone skips it.
 if(existsSync(flight))assert.ok(readFileSync(flight).equals(here),'SheeT/src/audio-layer.js differs from orbit/src/audio-layer.js')
})
