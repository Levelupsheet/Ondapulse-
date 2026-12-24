import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {frameMeter,gate,merge,BUDGET} from '../src/frame-meter.js'

// Directive V2.0 section 5.1 and package L: a recorder with transition marks, and a verdict a script can fail on.
function run(meter,from,frames,step=1000/60,counters){for(let i=0;i<frames;i++)meter.sample(from+i*step,counters?.(i));return from+(frames-1)*step}

test('steady play inside its marks passes; a long frame or a compile inside them fails',()=>{
 const m=frameMeter()
 m.mark('play:ground:start',0);let t=run(m,0,120);m.mark('play:ground:end',t)
 let r=m.report()
 assert.equal(r.spans.length,1);assert.ok(Math.abs(r.fps-60)<.5);assert.ok(r.spans[0].worst<17)
 assert.deepEqual(gate(r,true),[])
 // One 120 ms frame.
 m.mark('play:boss:start',t);m.sample(t+120);const end=run(m,t+120,30);m.mark('play:boss:end',end)
 r=m.report()
 const bad=gate(r,true)
 assert.equal(bad.length,1);assert.equal(bad[0].name,'play:boss');assert.equal(bad[0].worst,120);assert.equal(bad[0].budget,BUDGET.play)
 assert.deepEqual(gate(r,false),[],'under software rendering, gaps alone are not judged')
})

test('a renderer counter that rises between marks is a cause, in every environment',()=>{
 const m=frameMeter()
 m.mark('cut:film-ground:start',0)
 const t=run(m,0,60,1000/60,i=>({textures:i<30?12:14,programs:9}))
 m.mark('cut:film-ground:end',t)
 const bad=gate(m.report(),false)
 assert.equal(bad.length,1);assert.deepEqual(bad[0].causes,['textures×2'])
 // The same work behind a cover is what a load span is for.
 const l=frameMeter()
 l.mark('load:planet:start',0);const u=run(l,0,60,1000/60,i=>({textures:i<30?12:14}));l.cause('longtask',180,300);l.mark('load:planet:end',u)
 assert.deepEqual(gate(l.report(),true),[])
 assert.equal(l.report().spans[0].causes.length,2)
})

test('a cut that starts in the host and ends in the frame it opened is judged on one clock',()=>{
 const host=frameMeter(),frame=frameMeter()
 // The frame's clock starts 5 s after the host's.
 const a={...host.report(),origin:1000},b={...frame.report(),origin:6000}
 const h=frameMeter();run(h,4000,61);h.mark('cut:flight-planet:start',4900)
 const f=frameMeter();run(f,1001,60);f.mark('cut:flight-planet:end',1500)
 const joined=merge([{...h.report(),origin:1000},{...f.report(),origin:6000}])
 assert.equal(joined.spans.length,1)
 const s=joined.spans[0]
 assert.equal(s.name,'cut:flight-planet');assert.equal(Math.round(s.ms),1600)
 // Host drew until 5000 on its clock (6000 absolute), the frame's first frame is at 7001: a one-second hole.
 // 100 ms of it lies before the cut began, and is not charged to the cut.
 assert.equal(Math.round(s.worst),1001);assert.equal(s.over,true)
 assert.equal(gate(joined,true).length,1)
 assert.equal(a.spans.length+b.spans.length,0)
})

test('a span in which nothing was drawn is a freeze as long as the span',()=>{
 const m=frameMeter();run(m,0,10);m.mark('cut:x:start',500);m.mark('cut:x:end',900);run(m,1000,10)
 const s=m.report().spans[0]
 assert.equal(s.frames,0);assert.equal(s.over,true)
})

test('the ring keeps five minutes at 60 Hz and the oldest marks fall off, not the newest',()=>{
 const m=frameMeter();run(m,0,20000,1000/60)
 const r=m.report()
 assert.equal(r.samples.length,18000);assert.ok(Math.abs(r.seconds-300)<.1)
 for(let i=0;i<300;i++)m.mark('m'+i,i)
 const marks=m.report().marks
 assert.equal(marks.length,256);assert.equal(marks.at(-1).name,'m299')
})

test('flight, planet and race use the same recorder, and it is never published to players',()=>{
 const here=readFileSync(new URL('../src/frame-meter.js',import.meta.url),'utf8')
 const flight=new URL('../../../SheeT/src/frame-meter.js',import.meta.url)
 // The flight game is a separate checkout; where it sits beside this one the two copies must match.
 if(existsSync(flight))assert.equal(readFileSync(flight,'utf8').replace(/\r\n/g,'\n'),here.replace(/\r\n/g,'\n'))
 assert.match(here,/const debug=publish\?\?\(typeof location==='object'&&new URLSearchParams\(location\.search\)\.get\('debug'\)==='1'\)/)
 assert.match(here,/if\(debug\)\{\s*g\.__frames=meter;\s*g\.__frameGate=/)
})
