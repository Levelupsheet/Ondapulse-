import test from 'node:test';
import assert from 'node:assert/strict';
import {createSimulation,stepSimulation,publicState,parseInput,rewardPoints,NEUTRAL_INPUT,TICK_HZ,WIDTH,HEIGHT,STAGES,EXTRACT_TICKS,EXTRACT_UNLOCK} from '../server/abyss-simulation.js';
import {queueReward} from '../server/abyss-rewards.js';
import {readFile} from 'node:fs/promises';
import {startAuthority,advanceAuthority,parseAuthorityAction,inspectAuthority} from '../server/abyss-authority.js';
const tick=(s,input=NEUTRAL_INPUT)=>stepSimulation(s,input);
test('fixed-step simulation is deterministic under equal seed and inputs',()=>{
 const a=createSimulation(42),b=createSimulation(42);
 for(let i=0;i<4500;i++){const input={dx:i%300<150?1:-1,dy:0,fire:i%10===0};tick(a,input);tick(b,input);}
 assert.deepEqual(a,b);assert.ok(a.tick>0);
 assert.equal('rng' in publicState(a),false);assert.equal('nextSpawn' in publicState(a),false);
 const publicCopy=publicState(a);publicCopy.player.hp=999;assert.notEqual(a.player.hp,999);
});
test('inputs reject fake score, position, time and nonfinite movement',()=>{
 for(const input of [{dx:0,dy:0,fire:true,score:10000},{dx:5,dy:0,fire:true},{dx:0,dy:NaN,fire:false},{dx:0,dy:0,fire:1},{dx:0,dy:0,fire:false,tick:9}])assert.equal(parseInput(input),null);
 for(const input of [{action:'start',score:9000},{action:'finish',score:9000},{action:'input',runId:'not-a-uuid',sequence:1,input:NEUTRAL_INPUT}])assert.equal(parseAuthorityAction(input),null);
});
test('stages, kills and bosses are simulated on the server, never supplied by input',()=>{
 const s=createSimulation(7);s.nextSpawn=1e9;s.nextDrop=1e9;s.nextTime=1e9;s.score=STAGES[1].quota-2;
 s.enemies=[{asset:'meteorBrown_small2.png',baseHp:2,hp:1,role:'rock',x:100,y:100,width:30,height:30,vx:0,vy:0,rogue:false,phase:0,lastShot:0,born:0,id:900}];
 s.bullets=[{x:105,y:115,width:10,height:22,vx:0,vy:0,damage:1,pierce:0,id:901}];tick(s);
 assert.equal(s.score,STAGES[1].quota);assert.equal(s.stage,2);
 for(let stage=2;stage<4;stage++){s.score=s.stageStart+STAGES[stage].quota;tick(s);assert.equal(s.stage,stage+1);}
 tick(s);assert.equal(s.boss.kind,'warden');
 assert.equal(parseInput({dx:0,dy:0,fire:true,stage:10}),null);assert.equal(parseInput({dx:0,dy:0,fire:true,loot:99}),null);
});
test('extraction keeps loot, death forfeits it, and the reward is computed by the server',async()=>{
 const s=createSimulation(8);s.nextSpawn=1e9;s.nextDrop=1e9;s.nextTime=1e9;
 while(s.tick<EXTRACT_UNLOCK)tick(s);s.score=40;s.loot=25;
 tick(s,{dx:0,dy:0,fire:false,extract:true});for(let i=0;i<EXTRACT_TICKS;i++)tick(s);
 assert.equal(s.status,'extracted');assert.equal(rewardPoints(s),65);
 const d=createSimulation(9);d.nextSpawn=1e9;d.score=40;d.loot=25;d.player.hp=1;d.enemyBullets=[{x:d.player.x+5,y:d.player.y+5,width:10,height:18,vx:0,vy:0,id:1}];tick(d);
 assert.equal(d.status,'death');assert.equal(rewardPoints(d),40);
 const writes=[];const db={query:async(sql,args)=>{writes.push(args);return {rows:[]};}};
 await queueReward(db,'google:1',{runId:'r',simulation:s});await queueReward(db,'google:1',{runId:'d',simulation:d});
 assert.deepEqual(writes.map(w=>w[2]),[65,40]);
 await assert.rejects(queueReward(db,'google:1',{runId:'a',simulation:{...s,status:'active'}}));
 const store=await readFile(new URL('../server/abyss-authority-store.js',import.meta.url),'utf8');
 assert.match(store,/status==='extracted'\?'completed':status/);assert.match(store,/Math\.min\(6,run\.simulation\.stage\)/);
});
test('rarity sets armor and ammunition, and the world matches the client',()=>{
 const common=createSimulation(42,'red'),epic=createSimulation(42,'orange');
 assert.deepEqual([common.player.hp,common.ammo],[12,300]);assert.deepEqual([epic.player.hp,epic.ammo],[26,650]);
 assert.throws(()=>createSimulation(42,'invalid'));
 assert.equal(WIDTH,720);assert.equal(HEIGHT,1280);
});
test('server clock and sequence prevent fast-forward, duplicate or retroactive commands',()=>{
 const r=startAuthority(1000,42),msg=(sequence,input=NEUTRAL_INPUT)=>({action:'input',runId:r.runId,sequence,input});
 const fire={dx:1,dy:0,fire:true};const x=r.simulation.player.x;
 assert.equal(advanceAuthority(r,msg(1,fire),1100).state.tick,6);assert.equal(r.simulation.player.x,x);assert.equal(r.simulation.ammo,500);
 assert.equal(advanceAuthority(r,msg(1,NEUTRAL_INPUT),1150).state.tick,6);assert.deepEqual(r.input,fire);
 assert.equal(advanceAuthority(r,msg(3),1190).status,409);
 assert.equal(advanceAuthority(r,msg(2),1200).state.tick,12);assert.ok(r.simulation.player.x>x);assert.equal(r.simulation.ammo,499);
 assert.equal(advanceAuthority(r,msg(3),1199).status,503);
 assert.equal(advanceAuthority(r,msg(3),4000).state.status,'abandoned');
 assert.equal(advanceAuthority(r,msg(4),4100).state.status,'abandoned');
 assert.equal('rng' in inspectAuthority(r),false);
});
import {authorityEnabled,authorityOperation} from '../server/abyss-authority-store.js';
test('authority activation hard rejects production even if environment flag is present',()=>{
 assert.equal(authorityEnabled({ONDAPULSE_PUBLIC_ORIGIN:'https://onda.sheethole.net',ABYSS_AUTHORITATIVE_STAGING:'1'}),false);
 assert.equal(authorityEnabled({ONDAPULSE_PUBLIC_ORIGIN:'https://onda-staging.sheethole.net'}),false);
 assert.equal(authorityEnabled({ONDAPULSE_PUBLIC_ORIGIN:'https://onda-staging.sheethole.net',ABYSS_AUTHORITATIVE_STAGING:'1'}),true);
});
test('database fixture writes only server-derived result, enforces identity and immutable terminal state',async()=>{
 let now=1000,rows=[],writes=0;
 const db={release(){},async query(sql,args=[]){
  if(['BEGIN','COMMIT','ROLLBACK'].includes(sql))return {rows:[]};
  if(sql.startsWith('SELECT subject FROM sheet_abyss_sessions'))return {rows:[{subject:args[1]}]};
  if(sql.startsWith('SELECT subject FROM sheet_identity_profiles'))return {rows:[{subject:args[0]}]};
  if(sql.includes('clock_timestamp())*1000'))return {rows:[{ms:now}]};
  if(sql.startsWith('SELECT ship_number'))return {rows:[{ship_number:1,color:'red',progression:{shards:0,hulls:{}}}]};
  if(sql.includes("private_state->>'requestId'"))return {rows:rows.filter(r=>r.subject===args[0]&&r.private_state.requestId===args[1])};
  if(sql.includes('sheet_abyss_run_daily_limits'))return {rows:[{starts:1}]};
  if(sql.startsWith('WITH ranked')||sql.includes('sheet_abyss_practice_runs')||sql.includes("interval '2 seconds'"))return {rows:[]};
  if(sql.includes('count(*)'))return {rows:[{count:rows.filter(r=>r.subject===args[0]).length}]};
  if(sql.startsWith('UPDATE')&&sql.includes("status='abandoned'")){for(const r of rows.filter(r=>(sql.includes('WHERE id=$1')?r.id===args[0]&&r.subject===args[1]&&r.session_hash===args[2]:r.subject===args[0])&&r.status==='active'))r.status='abandoned';return {rows:[]};}
  if(sql.startsWith('INSERT')){rows.push({id:args[0],subject:args[1],session_hash:args[2],rules_version:args[3],status:'active',private_state:JSON.parse(args[4])});return {rows:[]};}
  if(sql.startsWith('SELECT *')&&sql.includes('session_hash=$3'))return {rows:rows.filter(r=>r.id===args[0]&&r.subject===args[1]&&r.session_hash===args[2])};
  if(sql.startsWith('UPDATE')&&sql.includes('private_state=$4')){const r=rows.find(r=>r.id===args[0]);Object.assign(r,{private_state:JSON.parse(args[3]),status:args[4],server_score:args[5],server_stage:args[6]});writes++;return {rows:[]};}
  throw Error('Unexpected SQL: '+sql);
 }};
 const pool={connect:async()=>db};
 const req={action:'start',requestId:'00000000-0000-4000-8000-000000000001'};
 const start=await authorityOperation(pool,'A','token',req);
 assert.equal(start.status,200);assert.equal('rng' in start.data,false);assert.equal(start.data.ammo,300);assert.equal(start.data.player.maxHP,12);
 const id=start.data.runId;
 assert.equal((await authorityOperation(pool,'A','other',req)).status,409);
 const message={action:'input',runId:id,sequence:1,input:NEUTRAL_INPUT};
 assert.equal((await authorityOperation(pool,'B','token',message)).status,404);
 assert.equal((await authorityOperation(pool,'A','other',message)).status,404);
 assert.equal((await authorityOperation(pool,'A','token',{...message,score:9999})).status,400);
 assert.equal((await authorityOperation(pool,'A','token',message)).status,429);
 rows[0].private_state.simulation.remaining=1;now=1100;
 const finished=await authorityOperation(pool,'A','token',message);
 assert.equal(finished.data.status,'timeout');assert.equal(rows[0].server_score,0);assert.equal(rows[0].server_stage,1);
 now=1200;await authorityOperation(pool,'A','token',message);assert.equal(writes,1);
 const next=await authorityOperation(pool,'A','token',{action:'start',requestId:'00000000-0000-4000-8000-000000000002'});assert.notEqual(next.data.runId,id);
 assert.equal((await authorityOperation(pool,'A','token',{action:'abandon',runId:next.data.runId})).data.status,'abandoned');
 assert.equal(rows[1].status,'abandoned');
});

