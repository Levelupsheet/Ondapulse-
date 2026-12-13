import http from 'node:http'
import pg from 'pg'
import {createHash} from 'node:crypto'
import {attach} from './rooms.mjs'
import {colors} from './src/sim.mjs'
const env=process.env,origin='https://www.sheethole.net',season=env.QUANTUM_SEASON||'S1'
if(!env.QUANTUM_DATABASE_URL||!Number(env.PORT))throw Error('Provide database and verified unused port')
let pool=new pg.Pool({connectionString:env.QUANTUM_DATABASE_URL,max:4,statement_timeout:3000,connectionTimeoutMillis:3000})
pool.on('error',()=>console.error('Quantum DB connection lost'))
const balances=env.QUANTUM_BALANCE_READ_URL?new pg.Pool({connectionString:env.QUANTUM_BALANCE_READ_URL,max:1,statement_timeout:1500,connectionTimeoutMillis:1500}):null
balances?.on('error',()=>console.error('Balance connection lost'))
const disabled=(env.QUANTUM_DISABLED||'').split(',').filter(Boolean).map(Number)
async function identify(req){
 let token=req.headers.cookie?.match(/(?:^|;\s*)__Host-onda-session=([^;]+)/)?.[1]
 if(!token)return
 let {rows:[user]}=await pool.query(`SELECT s.subject AS id,p.display_name AS name,
 NOT EXISTS(SELECT 1 FROM quantum_excluded WHERE subject=s.subject) AS eligible,
 (SELECT coalesce(sum(xp),0)::int FROM quantum_results WHERE valid AND subject=s.subject) AS xp
 FROM account_sessions s JOIN sheet_identity_profiles p USING(subject)
 WHERE s.token_hash=$1 AND s.expires_at>now()`,[createHash('sha256').update(token).digest('base64url')])
 if(!user?.id?.startsWith('google:')||!user.eligible)return
 let {rows}=await pool.query('SELECT ship_number,color FROM sheet_abyss_owned_ships WHERE subject=$1 UNION SELECT ship_number,color FROM sheet_abyss_profiles WHERE subject=$1',[user.id])
 user.ships=rows.filter(r=>[1,2,3].includes(r.ship_number)&&Object.hasOwn(colors,r.color)).map(r=>[r.ship_number,r.color])
 user.name=String(user.name||'Pilot').slice(0,24)
 return user
}
async function settle(a){
 const db=await pool.connect()
 try{
  await db.query('BEGIN')
  await db.query('SELECT pg_advisory_xact_lock(hashtext($1))',[a.subject])
  const {rows:[stats]}=await db.query(`SELECT count(*)::int AS runs,coalesce(sum(points),0)::int AS earned
  FROM quantum_results WHERE subject=$1 AND created>now()-interval '24 hours'`,[a.subject])
  let xp=stats.runs<20?70-a.pos*8:0
  // Points stay reserved until a separate audited ledger operation is available.
  let points=a.opponents&&xp?Math.min(10,Math.max(0,Number(env.QUANTUM_RESERVE_SP||0)),Math.max(0,30-stats.earned)):0
  let {rows:[row]}=await db.query(`INSERT INTO quantum_results(race,subject,ship,track,position,total,best,xp,ship_xp,points,season)
  SELECT $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11 WHERE NOT EXISTS(SELECT 1 FROM quantum_excluded WHERE subject=$2)
  ON CONFLICT DO NOTHING RETURNING xp,ship_xp`,[a.id,a.subject,a.ship.join('-'),a.track,a.pos,a.total,a.best,xp,Math.floor(xp/2),points,season])
  await db.query('COMMIT');return row||{xp:0,ship_xp:0}
 }catch(e){await db.query('ROLLBACK');throw e}finally{db.release()}
}
const server=http.createServer(async(req,res)=>{
 const reply=(code,obj)=>{res.writeHead(code,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true','Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(obj))}
 if(req.url==='/health')return reply(200,{rooms:live.rooms.size,queued:live.queue.size})
 if(req.method!=='GET'||req.headers.origin!==origin)return reply(403,{})
 try{
  let url=new URL(req.url,'http://localhost')
  if(url.pathname==='/quantum-api/me'){
   let u=await identify(req)
   if(!u)return reply(401,{})
   const stats=await pool.query('SELECT ship,sum(ship_xp)::int AS xp,count(*)::int AS races,count(*) FILTER(WHERE position=1)::int AS wins FROM quantum_results WHERE subject=$1 AND valid GROUP BY ship',[u.id])
   let sp=null
   if(balances)try{sp=Number((await balances.query('SELECT universe.abyss_balance($1) AS balance',[u.id.slice(7)])).rows[0].balance)}catch{}
   return reply(200,{ships:u.ships,name:u.name,xp:u.xp,stats:stats.rows,sp})
  }
  if(url.pathname==='/quantum-api/board'){
   let track=Number(url.searchParams.get('track')),page=Number(url.searchParams.get('page')||0)
   if(!Number.isInteger(track)||track< -1||track>7||!Number.isInteger(page)||page<0||page>100)return reply(400,{})
   if(track===-1){
    const result=await pool.query(`SELECT left(p.display_name,24) AS name,count(*) FILTER(WHERE position=1)::int AS wins,sum(xp)::int AS xp
     FROM quantum_results r JOIN sheet_identity_profiles p USING(subject)
     WHERE valid AND season=$1 AND NOT EXISTS(SELECT 1 FROM quantum_excluded e WHERE e.subject=r.subject)
     GROUP BY r.subject,p.display_name ORDER BY wins DESC,xp DESC LIMIT 20 OFFSET $2`,[season,page*20])
    return reply(200,result.rows)
   }
   let {rows}=await pool.query(`SELECT left(p.display_name,24) AS name,min(total) AS total,min(best) AS lap
   FROM quantum_results r JOIN sheet_identity_profiles p USING(subject)
   WHERE r.valid AND r.season=$1 AND r.track=$2 AND NOT EXISTS(SELECT 1 FROM quantum_excluded e WHERE e.subject=r.subject)
   GROUP BY r.subject,p.display_name ORDER BY min(total) LIMIT 20 OFFSET $3`,[season,track,page*20])
   return reply(200,rows)
  }
  reply(404,{})
 }catch{reply(503,{})}
})
const live=attach(server,{identify,settle,origin,allowed:id=>!disabled.includes(id)})
server.listen(Number(env.PORT),'127.0.0.1')
process.on('SIGTERM',()=>{live.close();server.close();pool.end();balances?.end()})
