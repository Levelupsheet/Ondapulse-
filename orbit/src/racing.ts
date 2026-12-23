import {radiance,finishMaps} from './optics'
import {skyline,mirrorDeck} from './afterglow'
import {selectedHull} from './selected-hull'
import {circuitFor,packDrive,rollingGrid,unpackDrive} from '../../quantum/src/wormhole.mjs'
function embeddedRace(){
 const q=new URLSearchParams(location.search)
 if(parent===window||q.get('flight')!=='1')return null
 const stage=Number(q.get('stage')),hull=Number(q.get('hull')),paint=q.get('paint')
 if(!Number.isSafeInteger(stage)||stage<2||![1,2,3].includes(hull)||!['red','blue','green','orange','purple'].includes(paint||''))throw Error('Unknown circuit')
 const preset:Record<string,number>={saver:0,balanced:1,high:2,ultra:3,auto:4}
 const selected=preset[q.get('graphics')||'auto']
 const quality=Number.isInteger(selected)?selected:4
 const notify=(event:string,data={})=>parent.postMessage({type:'quantum-flight',event,...data},location.origin)
 let drive='',last=performance.now()
 function flush(){
  if(drive||performance.now()-last>=10000){notify('drive',{drive});drive='';last=performance.now()}
 }
 return {
  quality,track:circuitFor(stage),ship:[hull,paint],grid:(game:any)=>rollingGrid(game,stage),model:selectedHull(hull,paint!,quality<2||quality===4&&innerWidth<900).catch(()=>null),
  ready(){window.setInterval(flush,12000);notify('ready')},
  sample(input:[number,number,number,number,number,number]){
   const word=packDrive(input)
   drive+=word
   if(drive.length>=720)flush()
   return unpackDrive(word)
  },
  finish(rank:number){flush();notify('finish',{rank})},
  exit(){notify('exit')}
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
 },!wormhole||wormhole.quality===3)
 // @ts-expect-error virtual module assembled from the same sources as the offline build
 const {mount}=await import('virtual:quantum')
 window.addEventListener('pagehide',lens.reset)
 mount(THREE,{radiance,finishMaps,lens,skyline,mirrorDeck,wormhole,playerHull:await wormhole?.model,renderer,atmosphere,disk,hull,disposeTree})
}
launch().catch(e=>{console.error(e);if(parent!==window)parent.postMessage({type:'quantum-flight',event:'exit'},location.origin);document.querySelector('article')!.textContent='Unable to load the circuit. Check graphics acceleration and reload.'})
