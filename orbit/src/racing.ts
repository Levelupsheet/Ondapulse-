import {spray} from './spray'
import {raceDensity} from './race-density.js'
import {engines,viaduct} from './circuit-hardware'
import {raceLens} from './race-lens.js'
import {raceDisplay} from './race-display'
import './race-display.css'
import {radiance,finishMaps} from './optics'
import {skyline,mirrorDeck,orbitalWorld,skyVeil} from './afterglow'
import {selectedHull} from './selected-hull'
import {circuitFor,packDrive,rollingGrid,unpackDrive} from '../../quantum/src/wormhole.mjs'
import {RACE_RULES} from '../../quantum/src/sim.mjs'
import {pageMeter} from './frame-meter.js'
import {slicer,nextTask,CPU_CANVAS} from './slices'
import veilURL from '../assets/veil.webp'
import terrainURL from '../assets/planet-kestrel.webp'
import cloudURL from '../assets/planet-vapor.webp'
// Frame times and transition marks for the gate (directive 5.1). Published on a debug or test page only.
const meter=pageMeter(import.meta.env.MODE==='test'||undefined)
meter.mark('load:race:start')
function embeddedRace(){
 const q=new URLSearchParams(location.search)
 if(parent===window||q.get('flight')!=='1')return null
 const stage=Number(q.get('stage')),hull=Number(q.get('hull')),paint=q.get('paint')
 // The server chooses where this race's hazards are and names the layout; without one (a wing
 // race, a local run) the stage's default layout is used on both sides.
 const seed=/^\d{1,10}$/.test(q.get('layout')||'')?Number(q.get('layout')):undefined
 if(!Number.isSafeInteger(stage)||stage<2||![1,2,3].includes(hull)||!['red','blue','green','orange','purple'].includes(paint||''))throw Error('Unknown circuit')
 const preset:Record<string,number>={saver:0,balanced:1,high:2,ultra:3,auto:4}
 const selected=preset[q.get('graphics')||'auto']
 const quality=Number.isInteger(selected)?selected:4
 const notify=(event:string,data={})=>parent.postMessage({type:'quantum-flight',event,...data},location.origin)
 const ships=q.has('ships')?JSON.parse(q.get('ships')!):null
 const seat=Number(q.get('seat'))===1?1:0
 let drive='',last=performance.now()
 let waiting=false,latched=false
 let snapshot:any
 window.addEventListener('message',event=>{
  // The grid is released: the cut into the race is over and the pilot has control.
  if(event.source===parent&&event.origin===location.origin&&event.data?.type==='quantum-go'){
   // The tunnel lifts as the grid is released; the first half second of the race is the cut.
   meter.mark('cut:flight-race:start');setTimeout(()=>{meter.mark('cut:flight-race:end');meter.mark('play:race:start')},500)
  }
 })
 if(ships)window.addEventListener('message',event=>{
  if(event.source===parent&&event.origin===location.origin&&event.data?.type==='wing-grid')snapshot=event.data.snapshot
 })
 function flush(){
  if(drive||performance.now()-last>=10000){notify('drive',{drive,rules:RACE_RULES});drive='';last=performance.now()}
 }
 return {
  ships,seat,display:raceDisplay(),
  /** The share of the camera's kicks the pilot's Screen shake setting leaves, 0 to 1: written by the race's picture (art.js). */
  shake:1,
  sync(game:any,input:Parameters<typeof packDrive>[0]){
   if(input[5])latched=true
   if(!waiting&&performance.now()-last>=92){
    drive=packDrive([input[0],input[1],input[2],input[3],0,+latched])
    latched=false;waiting=true;flush()
   }
   if(!snapshot)return
   waiting=false
   game.t=snapshot.t
   for(const car of snapshot.cars)Object.assign(game.cars[car.i],car)
   snapshot=null
  },
  quality,track:circuitFor(stage),ship:[hull,paint],grid:(game:any)=>{const g=rollingGrid(game,stage,seed);if(import.meta.env.MODE==='test')(window as any).__race=g;return g},model:selectedHull(hull,paint!,quality<2||quality===4&&innerWidth<900,slicer()).catch(()=>null),
  ready(){primer?.remove();primer=null;if(!ships)window.setInterval(flush,12000);meter.mark('load:race:end');meter.mark('cover:flight-race:end');notify('ready',{rules:RACE_RULES})},
  sample(input:[number,number,number,number,number,number]){
   const word=packDrive(input)
   drive+=word
   if(drive.length>=720)flush()
   return unpackDrive(word)
  },
  finish(rank:number,facts:{time?:number,behind?:number|null,lead?:number|null}={}){meter.mark('play:race:end');meter.mark('cover:race-flight:start');flush();notify('finish',{rank,rules:RACE_RULES,...facts})},
  exit(){meter.mark('play:race:end');meter.mark('cover:race-flight:start');notify('exit')}
 }
}
import * as THREE from 'three/webgpu'
import {atmosphere,disk,hull,makeRenderer,disposeTree} from './renderer'
// The sky and the two planets are drawn from these three images (afterglow.ts). Fetched here, while
// the renderer starts, they are in the cache when the track asks for them, so they can be decoded
// and sent to the GPU behind the tunnel with everything else. One that has not come in three
// seconds no longer holds the race.
// The sky's veil is painted into the skyline's canvas, and a canvas decodes an image element on
// this thread when it is painted (measured: 30 to 37 ms). It is decoded here instead, off the
// thread, and handed to the skyline as a bitmap.
function images(){
 const all=[veilURL,terrainURL,cloudURL].map((src,i)=>fetch(src).then(file=>file.blob()).then(blob=>{
  if(i===0&&typeof createImageBitmap==='function')return createImageBitmap(blob).then(skyVeil)
 }).catch(()=>{}))
 return Promise.race([Promise.all(all),new Promise(done=>setTimeout(done,3000))])
}
// Until the race's own loop is running (drive.js samples the meter from its first frame), the
// frames of this page are sampled here: the tunnel that covers the load has a canvas driven by
// this thread, and what the meter then shows of the load is how long that canvas was held.
function sampleUntil(){
 let on=true
 const tick=(now:number)=>{if(!on)return;meter.sample(now);requestAnimationFrame(tick)}
 requestAnimationFrame(tick)
 return ()=>{on=false}
}
// The race's panels are rounded boxes filled with a gradient, and the browser builds what it
// paints those with the first time one is painted: under the tunnel that was while the scene's
// own shaders were being built on the same threads, and it held the GPU process for 105 ms (traced,
// W-67: the tunnel missed four frames). One such box, 8 px in the corner under the cover, is
// painted from the page's first frame instead, when those threads are idle, and leaves when the
// race reports ready.
let primer:HTMLElement|null=null
function paintAhead(){
 primer=document.createElement('div')
 primer.setAttribute('aria-hidden','true')
 primer.style.cssText='position:fixed;left:0;top:0;width:8px;height:8px;border:1px solid #709bc24f;border-radius:3px;background:linear-gradient(105deg,#050e23e8,#07102d9e);pointer-events:none;z-index:1'
 document.body.append(primer)
}
async function launch(){
 const root=document.createElement('canvas')
 const wormhole=embeddedRace()
 if(wormhole)paintAhead()
 if(wormhole&&import.meta.env.MODE==='test')(window as any).__raceShake=()=>wormhole.shake
 const sampled=wormhole?sampleUntil():null
 const art=wormhole?images():null
 // The race itself is a second file (the largest after the renderer). Asked for now, it arrives
 // and is compiled while the renderer starts, not after it.
 // @ts-expect-error virtual module assembled from the same sources as the offline build
 const game=import('virtual:quantum') as Promise<{mount:Function}>
 game.catch(()=>{})
 const {renderer,lens}=await makeRenderer(root,message=>{
  window.onblur?.(new FocusEvent('blur'))
  const p=document.createElement('p')
  p.textContent=message+' · Reload to restore the hangar.'
  document.querySelector('#menu')!.prepend(p)
 },!wormhole)
 // Asked now, with nothing waiting in the GPU process: the first texture that filters at an angle
 // asks the driver for this, the answer is waited for on this thread behind everything sent so
 // far, and behind the load's uploads that was 53 ms of a 59 ms task (traced, W-67).
 try{renderer.getMaxAnisotropy()}catch{}
 const {mount}=await game
 window.addEventListener('pagehide',lens.reset)
 // Rival hulls are decoded in a worker and replace their stand-ins when they land (gateway.js,
 // racingBody). Each is finished (cloned, plated) in a task of its own, one after another: five
 // landing together were one task of 60 ms. The load waits for the ones asked for so far: `settled`.
 const arrivals:Promise<void>[]=[]
 let queue:Promise<void>=Promise.resolve()
 const rivalHull:typeof hull=(...craft)=>{
  const model=queue.then(()=>hull(...craft))
  queue=model.then(nextTask,nextTask)
  arrivals.push(queue)
  return model
 }
 const slices={slicer,nextTask,CPU_CANVAS,settled:()=>Promise.all(arrivals.splice(0)),
  // A test build keeps what the load did, and when, for the viewer to read.
  log:import.meta.env.MODE==='test'?((window as any).__raceLoad=[] as unknown[]):null}
 const playerHull=await wormhole?.model
 await art
 await nextTask()
 sampled?.()
 mount(THREE,{spray,raceDensity,engines,viaduct,raceLens,orbitalWorld,radiance,finishMaps,lens,skyline,mirrorDeck,wormhole,meter,slices,playerHull,renderer,atmosphere,disk,hull:rivalHull,disposeTree})
}
launch().catch(e=>{console.error(e);if(parent!==window)parent.postMessage({type:'quantum-flight',event:'exit'},location.origin);document.querySelector('article')!.textContent='Unable to load the circuit. Check graphics acceleration and reload.'})
