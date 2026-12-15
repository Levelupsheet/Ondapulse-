// Run with a local SheeT build on port 4173. No network access outside loopback.
// Independent random test sessions share the real proxy, database and flight service.
import {createServer,request} from 'node:http'
import {randomBytes,createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {PGlite} from '@electric-sql/pglite'
import {authorityOperation} from '../../server/abyss-authority-store.js'
import {inspectAuthority} from '../../server/abyss-authority.js'
import {RULES_VERSION} from '../../server/abyss-simulation.js'
import {cachedPair} from '../../server/abyss-live.js'
import {hull} from '../../server/abyss-progress.js'
const {abyssIdentity}=await import(pathToFileURL(resolve(process.argv[2],'sheet-auth.js')))
const db=new PGlite()
process.env.ABYSS_ENCOUNTERS_V2='1'
process.env.ABYSS_PLANET_V1='1'
await db.exec(await readFile(new URL('../../server/schema.sql',import.meta.url),'utf8'))
const origin='http://127.0.0.1:4187',hash=t=>createHash('sha256').update(t).digest('base64url')
const pool={connect:async()=>({release(){},query:db.query.bind(db)})}
const pilots=[]
for(let i=0;i<2;i++){
 const subject='qa'+i,token=randomBytes(32).toString('base64url')
 const ship={shipNum:i+1,color:'blue'}
 await db.query('INSERT INTO sheet_identity_profiles(subject,email,display_name) VALUES($1,$2,$3)',[subject,subject+'@example.invalid',subject])
 await db.query("INSERT INTO sheet_abyss_sessions VALUES ($1,$2,now()+interval '1 hour')",[hash(token),subject])
 await db.query("INSERT INTO sheet_abyss_profiles(subject,ship_number,color,progression) VALUES($1,$2,'blue',$3::jsonb)",[subject,i+1,JSON.stringify({shards:9000,hulls:{}})])
 pilots.push({subject,token,ship,stage:i?2:5,frames:[],actions:[]})
}
let lock=Promise.resolve()
const sleep=n=>new Promise(done=>setTimeout(done,n))
const response=(o,status=200)=>new Response(JSON.stringify(o),{status})
async function serve(url,{body,headers}){
 const token=headers.Authorization?.slice(7)
 const who=(await db.query("SELECT subject FROM sheet_abyss_sessions WHERE token_hash=$1 AND expires_at>now()",[hash(token)])).rows[0]
 const pilot=pilots.find(p=>p.subject===who?.subject)
 if(!pilot)return response({},401)
 const {ship,subject,stage}=pilot
 if(url.endsWith('abyss-profile'))return response({signedIn:true,rulesVersion:RULES_VERSION,rewardsEnabled:true,encounters:true,displayName:subject,ship,shards:9000,ownedShips:[{...ship,progress:hull(null,ship)}]})
 const msg=JSON.parse(body)
 if(msg.action==='claim')return response({reward:null})
 if(msg.action==='wing'&&process.env.QA_GAP==='1'&&subject==='qa0'&&msg.sequence===22){
  pilot.restore??=Date.now()+2250
  if(Date.now()<pilot.restore)return response({},503)
 }
 const r=await authorityOperation(pool,subject,hash(token),msg,true)
 if(msg.action==='start'&&r.status===200){
  // Skip only the two initial solo waves. Exercise queue and extraction with real controls.
  const data=(await db.query('SELECT private_state FROM sheet_abyss_authoritative_runs WHERE id=$1',[r.data.runId])).rows[0].private_state
  const s=data.simulation
  s.stage=stage-1;s.loot=23;s.tick=420;data.startedAt=data.lastAt-7000
  Object.assign(s.encounter,{phase:'choice',cleared:stage-1,nextStage:stage,until:1620})
  await db.query('UPDATE sheet_abyss_authoritative_runs SET private_state=$1::jsonb WHERE id=$2',[JSON.stringify(data),data.runId])
  Object.assign(r.data,inspectAuthority(data))
 }
 if(msg.action==='wing'&&r.status===200){
  const v=r.data
  if(msg.sequence===8&&subject==='qa1'){
   const s=cachedPair(v.runId).rows.find(r=>r.id===v.runId).private_state.simulation
   s.buffs.shield=s.tick+750;s.shieldHits=3
   s.weapon={kind:'spread',level:2,until:s.tick+750}
  }
  // Accelerate only the wave objective in the optional shared boss test.
  // Let the real paired simulation create the boss, resolve hits and drop loot.
  if(process.env.QA_BOSS==='1'&&subject==='qa0'&&msg.sequence===20){
   for(const row of cachedPair(v.runId).rows)row.private_state.simulation.teamProgress=v.encounter.quota
  }
  pilot.frames.push({x:v.boss&&v.boss.x+v.boss.width/2,boss:v.boss?.kind,hpBoss:v.boss?.hp,
   kill:v.clear?.impact?.tick,drop:!!v.sheetShard,collected:v.sheetPickup,loot:v.loot,buff:v.wing?.buffs?.shield>0&&v.wing?.weapon?.kind==='spread',at:Date.now(),tick:v.tick,hp:v.player.hp,other:v.wing?.player.hp,stage:v.stage,shots:v.shots,peerShots:v.wing?.bullets.length,status:v.status})
  // Lost reply after a successful commit. Retry must reuse sequence.
  if(msg.sequence===12&&!pilot.retried){pilot.retried=true;return response({},503)}
  if(process.env.QA_DEATH==='1'&&subject===(process.env.QA_WATCH_TOUCH==='1'?'qa1':'qa0')&&v.sequence===63){
   const s=cachedPair(v.runId).rows.find(r=>r.id===v.runId).private_state.simulation
   s.buffs.shield=0;s.shieldHits=0;s.player.hp=1;s.player.hurtUntil=s.invincible=0
   s.enemyBullets.push({...s.player,vx:0,vy:0})
  }
 }else if(msg.action!=='input')pilot.actions.push([msg.action,r.status,r.data.phase])
 return response(r.data,r.status)
}
const identity=abyssIdentity({origin,internal:'http://127.0.0.1',earning:true},async (...args)=>{
 const msg=JSON.parse(args[1].body||'{}')
 // Vary both directions deterministically. Keep the original timing as the default.
 const slow=process.env.QA_LATENCY==='high' && msg.action==='wing'
 const delay=(slow?95:30)+Math.floor((slow?42:7)*Math.sin((msg.sequence||0)*1.3))
 await sleep(delay)
 // PGlite has one connection. Keep separate transactions from interleaving.
 const op=lock.then(()=>serve(...args));lock=op.catch(console.error)
 const result=await op
 await sleep(delay);return result
})
createServer(async(req,res)=>{
 if(req.headers.host!=='127.0.0.1:4187')return res.writeHead(403).end()
 if(/^\/fixture\/[01]$/.test(req.url)){
  const {token}=pilots[+req.url.at(-1)]
  return res.writeHead(303,{Location:process.env.QA_3D==='1'?'/?render=3d':'/?render=2d','Set-Cookie':'__Host-abyss-session='+token+'; Secure; HttpOnly; SameSite=Lax; Path=/'}).end()
 }
 if(req.url==='/report')return res.end(JSON.stringify(pilots.map(({actions,frames,retried})=>({actions,frames,retried}))))
 if(req.url.startsWith('/api/sheet/'))return identity(req,res)
 const proxy=request({hostname:'127.0.0.1',port:4173,path:req.url},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res)})
 proxy.on('error',()=>res.writeHead(502).end());req.pipe(proxy)
}).listen(4187,'127.0.0.1',()=>console.log('ready'))
