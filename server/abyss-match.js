import {parseExpedition} from './expedition.js';
import {tourAction} from './wing-tour.js';
import {randomUUID} from 'node:crypto';
import {parseAuthorityAction} from './abyss-authority.js';
import {destination,extractionOpen,RULES_VERSION,SHARD_GATE,EXTRACT_UNLOCK,TERMINAL} from './abyss-simulation.js';
import {storeChrono,launch,saveProgress,settle} from './abyss-progress.js';
import {withLock,cachedPair,pairKey,adopt,drop,idlePairs,livePairs,PERSIST_MS} from './abyss-live.js';
import {reserveStart,trimHistory} from './abyss-lifecycle.js';
import {startWing,advanceWing,wingView} from './abyss-wing.js';
import {factionsEnabled,stowFlight} from './abyss-faction-store.js';

const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x);
const runs='sheet_abyss_authoritative_runs';
const ok=data=>({status:200,data});
const fail=status=>({status,data:{error:'Flight unavailable'}});
const ended=()=>ok({phase:'closed'});
export function matchRequest(raw){
 if(!raw||!uuid(raw.runId))return null;
 const n=Object.keys(raw).length;
 if(raw.action==='sortie')return parseExpedition({...raw,action:'planet'});
 if(raw.action==='wing')return parseAuthorityAction({...raw,action:'input'});
 if(n===2&&['queue','leave','watch'].includes(raw.action))return raw;
 if(n===3&&['accept','ready'].includes(raw.action)&&uuid(raw.ticket))return raw;
 return null;
}
async function setMatch(db,row,m){
 row.private_state.match=m;
 await db.query("UPDATE sheet_abyss_authoritative_runs SET private_state=jsonb_set(private_state,'{match}',$2::jsonb) WHERE id=$1",[row.id,JSON.stringify(m)]);
}
// Reserve pilots while they play. Only offer extraction after BOTH pilots
// independently clear their stage. Legacy flights have no encounter gate.
const FORM_MS=120000,OFFER_MS=30000;
const atGate=row=>{
 const s=row.private_state.simulation;
 return (!s.encounter||s.encounter.phase==='choice')&&extractionOpen(s);
};
function eligible(row){
 const s=row.private_state.simulation;
 return !row.private_state.visit&&row.status==='active'&&s.status==='active'&&s.loot>=SHARD_GATE&&s.tick>=EXTRACT_UNLOCK&&s.extract===null;
}
// A short, public description of the other pilot for the match card.
const levelOf=xp=>1+Math.floor((Math.sqrt(1+8*Math.max(0,xp)/250)-1)/2);
async function peerCard(db,peer){
 const r=(await db.query('SELECT p.display_name,a.progression FROM sheet_identity_profiles p LEFT JOIN sheet_abyss_profiles a ON a.subject=p.subject WHERE p.subject=$1',[peer.subject])).rows[0];
 const xp=Object.values(r?.progression?.hulls||{}).reduce((t,h)=>t+(Number(h?.xp)||0),0);
 const name=typeof r?.display_name==='string'?r.display_name.trim().split(/\s+/)[0].slice(0,20):'';
 const run=peer.private_state;
 return {name:name||'Pilot',level:levelOf(xp),shipLevel:run.simulation.level,ship:run.ship};
}
// Early reservation prevents pilots with staggered boss clears from perpetually
// missing one another. Neither the price nor mutual consent can be bypassed.
function reservable(row){
 const r=row.private_state,s=r.simulation;
 return eligible(row)||!!(s.encounter?.repairable&&!r.visit&&!r.partner&&row.status==='active'&&s.status==='active'&&s.extract===null);
}
async function enqueue(db,row,now){
 const m=row.private_state.match;
 const waiting={seen:now,since:m?.since||now,eligible:reservable(row)};
 if(waiting.eligible){
  const peer=(await db.query(`SELECT * FROM ${runs} WHERE status='active' AND subject<>$1 AND rules_version=$2
   AND private_state->'match'->>'eligible'='true' AND (private_state->'match'->>'seen')::bigint>$3
   AND updated_at>clock_timestamp()-interval '2 seconds'
   ORDER BY (private_state->'match'->>'since')::bigint LIMIT 1 FOR UPDATE SKIP LOCKED`,[row.subject,RULES_VERSION,now-4500])).rows[0];
  if(peer&&reservable(peer)&&!peer.private_state.partner){
   const forming=![row,peer].every(r=>eligible(r)&&atGate(r));
   const offer={ticket:randomUUID(),forming,until:now+(forming?FORM_MS:OFFER_MS),seen:now};
   await setMatch(db,peer,{...offer,other:row.id});
   await setMatch(db,row,{...offer,other:peer.id});
   return ok({phase:forming?'forming':'offer',ticket:offer.ticket,stage:Math.min(destination(row.private_state.simulation),destination(peer.private_state.simulation)),peer:await peerCard(db,peer)});
  }
 }
 await setMatch(db,row,waiting);
 return ok({phase:'search'});
}
// Returns the stored status, or 'abandoned' when the row was closed elsewhere (a new start).
async function saveWing(db,row){
 if(row.status!=='active')return row.status;
 const run=row.private_state,s=run.simulation,terminal=TERMINAL.includes(s.status);
 const status=s.status==='extracted'?'completed':s.status;
 if(!terminal)await storeChrono(db,row.subject,run);
 const written=await db.query(`UPDATE ${runs} SET private_state=$2::jsonb,status=$3,updated_at=clock_timestamp(),
   finished_at=CASE WHEN $3='active' THEN NULL ELSE clock_timestamp() END,server_score=$4,server_stage=$5 WHERE id=$1 AND status='active'`,
   [row.id,JSON.stringify(run),status,terminal?s.score:null,terminal?Math.min(6,s.stage):null]);
 if(written.rowCount===0)return 'abandoned';
 if(terminal){
  const p=(await db.query('SELECT progression FROM sheet_abyss_profiles WHERE subject=$1 FOR UPDATE',[row.subject])).rows[0].progression??{shards:0,hulls:{}};
  settle(p,run);
  if(factionsEnabled())stowFlight(p,run,Date.now());
  await saveProgress(db,row.subject,p);
 }
 return status;
}
async function formWing(db,rows,now){
 const flights=[],carried=[];
 for(const r of rows){
  const old=r.private_state;
  const profile=(await db.query('SELECT ship_number,color,progression FROM sheet_abyss_profiles WHERE subject=$1 FOR UPDATE',[r.subject])).rows[0];
  if(!profile||!(await db.query('SELECT subject FROM sheet_abyss_sessions WHERE token_hash=$1 AND subject=$2 AND expires_at>now()',[r.session_hash,r.subject])).rows.length)return ended();
  const f=launch(profile.progression,{shipNum:profile.ship_number,color:profile.color});
  if(!f||f.ship.shipNum!==old.ship.shipNum||f.ship.color!==old.ship.color||f.loaner!==old.loaner)return ended();
  if((await db.query(`SELECT id FROM ${runs} WHERE subject=$1 ORDER BY started_at DESC LIMIT 1`,[r.subject])).rows[0]?.id!==r.id)return ended();
  flights.push({...f,chrono:old.simulation.chrono||f.chrono,stage:old.simulation.stage});
  if(f.warp||f.chargers)carried.push([r.subject,profile.progression]);
 }
 await db.query('SAVEPOINT wing_limits');
 for(const r of rows)if(!await reserveStart(db,r.subject,'authority')){
  await db.query('ROLLBACK TO SAVEPOINT wing_limits');return ended();
 }
 for(const [subject,progression] of carried)await saveProgress(db,subject,progression);
 const pair=startWing(now,flights);
 for(const [i,r] of rows.entries()){
  const run=pair[i];
  await db.query(`INSERT INTO ${runs}(id,subject,session_hash,rules_version,status,private_state) VALUES($1,$2,$3,$4,'active',$5::jsonb)`,
    [run.runId,r.subject,r.session_hash,RULES_VERSION,JSON.stringify(run)]);
  await setMatch(db,r,{ticket:r.private_state.match.ticket,next:run.runId});
  await trimHistory(db,r.subject);
 }
 return ok({phase:'joined',state:wingView(pair[0],pair[1])});
}
async function operate(db,subject,hash,raw,action){
 // Resolve the partner only from a session-bound server record. Acquire both profile
 // locks in canonical order before locking either run, including simultaneous accepts.
 const hint=(await db.query(`SELECT private_state->>'partner' AS partner,private_state->'match'->>'other' AS other FROM ${runs}
  WHERE id=$1 AND subject=$2 AND session_hash=$3 AND rules_version=$4`,[action.runId,subject,hash,RULES_VERSION])).rows[0];
 if(!hint)return fail(404);
 const ids=[action.runId,hint.partner||hint.other].filter(Boolean);
 await db.query(`SELECT subject FROM sheet_identity_profiles WHERE subject IN (SELECT subject FROM ${runs} WHERE id=ANY($1::uuid[])) ORDER BY subject FOR UPDATE`,[ids]);
 if(!(await db.query('SELECT subject FROM sheet_abyss_sessions WHERE token_hash=$1 AND subject=$2 AND expires_at>now()',[hash,subject])).rows.length)return fail(401);
 const rows=(await db.query(`SELECT * FROM ${runs} WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE`,[ids])).rows;
 const row=rows.find(r=>r.id===action.runId&&r.subject===subject&&r.session_hash===hash);
 if(!row)return fail(404);
 const peer=rows.find(r=>r.subject!==subject);
 const now=Number((await db.query('SELECT floor(extract(epoch from clock_timestamp())*1000)::bigint AS ms')).rows[0].ms);
 const run=row.private_state,m=run.match;
 if(run.visit&&!run.visit.duo)return fail(409);
 if(raw.action==='sortie'){
  if(row.status!=='active'||!peer||peer.private_state.partner!==row.id||peer.id!==run.partner)return fail(409)
  const reply=await tourAction(db,row,peer,action,now,wingView)
  if(reply.status===200){await saveWing(db,row);await saveWing(db,peer)}
  return reply
 }
 if(run.partner){
  const partner=peer?.id===run.partner&&peer.private_state.partner===row.id&&peer.status==='active'?peer.private_state:null;
  if(raw.action==='watch'){
   if(row.status!=='death'||!partner)return ended();
   const state=wingView(partner,null);
   delete state.runId;delete state.sequence;
   return ok({phase:'watch',state});
  }
  if(raw.action!=='wing')return fail(409);
  if(row.status==='abandoned')return fail(409);
  if(row.status==='active'&&action.sequence!==run.sequence){
   const code=advanceWing(run,partner,action,now);
   if(code!==200)return fail(code);
   row.status=await saveWing(db,row);if(partner)peer.status=await saveWing(db,peer);
  }
  return {...ok(wingView(run,partner)),adopt:peer?[row,peer,now]:null};
 }
 if(raw.action==='watch'||raw.action==='wing')return fail(409);
 if(m?.next){
  if(action.action!=='ready'||m.ticket!==action.ticket)return ended();
  const next=(await db.query(`SELECT private_state FROM ${runs} WHERE id=$1 AND subject=$2 AND session_hash=$3 AND status='active'`,[m.next,subject,hash])).rows[0];
  return next?ok({phase:'joined',state:wingView(next.private_state,null)}):ended();
 }
 if(action.action==='leave'){await setMatch(db,row,null);return ended();}
 if(!m?.other)return action.action==='queue'&&row.status==='active'?enqueue(db,row,now):ended();
 if(hint.other!==m.other)return ok({phase:'search'});
 const other=peer?.private_state.match;
 if(!peer||peer.id!==m.other||other?.ticket!==m.ticket||other.other!==row.id||now>m.until||now-other.seen>9000||
  ![row,peer].every(r=>r.status==='active'||r.private_state.simulation.status==='extracted')){
  await setMatch(db,row,null);return ended();
 }
 if(action.ticket&&action.ticket!==m.ticket)return ended();
 if(m.forming){
  if(![row,peer].every(reservable)){await setMatch(db,row,null);return ended();}
  if([row,peer].every(r=>eligible(r)&&atGate(r))){
   // A fresh offer clock starts only now. Never count a premature accept.
   m.forming=other.forming=false;
   m.until=other.until=now+OFFER_MS;
   await setMatch(db,peer,other);
  }
 }else if(action.action==='accept'&&eligible(row)&&atGate(row))m.accepted=true;
 if(action.action==='ready'){
  if(!m.accepted||run.simulation.status!=='extracted'||row.status!=='completed')return ended();
  m.ready=true;
  if(other.ready&&now-other.seen<1800&&peer.status==='completed'&&peer.private_state.simulation.status==='extracted')return formWing(db,[row,peer],now);
 }
 m.seen=now;
 await setMatch(db,row,m);
 return ok({phase:m.forming?'forming':m.ready?'waiting':m.accepted?(other.accepted?'extract':'accepted'):'offer',ticket:m.ticket,
  stage:Math.min(destination(run.simulation),destination(peer.private_state.simulation)),peer:await peerCard(db,peer)});
}
async function transact(pool,subject,hash,raw,action){
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  const result=await operate(db,subject,hash,raw,action);
  await db.query('COMMIT');return result;
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}
// Write a cached pair. Statuses change in memory only after the commit succeeds.
async function persist(pair){
 const db=await pair.pool.connect(),statuses=[];
 try{
  await db.query('BEGIN');
  for(const r of pair.rows)statuses.push(await saveWing(db,r));
  await db.query('COMMIT');
 }catch(e){await db.query('ROLLBACK');drop(pair);throw e;}finally{db.release();}
 pair.rows.forEach((r,i)=>{r.status=statuses[i];});
 pair.savedAt=Date.now();pair.dirty=false;
 if(pair.rows.every(r=>r.status!=='active'))drop(pair);
}
// The cached equivalent of operate()'s partner branch. null sends the request to the database.
async function stepCached(pair,subject,hash,raw,action){
 const row=pair.rows.find(r=>r.id===action.runId),peer=pair.rows.find(r=>r!==row);
 if(!row||row.subject!==subject||row.session_hash!==hash)return null;
 pair.touched=Date.now();
 const now=Date.now()+pair.offset,run=row.private_state;
 const partner=peer.status==='active'?peer.private_state:null;
 if(raw.action==='watch'){
  if(row.status!=='death'||!partner)return ended();
  const state=wingView(partner,null);
  delete state.runId;delete state.sequence;
  return ok({phase:'watch',state});
 }
 if(row.status==='abandoned')return fail(409);
 if(row.status==='active'&&action.sequence!==run.sequence){
  const code=advanceWing(run,partner,action,now);
  if(code!==200)return fail(code);
  pair.dirty=true;
  const ending=pair.rows.some(r=>r.status==='active'&&r.private_state.simulation.status!=='active');
  const victory=pair.rows.some(({private_state:r,status})=>
    status==='active'&&!r.loaner&&r.simulation.chrono&&!r.chronoSaved);
  if(ending||victory||Date.now()-pair.savedAt>=PERSIST_MS)await persist(pair);
 }
 return ok(wingView(run,partner));
}
async function partnerKey(pool,subject,hash,runId){
 const db=await pool.connect();
 try{
  const hint=(await db.query(`SELECT private_state->>'partner' AS partner FROM ${runs} WHERE id=$1 AND subject=$2 AND session_hash=$3`,[runId,subject,hash])).rows[0];
  return hint?.partner?pairKey(runId,hint.partner):null;
 }finally{db.release();}
}
let sweeper=null;
function startSweeper(){
 if(sweeper)return;
 sweeper=setInterval(()=>{for(const p of idlePairs())void withLock(p.key,async()=>{if(p.dirty)await persist(p);drop(p);}).catch(()=>{});},5000);
 sweeper.unref?.();
}
// Write every cached pair, for shutdown.
export async function flushLive(){
 await Promise.all(livePairs().map(p=>withLock(p.key,async()=>{if(p.dirty)await persist(p);drop(p);}).catch(()=>{})));
}
export async function matchOperation(pool,subject,hash,raw){
 const action=matchRequest(raw);if(!action)return fail(400);
 if(raw.action!=='wing'&&raw.action!=='watch'&&raw.action!=='sortie')return transact(pool,subject,hash,raw,action);
 const key=cachedPair(action.runId)?.key||await partnerKey(pool,subject,hash,action.runId);
 if(!key)return transact(pool,subject,hash,raw,action);
 return withLock(key,async()=>{
  const pair=cachedPair(action.runId);
  if(raw.action==='sortie'){
   if(pair){if(pair.dirty)await persist(pair);drop(pair)}
   return transact(pool,subject,hash,raw,action)
  }
  let cached=null;
  if(pair)try{cached=await stepCached(pair,subject,hash,raw,action);}catch(e){drop(pair);throw e;}
  if(cached)return cached;
  const {adopt:rows,...result}=await transact(pool,subject,hash,raw,action);
  if(rows&&!cachedPair(action.runId)){adopt(pool,rows,rows[2]);startSweeper();}
  return result;
 });
}
