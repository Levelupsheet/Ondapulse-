// Run separately with node endurance.mjs. Uses real time, localhost and synthetic pilots only.
import {WebSocket} from 'ws'
import {attach} from './rooms.mjs'
import http from 'node:http'
import {bot,race} from './src/sim.mjs'
import assert from 'node:assert/strict'
import {setTimeout as sleep} from 'node:timers/promises'
const origin='https://www.sheethole.net',server=http.createServer(),receipts=[],clients=[]
const host=attach(server,{origin,wait:800,countdown:1,identify:req=>({id:req.headers.cookie,name:'Synthetic',eligible:true,xp:0,ships:[[1,'blue']]}),settle:r=>{receipts.push(r);return {xp:0}}})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
let cpu=process.cpuUsage(),begin=performance.now(),received=0,bytes=0,peak=0
const grids=new Set()
function pilot(id,track){
 const ws=new WebSocket('ws://127.0.0.1:'+server.address().port+'/quantum-api/live',{origin,headers:{cookie:id}})
 let g,i,seq=0
 clients.push(ws)
 ws.on('open',()=>ws.send(JSON.stringify({join:track,ship:[1,'blue']})))
 ws.on('message',msg=>{
  received++;bytes+=msg.length
  let s=JSON.parse(msg)
  if(s.start){g=race(s.track,3,'Online Race',3,s.ships);i=s.me;grids.add(s.id)}
  if(!s.cars)return
  g.t=s.t
  g.cars.forEach((p,k)=>{[p.s,p.x,p.v,p.dx,p.h,p.e,p.lap,p.start,p.best,p.zone,p.hits,p.fire,p.done,p.out,p.immune,p.turbo]=s.cars[k]})
  if(s.final){ws.final=s;return}
  const packet=JSON.stringify({input:bot(g,g.cars[i]).map(Number),seq:++seq,stamp:performance.now()})
  if(seq%19)setTimeout(()=>{if(ws.readyState===1)ws.send(packet)},20+(seq*11+i*7)%45)
 })
}
try{
 for(let i=0;i<8;i++)pilot('pilot'+i,i<6?0:1)
 while(performance.now()-begin<180000&&!clients.every(w=>w.final)){
  await sleep(250)
  peak=Math.max(peak,process.memoryUsage().rss)
 }
 assert.equal(grids.size,2)
 for(let ws of clients){assert(ws.final);assert.equal(ws.final.cars.length,6)}
 assert.equal(receipts.length,8)
 assert.equal(new Set(receipts.map(r=>r.subject)).size,8)
 assert(receipts.every(r=>r.total>50&&r.total<180&&r.pos>=1&&r.pos<=6&&r.best>0))
 console.log('2 rooms / 8 authenticated test doubles / 4 AI. All humans finished three laps without state injection.')
 console.log(receipts.map(r=>[r.subject,r.track,r.pos,r.total.toFixed(2)]))
 console.log({wallSeconds:(performance.now()-begin)/1000,cpuMicroseconds:process.cpuUsage(cpu),peakSampledRssMiB:peak/1048576,received,bytes})
}finally{clients.forEach(c=>c.terminate());host.close();server.close()}
