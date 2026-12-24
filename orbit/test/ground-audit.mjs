// Ground mission audit: three scripted pilots on every world and both suits. Prints the phase
// reached, seconds until the boss falls, damage taken and the lowest health. Not a test: run it
// before and after a combat change and compare.  node test/ground-audit.mjs
import {expedition,stepExpedition,HZ,REST} from '../../server/expedition-sim.js'
const bots={
 // Walks at the first hostile, stops at 3 m, holds strike, pulse and surge. Never dodges.
 hold(s){const p=s.player,t=s.enemies[0]||p,x=t.x-p.x,z=t.z-p.z,d=Math.hypot(x,z),m=d>3?1/d:0;return {x:x*m,z:z*m,buttons:13}},
 // Same walk with every button held, dodge included (the browser smoke pilot).
 mash(s){const p=s.player,t=s.enemies[0]||p,x=t.x-p.x,z=t.z-p.z,d=Math.hypot(x,z),m=d>3?1/d:0;return {x:x*m,z:z*m,buttons:15}},
 // Keeps its distance and side-steps marked ground.
 skirmish(s){
  const p=s.player,boss=s.enemies.find(e=>e.type==='keeper'),target=boss||s.enemies[0]
  if(!target)return REST
  const dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz)||1,range=boss?6:4
  const speed=d>range+1?1:d<range-1?-1:0
  const marked=s.enemies.some(e=>e.warn?.areas.some(a=>Math.hypot(a.x-p.x,a.z-p.z)<a.r+.6))
  return {x:(marked?-dz:dx*speed)/d,z:(marked?dx:dz*speed)/d,buttons:1|4|(p.hp<p.max*.5?8:0)}
 }
}
const rows=[]
for(const stage of [1,2,3])for(const kit of ['scout','warden'])for(const [name,bot] of Object.entries(bots)){
 const s=expedition(kit,stage);s.phase='active'
 let taken=0,low=s.player.hp,waves=[]
 while(s.phase==='active'&&s.tick<180*HZ){
  const hp=s.player.hp,wave=s.wave
  stepExpedition(s,bot(s))
  taken+=Math.max(0,hp-s.player.hp);low=Math.min(low,s.player.hp)
  if(s.wave!==wave)waves.push(+(s.tick/HZ).toFixed(1))
 }
 rows.push({stage,kit,bot:name,phase:s.phase,seconds:+(s.tick/HZ).toFixed(1),waves:waves.join('/'),taken,low,max:s.player.max,fatal:s.fatalHit?.source||''})
}
console.table(rows)
console.log(JSON.stringify({cleared:rows.filter(r=>r.phase==='return').length,of:rows.length,
 meanSeconds:+(rows.filter(r=>r.phase==='return').reduce((n,r)=>n+r.seconds,0)/Math.max(1,rows.filter(r=>r.phase==='return').length)).toFixed(1)}))
