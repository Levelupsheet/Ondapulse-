import assert from 'node:assert/strict'
import {race,tick,step,order,course,bot} from './src/sim.mjs'
import {attach,valid} from './rooms.mjs'
import http from 'node:http'
import {WebSocket} from 'ws'
import {setTimeout as sleep} from 'node:timers/promises'
assert(!valid([1,2,0,0,0,0]))
assert(!valid([1,1,0,1,0,0,1]))
assert(!valid([NaN,1,0,0,0,0]))
let g=race(0,1,'Practice',2,[]),a=g.cars[0]
for(let j=0;j<90;j++)tick(g,[[0,1,0,1,0,0]])
assert(a.e<70&&a.v>130)
a.x=g.c.w;tick(g);assert(a.h<95)
a.immune=0;tick(g,[[0,0,0,0,0,1]]);assert(Math.abs(a.x)<.1)
a.s=g.c.length-.02;tick(g);assert(!a.lap)
let sg=race(3,3,'Survival',1,[[1,'blue']]);sg.cars[0].h=1;sg.cars[0].x=100;tick(sg);assert(sg.cars[0].out)
let begin=performance.now(),cpu=process.cpuUsage(),total=0
for(let i=0;i<8;i++){
 assert.deepEqual(course(i).at(450),course(i).at(450))
 let times=[]
 for(let level=0;level<5;level++){
  let r=race(i,3,'Quick Race',level,[])
  while(r.t<350&&!r.cars.every(p=>p.done))tick(r)
  for(let p of r.cars)assert(p.done&&p.zone===60&&p.lap===3&&p.best>0&&p.v<450)
  times.push(order(r)[0].done.toFixed(2));total+=r.t
 }
 console.log(i+1,times.join(' '))
}
console.log('240 finishes. simulated room seconds',total.toFixed(2),'wall ms',Math.round(performance.now()-begin),'cpu us',process.cpuUsage(cpu),'rss MiB',Math.round(process.memoryUsage().rss/1048576))
let server=http.createServer(),origin='https://www.sheethole.net',receipts=[]
let host=attach(server,{origin,identify:req=>({id:req.headers.cookie,name:'Pilot',ships:[[1,'blue']],eligible:true,xp:100}),settle:r=>{receipts.push(r);return {xp:20}},wait:500,countdown:.2})
await new Promise(done=>server.listen(0,'127.0.0.1',done))
let url='ws://127.0.0.1:'+server.address().port+'/quantum-api/live'
let clients=[],bytes=0,updates=0
// A busy browser can take longer than a fixed sleep even to open loopback.
async function until(check,label){
 const deadline=performance.now()+8000
 while(!check()){
  assert(performance.now()<deadline,'Timed out waiting for '+label)
  await sleep(25)
 }
}
const connect=(id,join=true,ship=[1,'blue'])=>{
 let ws=new WebSocket(url,{origin,headers:{cookie:id}})
 clients.push(ws)
 ws.on('error',()=>{})
 ws.on('close',code=>{ws.closeCode=code})
 ws.on('open',()=>{if(join)ws.send(JSON.stringify({join:0,ship}))})
 ws.on('message',raw=>{
  bytes+=raw.length
  let a=JSON.parse(raw)
  if(a.start){ws.id=a.id;ws.me=a.me;assert.equal(a.ships.length,6)}
  if(a.cars){
   updates++;ws.state=a
   // Suppress every 7th update and vary delivery time.
   if(updates%7)setTimeout(()=>{if(ws.readyState===1)ws.send(JSON.stringify({input:[.02,1,0,0,0,0],seq:++ws.seq,stamp:0}))},20+updates%80)
  }
 });ws.seq=0;return ws
}
try{
 let invalid=connect('bad',true,[3,'red']);await until(()=>invalid.readyState===3,'ship refusal');assert.equal(invalid.closeCode,1008)
 let quit=connect('cancel');await until(()=>host.queue.size===1,'queued pilot');quit.close();await until(()=>host.queue.size===0,'queue cancellation')
 let p=connect('one'),q=connect('two');await until(()=>p.state?.cars[0][2]>0&&q.id,'paired race');assert.equal(p.id,q.id)
 let dup=connect('one');await until(()=>dup.readyState===3,'duplicate refusal');assert.equal(dup.id,undefined)
 p.terminate();await until(()=>host.clients.get('one')?.ws===null,'pilot disconnect')
 let resumed=connect('one',false);await until(()=>resumed.id,'resume');assert.equal(resumed.id,q.id)
 let six=Array.from({length:6},(_,i)=>connect('six'+i))
 await until(()=>six.every(x=>x.state?.cars[0][2]>0),'six pilots driving');assert.equal(new Set(six.map(s=>s.me)).size,6);assert.equal(host.rooms.size,2)
 await until(()=>[...host.rooms].every(r=>r.humans.every(p=>p.turns>=15)),'all eight pilots meet the steering requirement')
 for(let r of host.rooms){
  for(let a of r.g.cars){a.zone=60;a.lap=2;a.s=r.g.c.length*3-8;a.v=200;a.start=0}
 }
 await until(()=>receipts.length>=8&&six.every(x=>x.state?.final),'finish receipts');assert.equal(receipts.length,8);assert.equal(new Set(receipts.map(x=>x.subject)).size,8)
 assert(six.every(x=>x.state.final))
 console.log('2 + 6 client rooms, cancel, mixed AI, rejected duplicate, unauthorized ship, resume, forced finish and single callback per human passed.',updates,'snapshots',bytes,'bytes')
}finally{clients.forEach(s=>s.terminate());host.close();server.close()}
// Immunity timers can be negative after expiry. Contact must still resolve once.
{
 const r=race(0,1,'Quick Race',1,[]),[p,q]=r.cars
 Object.assign(p,{s:90,x:0,v:428,immune:-1})
 Object.assign(q,{s:96.7,x:0,v:0,immune:-1})
 const idle=r.cars.map(()=>[0,0,0,0,0,0])
 tick(r,idle);assert.equal(p.hits,1);assert.equal(q.hits,1)
 tick(r,idle);assert.equal(p.hits,1)
 let solo=race(2,1,'Practice',1,[]),pilot=solo.cars[0]
 Object.assign(pilot,{v:220,x:8,s:320})
 const held=[[0,1,0,0,0,1]]
 tick(solo,held)
 const start=pilot.v
 for(let i=0;i<80;i++)tick(solo,held)
 assert(pilot.v>start+45)
 assert(pilot.s>320&&!pilot.done)
 console.log('Pass-through collision, immunity, held recovery and forward progress passed.')
}
