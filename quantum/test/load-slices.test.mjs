// The race's sliced load (directive V2.0, 5.1, 5.2, G-1). Run: node --test quantum/test/
// These read the sources: the load itself is measured in a browser (qa/v31/raceview/load.py).
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8')
const art=read('art.js'),ui=read('ui.js')
const body=(text,start)=>{const from=text.indexOf(start);assert.ok(from>=0,start);const next=text.indexOf('\nfunction ',from+1),async_=text.indexOf('\nasync function ',from+1);const ends=[next,async_].filter(v=>v>0);return text.slice(from,ends.length?Math.min(...ends):undefined)}

test('the track is built by one routine, all at once or a piece at a time',()=>{
 assert.match(art,/\nfunction\* assemble\(g\)\{/)
 assert.match(art,/\nfunction circuit\(g\)\{building=false;builds\+\+;for\(const piece of assemble\(g\)\);\}/)
 const raise=body(art,'\nasync function raise(g){')
 assert.match(raise,/for\(const piece of assemble\(g\)\)\{await breathe\(piece\)/)
 const pieces=body(art,'\nfunction* assemble(g){').match(/yield '/g)||[]
 assert.ok(pieces.length>=15,'construction yields between its groups: '+pieces.length)
})

test('the sliced load never compiles or draws the whole track in one call',()=>{
 const raise=body(art,'\nasync function raise(g){'),warm=body(art,'\nasync function warmParts(')
 for(const text of [raise,warm]){
  assert.doesNotMatch(text,/renderer\.compile\(/,'no blocking compile')
  assert.doesNotMatch(text,/platform\.lens\.draw|[^.]render\(\(/,'no full frame')
 }
 assert.match(warm,/renderer\.compileAsync\(scene,camera\)/)
 // every drawable is hidden first, and each batch is hidden again after its one draw
 assert.match(warm,/for\(const p of parts\)p\.visible=false/)
 assert.match(warm,/renderer\.render\(scene,camera\);[^\n]*\n\s*show\(step\.batch,false\)/)
 // a batch is hidden again as soon as its programs are asked for: the next request sees only its own
 assert.match(warm,/step\.built=renderer\.compileAsync\(scene,camera\)[^\n]*\n[^\n]*\n\s*show\(batch,false\);queue\.push\(step\)/)
 // requests run ahead of the draws (W-67), and the draws keep the order of the requests
 assert.match(warm,/const step=queue\.shift\(\)\n\s*if\(!step\.ready\)\{await step\.built/)
 assert.match(warm,/await draw\(true\)\n\s*return drawn/)
 // what the warm-up changed is put back whatever happens
 assert.match(warm,/finally\{[\s\S]*held\[i\]\.visible=held\[i\+1\]/)
})

test('the frame loop draws nothing while the load is building, and reports ready as before',()=>{
 assert.match(body(art,'\nfunction render(t){').split('\n').slice(0,8).join('\n'),/\n if\(building\)return/)
 const raise=body(art,'\nasync function raise(g){')
 assert.match(raise,/building=true;sweep=true;warm=-1e9/)
 assert.match(raise,/resize\(\);warm=2\s*\n\s*return true/)
 const drive=read('drive.js')
 assert.match(drive,/if\(arming&&\+\+warm===5\)\{resize\(\);platform\.wormhole\.ready\(\)\}/,'drive.js reports ready on the fifth warm frame')
})

test('only the embedded race is sliced; the offline page builds as it did',()=>{
 const launch=body(ui,'\nfunction launch(')
 assert.match(launch,/if\(arming&&platform\?\.wormhole&&platform\.slices&&platform\.lens\?\.prepare\)\{/)
 assert.match(launch,/circuit\(game\);resize\(\);instruments\(\);camera\.fov=62;render\(/)
 assert.match(launch,/platform\.wormhole\.exit\(\)/,'a failed load leaves the race instead of hanging behind the tunnel')
})
