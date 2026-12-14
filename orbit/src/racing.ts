import * as THREE from 'three/webgpu'
import {atmosphere,disk,hull,makeRenderer,disposeTree} from './renderer'
async function launch(){
 const root=document.createElement('canvas')
 const {renderer}=await makeRenderer(root,message=>{
  window.onblur?.(new FocusEvent('blur'))
  const p=document.createElement('p')
  p.textContent=message+' · Reload to restore the hangar.'
  document.querySelector('#menu')!.prepend(p)
 })
 // @ts-expect-error virtual module assembled from the same sources as the offline build
 const {mount}=await import('virtual:quantum')
 mount(THREE,{renderer,atmosphere,disk,hull,disposeTree})
}
launch().catch(e=>{console.error(e);document.querySelector('article')!.textContent='Unable to load the circuit. Check graphics acceleration and reload.'})
