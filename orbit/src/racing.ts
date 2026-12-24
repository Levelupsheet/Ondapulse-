import {spray} from './spray'
import {raceDensity} from './race-density.js'
import {engines,viaduct} from './circuit-hardware'
import {raceLens} from './race-lens.js'
import {raceDisplay} from './race-display'
import './race-display.css'
import {radiance,finishMaps} from './optics'
import {skyline,mirrorDeck,orbitalWorld} from './afterglow'
import {selectedHull} from './selected-hull'
import {circuitFor,packDrive,rollingGrid,unpackDrive} from '../../quantum/src/wormhole.mjs'
import {RACE_RULES} from '../../quantum/src/sim.mjs'
import {pageMeter} from './frame-meter.js'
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
  quality,track:circuitFor(stage),ship:[hull,paint],grid:(game:any)=>{const g=rollingGrid(game,stage,seed);if(import.meta.env.MODE==='test')(window as any).__race=g;return g},model:selectedHull(hull,paint!,quality<2||quality===4&&innerWidth<900).catch(()=>null),
  ready(){if(!ships)window.setInterval(flush,12000);meter.mark('load:race:end');meter.mark('cover:flight-race:end');notify('ready',{rules:RACE_RULES})},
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
async function launch(){
 const root=document.createElement('canvas')
 const wormhole=embeddedRace()
 const {renderer,lens}=await makeRenderer(root,message=>{
  window.onblur?.(new FocusEvent('blur'))
  const p=document.createElement('p')
  p.textContent=message+' · Reload to restore the hangar.'
  document.querySelector('#menu')!.prepend(p)
 },!wormhole)
 // @ts-expect-error virtual module assembled from the same sources as the offline build
 const {mount}=await import('virtual:quantum')
 window.addEventListener('pagehide',lens.reset)
 mount(THREE,{spray,raceDensity,engines,viaduct,raceLens,orbitalWorld,radiance,finishMaps,lens,skyline,mirrorDeck,wormhole,meter,playerHull:await wormhole?.model,renderer,atmosphere,disk,hull,disposeTree})
}
launch().catch(e=>{console.error(e);if(parent!==window)parent.postMessage({type:'quantum-flight',event:'exit'},location.origin);document.querySelector('article')!.textContent='Unable to load the circuit. Check graphics acceleration and reload.'})
