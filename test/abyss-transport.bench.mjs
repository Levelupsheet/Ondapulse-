import {startWing,advanceWing,wingView} from '../server/abyss-wing.js'
import {gzipSync} from 'node:zlib'
const f={ship:{shipNum:2,color:'purple'},level:8,stage:5,gear:2}
const r=startWing(0,[f,f]);let raw=0,zip=0,peak=0,samples=[]
for(const [i,run] of r.entries())run.simulation.rng=619+i
for(let i=1;i<=800;i++){
 for(const [j,a] of r.entries()){
  const b=r[1-j],t=performance.now()
  advanceWing(a,b,{sequence:i,input:{dx:0,dy:0,fire:true,target:{x:360+260*Math.sin(i/12+j),y:1050}}},i*75)
  const v=wingView(a,b),s=JSON.stringify(v)
  samples.push(performance.now()-t)
  raw+=s.length;zip+=gzipSync(s,{level:1}).length
  peak=Math.max(peak,v.bullets.length+v.missiles.length+v.enemies.length+v.enemyBullets.length+v.shards.length+v.powerups.length+(v.wing?.bullets.length||0))
 }
}
samples.sort((a,b)=>a-b)
console.log({raw,zip,peak,tick:r.map(a=>a.simulation.tick),ms:[.5,.95,.99].map(x=>samples[Math.floor(x*samples.length)])})
