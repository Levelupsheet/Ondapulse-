// Loopback-only QA service for a clean, ephemeral browser test. No live identities.
import http from 'node:http'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {startAuthority} from '../../server/abyss-authority.js'
import {RULES_VERSION} from '../../server/abyss-simulation.js'
import {authorityOperation} from '../../server/abyss-authority-store.js'
const db=new PGlite()
process.env.ABYSS_ENCOUNTERS_V2='1'
process.env.ABYSS_PLANET_V1='1'
await db.exec(`
 CREATE TABLE sheet_identity_profiles(subject text primary key);
 CREATE TABLE sheet_abyss_sessions(token_hash text primary key,subject text,expires_at timestamptz);
 CREATE TABLE sheet_abyss_profiles(subject text primary key,progression jsonb);
 CREATE TABLE sheet_abyss_authoritative_runs(id uuid primary key,subject text,session_hash text,rules_version text,status text,private_state jsonb,updated_at timestamptz);
 INSERT INTO sheet_identity_profiles VALUES ('pilot');
 INSERT INTO sheet_abyss_sessions VALUES ('session','pilot',now()+interval '1 hour');
 INSERT INTO sheet_abyss_profiles VALUES ('pilot','{"shards":106,"hulls":{"1-blue":{"xp":345,"damage":2}}}');
`)
const input=data=>authorityOperation({connect:async()=>({release(){},query:db.query.bind(db)})},'pilot','session',data,true)
let dropped=false,serial=0
const noStore={'Cache-Control':'no-store'}
const server=http.createServer(async(req,res)=>{
 const path=req.url.split('?')[0]
 const reply=(status,body)=>res.writeHead(status,{...noStore,'Content-Type':'application/json'}).end(JSON.stringify(body))
 try{
  if(req.headers.host!=='127.0.0.1:8083')return reply(403,{})
  if(path==='/'){
   const run=startAuthority(Date.now(),12345)
   run.ship={shipNum:1,color:'blue'}
   Object.assign(run.simulation.encounter,{phase:'choice',cleared:1,until:840})
   run.simulation.stage=2;run.simulation.loot=31;run.simulation.player.hp-=3
   await db.query('INSERT INTO sheet_abyss_authoritative_runs VALUES ($1,$2,$3,$4,$5,$6::jsonb,now())',[run.runId,'pilot','session',RULES_VERSION,'active',JSON.stringify(run)])
   const land=await input({action:'planet',op:'land',stage:1,loadout:++serial%2?'scout':'warden',runId:run.runId})
   if(land.status!==200)return reply(land.status,land.data)
   res.writeHead(200,{...noStore,'Content-Type':'text/html'})
   return res.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#091023">
    <iframe style="border:none;width:100vw;height:100dvh" src="/orbit/planet.html?run=${run.runId}&stage=1&hull=3&paint=red&return=4&backend=webgl"></iframe>
    <script>onmessage=e=>{
      if(e.origin!==location.origin||e.source!==document.querySelector('iframe')?.contentWindow)return
      if(e.data?.type==='k9-prepare')e.source.postMessage({type:'k9-prepared',ticket:e.data.ticket,ok:true},location.origin)
      if(e.origin===location.origin&&e.data?.type==='k9-space'){window.restored=e.data;document.querySelector('iframe').remove()}}</script>`)
  }
  if(path==='/api/sheet/authority'&&req.method==='POST'&&req.headers.origin==='http://127.0.0.1:8083'){
   let body=''
   for await(const b of req){body+=b;if(body.length>800)return reply(413,{})}
   const action=JSON.parse(body)
   if(action.action!=='planet')return reply(400,{})
   const result=await input(action)
   if(!dropped&&result.data.receipt&&action.op==='input'){
    dropped=true;console.log('Simulating lost settlement response');return reply(503,{})
   }
   return reply(result.status,result.data)
  }
  if(path==='/inventory')return reply(200,{dropped,...(await db.query('SELECT progression FROM sheet_abyss_profiles')).rows[0]})
  if(!/^\/orbit\/(planet\.html|assets\/[\w.-]+\.(?:js|css|glb|webp))$/.test(path))return reply(404,{})
  const file=await readFile(new URL('../dist-test/'+path.slice('/orbit/'.length),import.meta.url))
  const type={html:'text/html',js:'text/javascript',css:'text/css',webp:'image/webp',glb:'model/gltf-binary'}[path.split('.').at(-1)]
  res.writeHead(200,{'Content-Type':type,'Cache-Control':type==='text/html'?'no-store':'public,max-age=300'}).end(file)
 }catch(error){console.error(error.message);reply(500,{})}
})
server.listen(8083,'127.0.0.1',()=>console.log('test server ready'))
