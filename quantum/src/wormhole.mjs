import {course,random,JUMP} from './sim.mjs'
// A single rolling lap using Quantum's fixed step. Three characters per tick
// fit 240 ticks in one existing flight request, including its session fields.
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
export function packDrive([steer,gas,brake,boost,,use]){
 const signed=n=>Math.round(Math.max(-1,Math.min(1,n))*31)+31
 const bits=signed(steer)|(Math.round(Math.max(0,Math.min(1,gas))*31)<<6)|(Math.round(Math.min(1,Math.max(0,brake))*15)<<12)|
            (+!!boost<<16)|(+!!use<<17)
 return alphabet[bits&63]+alphabet[(bits>>6)&63]+alphabet[bits>>12]
}
export function unpackDrive(word){
 const a=alphabet.indexOf(word[0]),b=alphabet.indexOf(word[1]),c=alphabet.indexOf(word[2])
 if(a<0||a>62||b<0||b>31||c<0)throw Error('Invalid race controls')
 return [(a-31)/31,b/31,(c&15)/15,(c>>4)&1,0,c>>5]
}
// Rival skill by stage: a gentler first race and a slower climb to the same ceiling.
export const rivalLevel=stage=>Math.min(5,1.7+(Math.max(2,stage)-2)*.38)
// How a wormhole race is laid out (directive V2.0 G-2, G-4). The race is the last `distance`
// metres of the lap (at least `start` of the lap is skipped), so every route takes about the same
// time and ends at the exit. Its twenty gates are spread evenly over that distance.
// Hazards are placed for each race from its layout seed: none in the first `clear[0]` or the last
// `clear[1]` of the race, at least `apart` of the race between two of them, an ordinary black
// hole only where the route bends less than `bend[0]`, a jump-well only on the straightest places.
export const LAYOUT=Object.freeze({
 start:.14,distance:18500,clear:[.12,.08],apart:.08,jitter:.009,bend:[.16,.07],
 holes:stage=>Math.min(5,3+Math.floor(Math.max(0,stage-2)/4)),
 jumps:stage=>Math.min(3,1+Math.floor(Math.max(0,stage-2)/4)),
 others:['meteor','beam']
})
const calm=['pad','gate','heal','pad','gate']
// The sharpest change of direction, in radians per 20 m, between `from` and `to` metres along.
function bend(c,from,to){
 let worst=0
 for(let s=from;s<=to;s+=20){
  const a=c.at(s-20),b=c.at(s),d=c.at(s+20)
  const u=[b.x-a.x,b.y-a.y,b.z-a.z],v=[d.x-b.x,d.y-b.y,d.z-b.z]
  const dot=u[0]*v[0]+u[1]*v[1]+u[2]*v[2],m=Math.hypot(...u)*Math.hypot(...v)||1
  worst=Math.max(worst,Math.acos(Math.max(-1,Math.min(1,dot/m))))
 }
 return worst
}
export function layoutFor(c,stage,layout){
 const L=LAYOUT,rng=random((layout>>>0)^0x9e3779b9),from=c.start,span=c.length-from
 const lo=from+span*L.clear[0],hi=c.length-span*L.clear[1],slot=i=>from+span*(i+.52)/20
 const open=[];for(let i=0;i<20;i++)if(slot(i)-span*L.jitter>=lo&&slot(i)+span*L.jitter<=hi)open.push(i)
 const jumps=L.jumps(stage),holes=L.holes(stage)-jumps
 const kinds=[...Array(holes).fill('well'),...L.others]
 // Jump-wells take the straightest places that leave room for each other.
 const straight=open.map(i=>[bend(c,slot(i)-JUMP.warn,slot(i)+JUMP.gap+120),i]).sort((a,b)=>a[0]-b[0])
 let chosen
 for(let attempt=0;attempt<400&&!chosen;attempt++){
  const pool=straight.slice(0,Math.min(straight.length,jumps+2+Math.floor(attempt/40))),used=new Map()
  while(used.size<jumps&&pool.length){
   const [,i]=pool.splice(Math.floor(rng()*pool.length),1)[0]
   if(![...used.keys()].some(j=>Math.abs(j-i)<2))used.set(i,'jumpwell')
  }
  if(used.size<jumps)continue
  // The rest go anywhere that keeps the spacing; a black hole also needs a gentle bend.
  const order=[...kinds];for(let k=order.length-1;k>0;k--){const j=Math.floor(rng()*(k+1));[order[k],order[j]]=[order[j],order[k]]}
  let ok=true
  for(const kind of order){
   const free=open.filter(i=>![...used.keys()].some(j=>Math.abs(j-i)<2)&&(kind!=='well'||bend(c,slot(i)-200,slot(i)+60)<=L.bend[0]+attempt*.002))
   if(!free.length){ok=false;break}
   used.set(free[Math.floor(rng()*free.length)],kind)
  }
  if(ok)chosen=used
 }
 if(!chosen)throw Error('No hazard layout')
 return c.zones.map((z,i)=>{
  const kind=chosen.get(i)
  if(!kind)return {s:slot(i),kind:calm[i%5],x:calm[i%5]==='gate'?0:((i+c.id)%3-1)*c.w*.54,b:calm[i%5]==='gate'?c.w:8}
  const s=slot(i)+(rng()*2-1)*span*L.jitter,side=rng()<.5?-1:1
  if(kind==='jumpwell')return {s,kind,x:0,b:c.w}
  return {s,kind,x:side*c.w*(kind==='well'?.5:.54*Math.round(rng())),b:8}
 })
}
export function rollingGrid(game,stage=2,layout=stage*7919+1){
 game.wormhole=true
 game.level=rivalLevel(stage)
 game.layout=layout>>>0
 const c=game.c=course(game.c.id,619+game.c.id,true)
 c.start=Math.max(c.length*LAYOUT.start,c.length-LAYOUT.distance)
 c.zones=layoutFor(c,stage,game.layout)
 const gaps=c.zones.filter(z=>z.kind==='jumpwell')
 c.items=Array.from({length:18},(_,i)=>{
  let s=c.start+(c.length-c.start)*(i+1)/19
  // No pod on a jump-well's approach strip or over its gap.
  for(const z of gaps)if(s>z.s-90&&s<z.s+JUMP.gap+70)s=z.s+JUMP.gap+80
  return {s,x:((i*5+c.id+1)%3-1)*c.w*.52,kind:['Hyperdrive','Seeker','Aegis','EMP','Mine'][(i*2+Math.floor(i/5)+c.id)%5]}
 })
 c.mapScale=96/Math.max(...c.points.map(p=>Math.max(Math.abs(p.z),Math.abs(p.x)*.78)))
 for(const car of game.cars){
  car.v=168;car.s=car.grid=c.start-Math.floor((5-car.i)/2)*32
 }
 return game
}
export const circuitFor=stage=>(stage-2)%8
