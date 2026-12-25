import {map as site} from './destination.js'
import {lootNote} from '../../server/expedition-sim.js'
import type {Frame} from './outpost'


// North-up plot in simulation units. Reuse markers rather than re-parsing SVG
// while enemies are moving. Touch layouts pay no map drawing cost.
const wide=matchMedia('(min-width:960px) and (min-height:555px) and (pointer:fine)')
export function survey(){
 const svg=document.querySelector<SVGSVGElement>('#survey svg')!
 const data=document.getElementById('contacts')!
 const cargo=document.querySelectorAll<HTMLElement>('#slots i')
 // Each mark's colours come from its class (planet.css, kit tokens).
 const circle=(x:number,z:number,r:number,name:string)=>{
  const o=document.createElementNS('http://www.w3.org/2000/svg','circle')
  for(const [key,value] of Object.entries({cx:x,cy:z,r,class:name}))o.setAttribute(key,String(value))
  svg.append(o)
  return o
 }
 let built=false,next=0,last='',dock:SVGCircleElement,gem:SVGCircleElement,cache:SVGCircleElement,pilot:SVGCircleElement
 const contacts:SVGCircleElement[]=[]
 function init(){
  for(const [x,z,r] of site.obstacles)circle(x,z,r,'sv-rock')
  for(const [x,z] of site.hazards)circle(x,z,1.6,'sv-vent')
  const pad=site.extraction
  gem=circle(0,0,1.1,'sv-shard')
  dock=circle(pad.x,pad.z,pad.radius,'sv-pad')
  cache=circle(site.cache[0],site.cache[1],1,'sv-cache')
  pilot=circle(0,0,1.15,'sv-pilot')
  built=true
 }
 const move=(el:SVGCircleElement,o:{x:number,z:number})=>{
  el.setAttribute('cx',o.x.toFixed(1));el.setAttribute('cy',o.z.toFixed(1))
 }
 return (g:Frame)=>{
  if(!wide.matches)return
  const now=performance.now()
  if(now<next)return
  next=now+120
  if(!built)init()
  move(dock,g.pad||site.extraction);dock.style.visibility=g.phase==='return'?'visible':'hidden'
  gem.style.visibility=g.shard?'visible':'hidden';if(g.shard)move(gem,g.shard)
  move(pilot,g.player);cache.style.visibility=g.cache?'hidden':'visible'
  while(contacts.length<g.enemies.length)contacts.push(circle(0,0,.88,'sv-hostile'))
  contacts.forEach((marker,i)=>{
   const target=g.enemies[i]
   marker.style.visibility=target?'visible':'hidden'
   if(!target)return
   move(marker,target)
   marker.setAttribute('r',target.type==='keeper'?'1.65':'.88')
  })
  const signature=[(g.player as {kit?:string}).kit,g.enemies.length,g.phase,...g.loot].join('/')
  if(signature===last)return
  last=signature
  data.textContent=g.phase==='return'?'Board at beacon':g.enemies.length+' hostile'+(g.enemies.length===1?'':'s')
  cargo.forEach((slot,i)=>{
   const item=site.loot[g.loot[i]]
   slot.dataset.grade=item?String(item[1]):''
   slot.title=item?String(item[0])+' · '+lootNote(String(item[0]))[0]:'Empty'
  })
 }
}
