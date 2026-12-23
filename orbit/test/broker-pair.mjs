// Local integration host for an unmodified built flight client on 4283.
// The external provider is replaced with two synthetic identities. All code,
// cookie and session exchanges from the local SheeT ID broker onward are real.
// No access to any deployed server. No run edits, accelerated clocks or game hooks.
import {createServer,request} from 'node:http'
import {PGlite} from '@electric-sql/pglite'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {sheetIdentity} from '../../server/sheet-id.js'
import {randomUUID} from 'node:crypto'

const {abyssIdentity}=await import(pathToFileURL(resolve(process.argv[2],'sheet-auth.js')))
const base='http://127.0.0.1:4282'
const account=new PGlite(),points=new PGlite()
const sql=path=>readFile(new URL('../../'+path,import.meta.url),'utf8')
await account.exec(await sql('server/schema.sql'))
for(const name of ['001-identity-points','003-identity-resolver','004-abyss-rewards','006-abyss-respin','012-abyss-boosted-roll']){
 await points.exec(await sql('universe/migrations/'+name+'.sql'))
}
const pilots=[]
for(let i=0;i<2;i++){
 const id='local-pilot-'+i,subject='google:'+id,stage=i?5:4
 const progression={shards:9000,hulls:{'1-purple':{xp:38250,gear:3,stage,saved:true}}}
 await account.query("insert into sheet_identity_profiles(subject,email,display_name) values ($1,$2,$3)",[subject,id+'@example.invalid','Pilot '+i])
 await account.query("insert into sheet_abyss_profiles(subject,ship_number,color,progression) values($1,1,'purple',$2::jsonb)",[subject,JSON.stringify(progression)])
 await points.query('select universe.credit_abyss_flight($1,$2,$3)',[id,randomUUID(),65+i])
 pilots.push({id,stage,actions:[],received:0,bytes:0,paired:0,simultaneous:0,last:{}})
}
process.env.ABYSS_PLANET_V1='1'
process.env.ABYSS_ENCOUNTERS_V2='1'
const env={ONDAPULSE_PUBLIC_ORIGIN:'https://onda-staging.sheethole.net',ABYSS_SP_EARNING:'1'}
const query=account.query.bind(account)
const pool={query,connect:async()=>({query,release(){}})}
const marker=req=>Number(/(?:^|; )fixture=([01])(?:;|$)/.exec(req.headers.cookie||'')?.[1])
const provider={session:async req=>{
 const pilot=pilots[marker(req)]
 return pilot?{subject:'google:'+pilot.id}:null
}}
const broker=sheetIdentity(pool,provider,env,points)
const report=(p,msg,s,status,bytes)=>{
 if(!p)return
 if(!['wing','input'].includes(msg.action)){
   const label=[msg.action,status,s?.phase].filter(Boolean).join('-')
   if(p.actions.at(-1)!==label)p.actions.push(label)
 }
 if(!s?.player)return
 p.received++
 p.bytes+=bytes
 if(msg.action==='wing'){
   p.paired++
   if(s.boss)p.wingBoss=s.boss.kind
   if(s.clear?.impact?.tick)p.impact=s.clear.impact.tick
   if(s.sheetShard)p.before=s.loot
   if(s.sheetPickup&&p.before!==undefined&&p.after===undefined)p.after=s.loot
   if(s.shots&&s.wing?.bullets?.length)p.simultaneous++
 }
 if(msg.action==='input'&&s.status==='extracted'){
   p.soloLoot=s.loot
   p.destination=s.stage
 }
 const target=s.boss||s.enemies?.find(e=>e.y<990)
 p.last={stage:s.stage,phase:s.encounter?.phase,tick:s.tick,status:s.status,boss:s.boss?.kind,
   aim:target?target.x+target.width/2:360+200*Math.sin(s.tick/45),
   core:Boolean(s.core),hp:s.player.hp,other:s.wing?.player.hp,shots:s.shots,loot:s.loot,kill:s.clear?.impact?.tick,pickup:s.sheetPickup}
}
const clients=pilots.map(pilot=>abyssIdentity({origin:base,broker:base,internal:base,earning:true},async(url,opts)=>{
 if(!url.startsWith(base+'/api/auth/sheet/'))throw Error('Unexpected upstream')
 const response=await fetch(url,opts)
 if(url.endsWith('/abyss-authority')){
   const data=await response.clone().text()
   report(pilot,JSON.parse(opts.body),JSON.parse(data),response.status,Buffer.byteLength(data))
 }
 return response
}))
let lock=Promise.resolve()
async function serve(req,res){
 if(req.headers.host!=='127.0.0.1:4282')return res.writeHead(403).end()
 const url=new URL(req.url,base)
 if(url.origin!==base)return res.writeHead(403).end()
 if(/^\/fixture\/[01]$/.test(url.pathname)){
   const i=Number(url.pathname.at(-1))
   res.writeHead(303,{Location:'/api/sheet/login','Set-Cookie':'fixture='+i+'; Path=/; HttpOnly; SameSite=Lax'})
   return res.end()
 }
 if(url.pathname==='/report')return res.end(JSON.stringify(pilots))
 if(url.pathname.startsWith('/api/auth/sheet/')){
   // Only translate the approved callback into the isolated browser origin.
   const head=res.writeHead.bind(res)
   res.writeHead=(code,headers)=>{
     if(headers.Location){
       const to=new URL(headers.Location,base)
       if(to.origin!=='https://abyss-staging.sheethole.net'||to.pathname!=='/api/sheet/callback')throw Error('Unexpected callback')
       headers.Location=base+to.pathname+to.search
     }
     return head(code,headers)
   }
   const task=lock.then(()=>broker(req,res,url))
   lock=task.catch(()=>{})
   return task
 }
 if(url.pathname.startsWith('/api/sheet/')){
   const client=clients[marker(req)]
   if(!client)return res.writeHead(403).end()
   return client(req,res)
 }
 const pipe=request({hostname:'127.0.0.1',port:4283,path:req.url},r=>{
   res.writeHead(r.statusCode,r.headers)
   r.pipe(res)
 })
 pipe.on('error',()=>res.writeHead(502).end())
 req.pipe(pipe)
}
createServer((req,res)=>serve(req,res).catch(e=>{
 console.error('request failed',e.name,e.code)
 if(!res.headersSent)res.writeHead(500)
 res.end()
})).listen(4282,'127.0.0.1',()=>console.log('ready'))