test('touch steering is speed limited and settles at target without oscillation',()=>{
 const s=createSimulation(21,'green');const input={dx:0,dy:0,fire:false,target:{x:360,y:840}};
 assert.deepEqual(parseInput(input),input);
 for(const target of [{x:-1,y:1},{x:721,y:1},{x:1,y:NaN},{x:1,y:2,z:3}])assert.equal(parseInput({...input,target}),null);
 assert.equal(parseInput({...input,dx:1}),null);
 const start=s.player.y;stepSimulation(s,input);assert.ok(Math.abs(start-s.player.y)<=10);
 for(let i=0;i<30;i++)stepSimulation(s,input);
 assert.equal(s.player.x+s.player.width/2,360);assert.equal(s.player.y+s.player.height/2,840);
 for(let i=0;i<10;i++)stepSimulation(s,input);
 assert.equal(s.player.y+s.player.height/2,840);
});

test('server render IDs and velocity are stable across snapshots and do not expose RNG',()=>{
 const s=createSimulation(31);for(let i=0;i<65;i++)stepSimulation(s,{dx:0,dy:0,fire:true});
 const a=publicState(s),e=a.enemies[0];assert.ok(Number.isSafeInteger(e.id));assert.ok(Number.isFinite(e.vy));
 stepSimulation(s,NEUTRAL_INPUT);const b=publicState(s);assert.equal(b.enemies.find(n=>n.id===e.id).id,e.id);assert.equal('rng' in b,false);
});

test('a pilot can request stage one but cannot set a stage, charge or score',()=>{
 const start={action:'start',requestId:'00000000-0000-4000-8000-000000000011'};
 assert.equal(parseAuthorityAction({...start,fresh:true}).fresh,true);
 for(const extra of [{gear:4},{power:99},{level:20},{stage:300},{fresh:true,stage:4},{immune:3},{bonus:500},{fresh:'true'}]){
  assert.equal(parseAuthorityAction({...start,...extra}),null);
 }
});
