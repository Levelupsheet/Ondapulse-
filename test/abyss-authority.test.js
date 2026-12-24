import test from 'node:test';
import assert from 'node:assert/strict';
import {createSimulation,stepSimulation,publicState,parseInput,rewardPoints,NEUTRAL_INPUT,TICK_HZ,WIDTH,HEIGHT,STAGES,EXTRACT_TICKS,EXTRACT_UNLOCK} from '../server/abyss-simulation.js';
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
test('extraction keeps loot, death forfeits it, and the server computes hull XP',async()=>{
 const s=createSimulation(8);s.nextSpawn=1e9;s.nextDrop=1e9;s.nextTime=1e9;
 while(s.tick<EXTRACT_UNLOCK)tick(s);s.score=40;s.loot=25;
 tick(s,{dx:0,dy:0,fire:false,extract:true});for(let i=0;i<EXTRACT_TICKS;i++)tick(s);
 assert.equal(s.status,'extracted');assert.equal(rewardPoints(s),65);
 const d=createSimulation(9);d.nextSpawn=1e9;d.score=40;d.loot=25;d.player.hp=1;d.enemyBullets=[{x:d.player.x+5,y:d.player.y+5,width:10,height:18,vx:0,vy:0,id:1}];tick(d);
 assert.equal(d.status,'death');assert.equal(rewardPoints(d),40);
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
 // A late input no longer ends a solo flight that can still be resumed; it is refused until the page resumes.
 assert.deepEqual(advanceAuthority(r,msg(3),4000),{status:409,error:'Flight paused; resume first'});assert.equal(r.simulation.status,'active');assert.equal(r.simulation.tick,12);
 // Past the reconnect window the old rule stands.
 assert.equal(advanceAuthority(r,msg(3),1200+20001).state.status,'abandoned');
 assert.equal(advanceAuthority(r,msg(4),1200+20100).state.status,'abandoned');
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

test('a solo flight can be paused and resumed a bounded number of times, and the time away is never simulated',async()=>{
 const {holdAuthority,resumeAuthority,resumable,holdsLeft,HOLD_LIMIT,HOLD_MS,RECONNECT_MS,MAX_INPUT_GAP_MS}=await import('../server/abyss-authority.js');
 assert.deepEqual([HOLD_LIMIT,HOLD_MS,RECONNECT_MS,MAX_INPUT_GAP_MS],[3,90000,20000,2000]);
 assert.deepEqual(parseAuthorityAction({action:'hold',runId:'00000000-0000-4000-8000-000000000000'}),{action:'hold',runId:'00000000-0000-4000-8000-000000000000'});
 assert.deepEqual(parseAuthorityAction({action:'resume',runId:'00000000-0000-4000-8000-000000000000'}),{action:'resume',runId:'00000000-0000-4000-8000-000000000000'});
 assert.equal(parseAuthorityAction({action:'hold',runId:'00000000-0000-4000-8000-000000000000',ms:999999}),null);
 const r=startAuthority(1000,42),msg=(sequence,input=NEUTRAL_INPUT)=>({action:'input',runId:r.runId,sequence,input});
 let t=1000,seq=0;
 const fly=ms=>{for(const end=t+ms;t<end;){t+=100;assert.equal(advanceAuthority(r,msg(++seq,{dx:1,dy:0,fire:true}),t).status,200);}};
 fly(1000);
 const tick=r.simulation.tick,before=JSON.stringify(r.simulation);
 // The page is hidden: an asked-for pause.
 const held=holdAuthority(r,t+40);
 assert.equal(held.status,200);assert.deepEqual(held.state.hold,{left:2,ms:HOLD_MS});assert.equal(holdsLeft(r),2);
 assert.equal(holdAuthority(r,t+60).state.hold.left,2,'asking twice is one pause');
 assert.equal(resumable(r,t+60000),true);
 // An input that was already on its way when the pause landed is refused once the lease has lapsed, not fatal.
 assert.equal(advanceAuthority(r,msg(seq+1),t+30000).status,409);assert.equal(r.simulation.status,'active');
 // A minute later the pilot is back. Nothing was simulated and the held input is cleared.
 const back=resumeAuthority(r,t+60000);
 assert.equal(back.status,200);assert.equal(back.state.holds,2);assert.equal(back.state.tick,tick);
 assert.equal(JSON.stringify(r.simulation),before);assert.deepEqual(r.input,NEUTRAL_INPUT);assert.equal('hold' in r,false);
 t+=60000;
 const next=advanceAuthority(r,msg(++seq),t+100);t+=100;
 assert.equal(next.status,200);assert.equal(next.state.tick,tick+6,'the clock restarts at the resume, one input step later');
 // The connection stalls for five seconds: coming back spends a pause without one being asked for.
 fly(500);
 const stalledAt=r.simulation.tick;
 assert.equal(advanceAuthority(r,msg(seq+1),t+5000).status,409);
 const again=resumeAuthority(r,t+5000);
 assert.equal(again.state.holds,1);assert.equal(again.state.tick,stalledAt);t+=5000;
 // Resuming a flight that is not paused changes nothing.
 fly(300);assert.equal(resumeAuthority(r,t+50).state.holds,1);assert.equal(holdsLeft(r),1);
 // Third and last pause, then none left: a later stall ends the flight as it always did.
 assert.equal(holdAuthority(r,t+10).state.hold.left,0);assert.equal(resumeAuthority(r,t+1000).state.holds,0);t+=1000;
 fly(300);
 assert.deepEqual(holdAuthority(r,t+10),{status:409,error:'No pauses left'});
 assert.equal(resumable(r,t+3000),false);
 assert.equal(advanceAuthority(r,msg(seq+1),t+3000).state.status,'abandoned');
 // A pause that outlives its 90 seconds is over.
 const late=startAuthority(1000,7);
 holdAuthority(late,1500);
 assert.equal(resumable(late,1500+HOLD_MS+1),false);
 assert.equal(resumeAuthority(late,1500+HOLD_MS+1).state.status,'abandoned');
 // A stall longer than the reconnect window is over even with pauses left.
 const gone=startAuthority(1000,7);
 assert.equal(resumeAuthority(gone,1000+RECONNECT_MS+1).state.status,'abandoned');
 // Co-op flights and landings are never paused this way.
 const wing=startAuthority(1000,7);wing.partner={id:'x'};
 assert.equal(holdAuthority(wing,1100).status,409);assert.equal(resumeAuthority(wing,1100).status,409);assert.equal(resumable(wing,1100),false);
 const landed=startAuthority(1000,7);landed.visit={};
 assert.equal(holdAuthority(landed,1100).status,409);
 // The owner's switch.
 process.env.ABYSS_HOLDS_V1='0';
 try{
  const off=startAuthority(1000,7);
  assert.equal(holdAuthority(off,1100).status,409);assert.equal(resumable(off,4000),false);
  assert.equal(advanceAuthority(off,{action:'input',runId:off.runId,sequence:1,input:NEUTRAL_INPUT},4000).state.status,'abandoned');
 }finally{delete process.env.ABYSS_HOLDS_V1;}
});

test('a guest flight pauses and resumes the same way',async()=>{
 const {guestStep}=await import('../server/abyss-guest.js');
 const g={rolls:1,flights:0,ship:{shipNum:1,color:'red'},key:'1-red',progress:{shards:0,hulls:{}}};
 let now=50000;
 const started=guestStep(g,{action:'start',requestId:'00000000-0000-4000-8000-0000000000aa'},now);
 assert.equal(started.status,200);assert.equal(started.data.holds,3);
 const runId=started.data.runId;
 for(let seq=1;seq<=5;seq++){now+=100;assert.equal(guestStep(g,{action:'input',runId,sequence:seq,input:NEUTRAL_INPUT},now).status,200);}
 const tick=g.run.simulation.tick;
 const held=guestStep(g,{action:'hold',runId},now+30);
 assert.equal(held.status,200);assert.equal(held.data.hold.left,2);assert.deepEqual(held.data.ship,{shipNum:1,color:'red'});
 now+=45000;
 const late=guestStep(g,{action:'input',runId,sequence:6,input:NEUTRAL_INPUT},now);
 assert.equal(late.status,409);assert.match(late.data.error,/resume first/);
 const back=guestStep(g,{action:'resume',runId},now);
 assert.equal(back.status,200);assert.equal(back.data.tick,tick);assert.equal(back.data.holds,2);assert.equal(back.data.status,'active');
 now+=100;assert.equal(guestStep(g,{action:'input',runId,sequence:6,input:NEUTRAL_INPUT},now).data.status,'active');
});

