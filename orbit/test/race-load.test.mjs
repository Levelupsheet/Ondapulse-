// The race's speed dial and load helpers (directive V2.0, 5.2, G-1).
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {dialAngle,bayFill} from '../src/race-display.ts'

test('the speed dial never reaches either end of its gradient',()=>{
 // At 0deg and at 250deg the conic gradient's stops coincide and the browser builds another shader
 // in the middle of the race (qa/v31: 175 ms, once, at top speed).
 for(let v=-50;v<=900;v+=.25){
  const a=dialAngle(v)
  assert.ok(a>=.5&&a<=249.5,v+' m/s gives '+a)
 }
 assert.equal(dialAngle(0),.5)
 assert.equal(dialAngle(440),249.5)
 assert.equal(dialAngle(1e9),249.5)
 assert.equal(dialAngle(220),125)
 assert.equal(dialAngle(NaN),.5)
})

test('the dial keeps its whole-degree steps between the ends',()=>{
 for(let v=2;v<438;v+=1){const a=dialAngle(v);assert.equal(a,Math.round(v/440*250))}
 let last=0
 for(let v=0;v<=440;v+=.5){const a=dialAngle(v);assert.ok(a>=last);last=a}
})

test('the bay fill is the colour the stylesheet mixed: 40% of the sign over #0a1626',()=>{
 // color-mix(in srgb,C 40%,#0a1626) for two opaque colours is the straight mix of each channel.
 assert.equal(bayFill('#ffbd56'),'#6c5939')
 assert.equal(bayFill('#000000'),'#060d17')
 assert.equal(bayFill('#ffffff'),'#6c737d')
 for(const colour of ['#ff68cf','#60fff4','#ff8a5c','#c8ff62'])assert.match(bayFill(colour),/^#[0-9a-f]{6}$/)
})

test('the race page hands the load its slicing helpers and keeps the message contract',()=>{
 const racing=readFileSync(new URL('../src/racing.ts',import.meta.url),'utf8')
 assert.match(racing,/import \{slicer,nextTask,CPU_CANVAS\} from '\.\/slices'/)
 assert.match(racing,/const slices=\{slicer,nextTask,CPU_CANVAS,settled:/)
 assert.ok(racing.includes("parent.postMessage({type:'quantum-flight',event,...data},location.origin)"))
 for(const event of ['ready','finish','exit'])assert.match(racing,new RegExp("notify\\('"+event+"'"),event)
})

test('the item bay can be shown in each of its states before the race, and is put back',async()=>{
 // A page of the few elements the display reads, enough to run it under node.
 const made=[]
 const node=()=>{const n={dataset:{},style:{setProperty(k,v){n.vars[k]=v},removeProperty(k){delete n.vars[k]}},vars:{},attrs:{},children:[],textContent:'',hidden:false,
  classList:{set:new Set(),toggle(name,on){on?this.set.add(name):this.set.delete(name)}},
  append(...c){for(const child of c){child.parent=n;n.children.push(child)}},remove(){if(n.parent)n.parent.children=n.parent.children.filter(c=>c!==n)},
  replaceChildren(){n.children=[]},setAttribute(k,v){n.attrs[k]=v},
  getContext(kind,options){n.context=options;return new Proxy({},{get:(t,k)=>k==='canvas'?n:typeof k==='string'&&/^(fillStyle|strokeStyle|lineWidth|lineJoin|lineCap|globalAlpha|shadowColor|shadowBlur|filter|font)$/.test(k)?'':()=>({addColorStop(){}}),set:()=>true})}};made.push(n);return n}
 const byId={}
 globalThis.document={getElementById:id=>byId[id]??=node(),createElement:()=>node()}
 globalThis.Path2D=class{}
 const {raceDisplay}=await import('../src/race-display.ts')
 const display=raceDisplay(),button=byId.item
 const frame=(...item)=>display.update(1,6,1,1,'0:00',0,1000,100,...item)
 frame()
 assert.equal(button.dataset.held,'');assert.equal(button.dataset.state,'')
 const seen=[]
 for(let step=0;step<4;step++){
  display.prime(step)
  frame()   // the race's own updates do not undo a state that is being shown
  seen.push([button.dataset.held,button.dataset.charge,button.dataset.active,button.classList.set.has('held')].join())
  // What the release of the grid paints for the first time stands in the page while the bay is shown (W-67).
  assert.deepEqual(byId.hud.children.map(c=>c.id+'.'+c.className),['notice.','nextTurn.','speed.pushed'],'step '+step)
  assert.equal(byId.hud.children[2].vars['--velocity'],'125deg')
  // An effect running is filled with a plain colour, over the stylesheet's color-mix().
  assert.equal(button.style.background,step===3?'linear-gradient(90deg,'+bayFill('#ffbd56')+' calc(var(--left,0)*100%),#0a1626e6 0)':'')
 }
 assert.deepEqual(seen,['Hyperdrive,1,,false','Hyperdrive,1,,true','Hyperdrive,2,,false',',,Hyperdrive,false'])
 display.prime(-1)
 assert.equal(button.dataset.held,'');assert.equal(button.dataset.charge,'');assert.equal(button.dataset.active,'');assert.equal(button.dataset.state,'')
 assert.equal(button.classList.set.has('held'),false)
 assert.equal(button.vars['--item'],undefined)
 assert.equal(button.style.background,'');assert.deepEqual(byId.hud.children,[],'the copies leave with the cover')
 frame('Seeker',2)
 assert.equal(button.dataset.held,'Seeker');assert.equal(button.dataset.charge,'2')
 const icon=button.children[0]
 assert.deepEqual(icon.context,{willReadFrequently:true},'the sign is painted in memory')
})
