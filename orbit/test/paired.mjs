import {createServer,request as proxy} from 'node:http'
// Two local pilot identities, fixed 60 ms simulated round trip plus bounded jitter.
// Use an isolated scratch directory containing the two exported flight builds.
import {startWing,wingView,advanceWing} from '../../server/abyss-wing.js'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const modern=process.argv[2]==='p0'
const {flightResponse}=await import(pathToFileURL(resolve('p0/sheet-auth.js')))
const gear=[{shipNum:1,color:'blue'},{shipNum:2,color:'purple'}]
let pair,messages=[],starts=[]
function answer(req,res,object,code=200){
 const json=JSON.stringify(object)
 if(modern&&object.sequence>0)return flightResponse(req,res,new Response(json,{status:code}))
 res.writeHead(code,{'Content-Type':'application/json','Content-Length':Buffer.byteLength(json)}).end(json)
}
for(let id=0;id<2;id++)createServer(async(req,res)=>{
 if(req.url==='/report'){
  let stats=[0,1].map(i=>{
   const list=messages.filter(a=>a.id===i),intervals=list.slice(1).map((a,j)=>a.wall-list[j].wall).sort((a,b)=>a-b)
   return {pilot:i,inputs:list.length,p95Interval:intervals[Math.floor(intervals.length*.95)],gap:Math.max(...intervals),status:pair?.[i].simulation.status,tick:pair?.[i].simulation.tick,retry:list.filter(a=>a.status!==200).length}
  })
  return answer(req,res,stats)
 }
 if(!req.url.startsWith('/api/sheet/')){
  const r=proxy({hostname:'127.0.0.1',port:4173,path:req.url,method:req.method,headers:req.headers},a=>{res.writeHead(a.statusCode,a.headers);a.pipe(res)})
  r.on('error',()=>res.writeHead(502).end());req.pipe(r);return
 }
 if(req.url==='/api/sheet/profile')return answer(req,res,{signedIn:true,rulesVersion:'abyss-fixed-step-v12',rewardsEnabled:true,rerollsEnabled:true,displayName:'QA '+id,ship:gear[id],ownedShips:[gear[id]]})
 let body=''
 for await(const part of req)body+=part
 const msg=JSON.parse(body||'{}')
 if(msg.action==='start'){
  starts[id]=[req,res]
  if(starts.filter(Boolean).length===2){
   pair=startWing(Date.now(),gear.map(ship=>({ship,level:12,gear:3,stage:1})))
   pair.forEach((p,i)=>{p.simulation.rng=544+i;answer(...starts[i],wingView(p,pair[1-i]))})
  }
  return
 }
 if(msg.action!=='wing')return answer(req,res,{})
 // A fixed 60 ms network path with bounded deterministic jitter. No real users or credential checks.
 const delay=30+Math.floor(7*Math.sin(msg.sequence*1.3))
 setTimeout(()=>{
  const wall=Date.now(),a=pair[id],b=pair[1-id]
  const status=advanceWing(a,b,msg,wall)
  messages.push({wall,id,status})
  const view=wingView(a,b)
  setTimeout(()=>answer(req,res,view,status),delay)
 },delay)
}).listen(4192+id,'127.0.0.1')
