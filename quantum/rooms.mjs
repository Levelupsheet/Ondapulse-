import {race,order,tick} from './src/sim.mjs'
import {randomUUID} from 'node:crypto'
import {WebSocketServer} from 'ws'
export const valid=a=>Array.isArray(a)&&a.length===6&&a.every((x,i)=>Number.isFinite(x)&&x<=1&&x>=(i===0||i===4?-1:0)&&(![3,5].includes(i)||Number.isInteger(x)))
const send=(ws,data)=>{if(ws?.readyState===1&&ws.bufferedAmount<32768)ws.send(JSON.stringify(data))}
const idle=[0,0,0,0,0,0]
export function attach(server,{identify,settle,origin,limit=4,wait=12000,countdown=5,allowed=()=>true}){
 const sockets=new WebSocketServer({noServer:true,maxPayload:512,perMessageDeflate:false})
 const clients=new Map(),rooms=new Set(),queue=new Set()
 let pending=0
 server.on('upgrade',async(req,socket,head)=>{
  if(req.headers.origin!==origin||req.url!=='/quantum-api/live'||clients.size>=48||pending>=8)return socket.destroy()
  pending++
  try{
   let user=await identify(req)
   if(!user||socket.destroyed||clients.get(user.id)?.ws?.readyState===1)return socket.destroy()
   sockets.handleUpgrade(req,socket,head,ws=>{
    let p=clients.get(user.id)||{id:user.id}
    clients.set(p.id,p);Object.assign(p,{ws,user,seen:Date.now(),input:idle,seq:-1,rate:0,epoch:Date.now()})
    if(p.room&&!p.room.ended&&!p.forfeit)introduce(p);else if(p.room)ws.close()
    ws.on('error',()=>ws.terminate())
    ws.on('close',()=>{if(p.ws!==ws)return;queue.delete(p);p.ws=null;p.input=idle;if(!p.room)clients.delete(p.id)})
    ws.on('message',raw=>{
     if(p.ws!==ws)return
     let now=Date.now()
     if(now-p.epoch>=1000){p.rate=0;p.epoch=now}
     if(++p.rate>55)return ws.close(1008)
     try{
      let a=JSON.parse(raw)
      if(a.join!==undefined&&!p.room&&!queue.has(p)){
       if(!Number.isInteger(a.join)||a.join<0||a.join>7||!allowed(a.join)||!p.user.ships.some(s=>JSON.stringify(s)===JSON.stringify(a.ship)))return ws.close(1008)
       Object.assign(p,{track:a.join,ship:a.ship,since:now});queue.add(p);send(ws,{queued:true})
      }else if(a.leave){
       p.forfeit=true;queue.delete(p);ws.close()
      }else if(p.room&&valid(a.input)&&Number.isSafeInteger(a.seq)&&a.seq>p.seq&&Number.isFinite(a.stamp)){
       p.input=a.input;p.seq=a.seq;p.stamp=a.stamp;p.seen=now
       if(a.input[0]!==0)p.turns++
      }
     }catch{ws.close(1008)}
    })
   })
  }catch{socket.destroy()}finally{pending--}
 })
 function introduce(p){
  let r=p.room
  send(p.ws,{start:true,me:r.humans.indexOf(p),id:r.id,track:p.track,ships:r.g.cars.map(a=>a.ship),names:r.g.cars.map((_,i)=>r.humans[i]?.user.name||['Nova','Kestrel','Sora','Vanta','Flux','Nyx'][i]),levels:r.humans.map(a=>1+Math.floor(a.user.xp/500))})
 }
 function release(r){
  rooms.delete(r)
  for(let p of r.humans){clients.delete(p.id);p.room=null;p.ws?.close(1000)}
 }
 let timer=setInterval(()=>{
  let now=Date.now()
  for(let p of queue){
   if(now-p.since>60000){queue.delete(p);p.ws?.close();continue}
   if(rooms.size>=limit)break
   let humans=[...queue].filter(a=>a.track===p.track).slice(0,6)
   if(humans.length<6&&now-p.since<wait)continue
   let r={id:randomUUID(),humans,g:race(p.track,3,'Online Race',1,humans.map(a=>a.ship)),delay:countdown}
   rooms.add(r)
   for(let a of humans){queue.delete(a);Object.assign(a,{room:r,turns:0,forfeit:false,seen:now});introduce(a)}
  }
  for(let r of rooms){
   let {g,humans}=r
   if(r.delay>0)r.delay-=.05
   else{
    let inputs=humans.map(p=>now-p.seen<450&&!p.forfeit?p.input:idle)
    for(let i=0;i<3;i++)tick(g,inputs)
   }
   humans.forEach((p,i)=>{
    let a=g.cars[i]
    if(!a.done&&!a.out&&(p.forfeit||now-p.seen>18000||g.t>360))a.out=g.t||.001
    if(a.done&&!p.submitted){
     p.submitted=true
     if(!p.forfeit&&p.turns>=15&&p.user.eligible&&a.zone===60&&a.lap===3){
      let pos=order(g).indexOf(a)+1
      Promise.resolve().then(()=>settle({id:r.id,subject:p.id,ship:p.ship,track:p.track,total:a.done,best:a.best,pos,opponents:humans.length-1})).then(receipt=>send(p.ws,{receipt})).catch(()=>console.error('Quantum settlement failed',r.id))
     }
    }
   })
   const final=humans.every((_,i)=>g.cars[i].done||g.cars[i].out)
   let cars=g.cars.map(a=>[a.s,a.x,a.v,a.dx,a.h,a.e,a.lap,a.start,a.best,a.zone,a.hits,a.fire,a.done||0,a.out||0,a.immune,a.turbo,a.jump||0].map(x=>typeof x==='number'?Math.round(x*1000)/1000:x))
   if(!r.ended)for(let p of humans)send(p.ws,{t:g.t,delay:r.delay,cars,stamp:p.stamp,final})
   if(final){r.ended??=now;if(now-r.ended>1800)release(r)}
  }
 },50)
 return {clients,rooms,queue,close(){clearInterval(timer);for(let p of clients.values())p.ws?.terminate();sockets.close()}}
}
