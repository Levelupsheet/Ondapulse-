// Local integration test for the deployed cookie, owned ships and private room transport.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {randomBytes,createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {once} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
import {WebSocket} from 'ws'
import pg from 'pg'
const connectionString=process.env.ABYSS_TEST_DATABASE
assert.equal(new URL(connectionString).hostname,'127.0.0.1')
const db=new pg.Client({connectionString})
await db.connect()
const origin='https://www.sheethole.net',sockets=[]
let proc
try{
 await db.query(`CREATE TABLE account_sessions(subject text,token_hash text,expires_at timestamptz,verified_admin_email text);
 CREATE TABLE sheet_identity_profiles(subject text PRIMARY KEY,display_name text);
 CREATE TABLE sheet_abyss_owned_ships(subject text,ship_number int,color text);`)
 await db.query(readFileSync(new URL('schema.sql',import.meta.url),'utf8'))
 const tokens=[]
 for(let i=0;i<6;i++){
  const token=randomBytes(32).toString('base64url'),id='google:qa'+i
  tokens.push(token)
  await db.query("INSERT INTO account_sessions VALUES ($1,$2,now()+interval '1 hour',null)",[id,createHash('sha256').update(token).digest('base64url')])
  await db.query("INSERT INTO sheet_identity_profiles VALUES ($1,$2)",[id,'Pilot '+i])
  await db.query("INSERT INTO sheet_abyss_owned_ships VALUES ($1,2,'blue')",[id])
 }
 const port=45419,base='http://127.0.0.1:'+port
 proc=spawn(process.execPath,['service.mjs'],{cwd:new URL('.',import.meta.url),env:{PORT:port,QUANTUM_DATABASE_URL:connectionString},stdio:'inherit'})
 for(let i=0;i<100;i++){try{if((await fetch(base+'/health')).ok)break}catch{}await wait(50)}
 const url=base+'/quantum-api/me'
 assert.equal((await fetch(url,{headers:{origin}})).status,401)
 const ids=await Promise.all(tokens.map(async(token,i)=>{
  const headers={origin,cookie:'__Host-onda-session='+token}
  const r=await fetch(url,{headers});assert.equal(r.status,200)
  assert.equal(r.headers.get('Access-Control-Allow-Credentials'),'true')
  const profile=await r.json();assert.equal(profile.name,'Pilot '+i);assert.deepEqual(profile.ships,[[2,'blue']])
  const socket=new WebSocket(base.replace('http:','ws:')+'/quantum-api/live',{headers})
  sockets.push(socket)
  socket.on('open',()=>socket.send(JSON.stringify({join:0,ship:profile.ships[0]})))
  for(;;){
   const [message]=await once(socket,'message',{signal:AbortSignal.timeout(5000)})
   const data=JSON.parse(message)
   if(data.start){assert.equal(data.names.length,6);return data.id}
  }
 }))
 assert.equal(new Set(ids).size,1)
 console.log('Six authenticated Quantum sessions, owned ships and shared WebSocket race passed.')
}finally{for(const ws of sockets)ws.terminate();proc?.kill();await db.end()}
