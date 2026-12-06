import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePracticeAction,practiceOperation} from '../server/abyss-practice.js';
const requestId='00000000-0000-4000-8000-000000000001';
const otherRequest='00000000-0000-4000-8000-000000000002';
// Deterministic database contract fixture, not a live PostgreSQL integration.
function fixture(){
 const runs=[];let commits=0;const starts=new Map(),bests=new Map();const db={release(){},async query(sql,args=[]){
  if(sql==='BEGIN'||sql==='ROLLBACK')return {rows:[]};
  if(sql==='COMMIT'){commits++;return {rows:[]};}
  if(sql.startsWith('SELECT subject FROM sheet_abyss_sessions'))return {rows:[{subject:args[1]}]};
  if(sql.startsWith('SELECT subject FROM sheet_identity_profiles')||sql.startsWith('SELECT subject FROM sheet_abyss_profiles'))return {rows:[{subject:args[0]}]};
  if(sql.includes('sheet_abyss_run_daily_limits')){const n=(starts.get(args[0])||0)+1;if(n>args[2])return {rows:[]};starts.set(args[0],n);return {rows:[{starts:n}]};}
  if(sql.startsWith('WITH ranked')){const retained=runs.filter(r=>r.subject===args[0]).slice(-args[1]);for(let i=runs.length-1;i>=0;i--)if(runs[i].subject===args[0]&&!retained.includes(runs[i]))runs.splice(i,1);return {rows:[]};}
  if(sql.includes("interval '30 seconds'")||sql.includes("interval '2 seconds'"))return {rows:[]};
  if(sql.includes('sheet_abyss_authoritative_runs'))return {rows:[]};
  if(sql.includes('last_seen_at=clock_timestamp()'))return {rows:[]};
  if(sql.includes('request_id=$2'))return {rows:runs.filter(r=>r.subject===args[0]&&r.request_id===args[1])};
  if(sql.includes('count(*)'))return {rows:[{count:runs.filter(r=>r.subject===args[0]).length}]};
  if(sql.startsWith('INSERT INTO sheet_abyss_practice_bests')){bests.set(args[0],Math.max(bests.get(args[0])||0,args[1]));return {rows:[]};}
  if(sql.includes('MAX(reported_score)'))return {rows:[{best:Math.max(bests.get(args[0])||0,...runs.filter(r=>r.subject===args[0]&&r.status==='finished').map(r=>r.reported_score))}]};
  if(sql.startsWith("UPDATE")&&sql.includes("status='abandoned'")){for(const r of runs.filter(r=>(sql.includes('WHERE id=$1')?r.id===args[0]&&r.subject===args[1]&&r.session_hash===args[2]:r.subject===args[0])&&r.status==='active'))r.status='abandoned';return {rows:[]};}
  if(sql.startsWith('INSERT')){runs.push({id:args[0],subject:args[1],request_id:args[2],session_hash:args[3],status:'active'});return {rows:[]};}
  if(sql.startsWith('SELECT *')&&sql.includes('session_hash=$3'))return {rows:runs.filter(r=>r.id===args[0]&&r.subject===args[1]&&r.session_hash===args[2])};
  if(sql.startsWith('UPDATE')&&sql.includes("status='finished'")){const r=runs.find(r=>r.id===args[0]&&r.subject===args[1]&&r.session_hash===args[2]&&r.status==='active');if(!r)return {rows:[]};Object.assign(r,{status:'finished',reported_score:args[3],reported_level:args[4],reported_outcome:args[5]});return {rows:[r]};}
  throw Error('Unexpected SQL '+sql);
 }};
 return {pool:{connect:async()=>db},runs,get commits(){return commits;}};
}
test('practice actions reject arbitrary fields, invalid numbers, verification or points claims',()=>{
 assert.equal(parsePracticeAction({action:'start',requestId,score:500}),null);
 const base={action:'finish',runId:requestId,score:20,level:1,outcome:'death'};
 for(const update of [{score:-1},{score:1.5},{score:20001},{level:7},{verified:true},{rewardPoints:500},{outcome:'hack'}])assert.equal(parsePracticeAction({...base,...update}),null);
 assert.deepEqual(parsePracticeAction(base),base);
});
test('practice result is account and session bound, idempotent and never verified or rewarded',async()=>{
 const f=fixture(),start=await practiceOperation(f.pool,'A','tokenA',{action:'start',requestId});
 assert.equal(start.status,200);const id=start.data.runId;
 assert.equal((await practiceOperation(f.pool,'A','tokenA',{action:'start',requestId})).data.runId,id);
 const finish={action:'finish',runId:id,score:100,level:2,outcome:'death'};
 assert.equal((await practiceOperation(f.pool,'B','tokenB',finish)).status,404);
 assert.equal((await practiceOperation(f.pool,'A','tokenB',finish)).status,404);
 const saved=await practiceOperation(f.pool,'A','tokenA',finish);
 assert.equal(saved.data.reportedScore,100);assert.equal(saved.data.verified,false);assert.equal(saved.data.rewardPoints,0);
 const replay=await practiceOperation(f.pool,'A','tokenA',{...finish,score:9999});
 assert.equal(replay.data.reportedScore,100);assert.equal(replay.data.practiceBest,100);
 const next=await practiceOperation(f.pool,'A','tokenA',{action:'start',requestId:otherRequest});
 assert.equal(next.data.practiceBest,100);assert.equal(f.runs.length,2);
});
test('new start abandons the prior active run, preventing concurrent finish',async()=>{
 const f=fixture(),first=await practiceOperation(f.pool,'A','token',{action:'start',requestId});
 await practiceOperation(f.pool,'A','token',{action:'start',requestId:otherRequest});
 assert.equal((await practiceOperation(f.pool,'A','token',{action:'finish',runId:first.data.runId,score:1,level:1,outcome:'death'})).status,409);
});

test('heartbeat, explicit exit, new IDs and last ten history with separate daily cap',async()=>{
 const f=fixture();let first,previous;
 for(let i=0;i<12;i++){
  const requestId='00000000-0000-4000-8000-'+String(i+10).padStart(12,'0');
  const run=await practiceOperation(f.pool,'A','token',{action:'start',requestId});assert.equal(run.status,200);
  const id=run.data.runId;assert.notEqual(id,previous);previous=id;first??=id;
  assert.equal((await practiceOperation(f.pool,'A','token',{action:'heartbeat',runId:id})).status,200);
  assert.equal((await practiceOperation(f.pool,'A','token',{action:'abandon',runId:id})).data.status,'abandoned');
  assert.equal((await practiceOperation(f.pool,'A','token',{action:'finish',runId:id,score:5,level:1,outcome:'death'})).status,409);
 }
 assert.equal(f.runs.length,10);assert.ok(!f.runs.some(r=>r.id===first));
 for(let i=12;i<60;i++){const requestId='00000000-0000-4000-8000-'+String(i+10).padStart(12,'0');assert.equal((await practiceOperation(f.pool,'A','token',{action:'start',requestId})).status,200);}
 assert.equal((await practiceOperation(f.pool,'A','token',{action:'start',requestId:'00000000-0000-4000-8000-000000000999'})).status,429);
 assert.equal(f.runs.length,10);
});
test('retention SQL uses both modes, protects active rows and server lease cleanup',async()=>{
 const {trimHistory,expireRuns,HISTORY_LIMIT}=await import('../server/abyss-lifecycle.js');
 const calls=[],db={query:async(sql,args)=>{calls.push({sql,args});return {rows:[]};}};
 await trimHistory(db,'account');assert.equal(HISTORY_LIMIT,10);
 assert.match(calls[0].sql,/UNION ALL SELECT id,'authority'/);
 assert.match(calls[0].sql,/row_number\(\) OVER/);
 assert.match(calls[0].sql,/p.status<>'active'/);assert.match(calls[0].sql,/a.status<>'active'/);
 assert.deepEqual(calls[0].args,['account',10]);
 await expireRuns(db,'account');
 assert.match(calls[1].sql,/last_seen_at,started_at/);assert.match(calls[1].sql,/30 seconds/);
 assert.match(calls[2].sql,/updated_at.*2 seconds/);
 assert.deepEqual(calls[1].args,['account']);assert.deepEqual(calls[2].args,['account']);
});

test('lifetime best survives last ten session pruning',async()=>{const f=fixture();const first=await practiceOperation(f.pool,'A','token',{action:'start',requestId});await practiceOperation(f.pool,'A','token',{action:'finish',runId:first.data.runId,score:214,level:3,outcome:'death'});for(let i=10;i<22;i++){const r=await practiceOperation(f.pool,'A','token',{action:'start',requestId:'00000000-0000-4000-8000-'+String(i).padStart(12,'0')});assert.equal(r.data.practiceBest,214);}assert.equal(f.runs.length,10);});
