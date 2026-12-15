import test from 'node:test';
import assert from 'node:assert/strict';
import {startWing,advanceWing,wingView} from '../server/abyss-wing.js';
import {matchRequest,matchOperation} from '../server/abyss-match.js';
import {NEUTRAL_INPUT,stepWing,stageAt,SHARD_GATE} from '../server/abyss-simulation.js';

const flights=[6,3].map((stage,i)=>({stage,ship:{shipNum:i+1,color:i?'blue':'red'},level:4+i,gear:i,loaner:false}));
const command=(sequence,input=NEUTRAL_INPUT)=>({sequence,input});
test('6 and 3 start at 3 with distinct pilots, one world clock and no client score',()=>{
 const [a,b]=startWing(1000,flights);
 assert.deepEqual([a.simulation.stage,b.simulation.stage],[3,3]);
 assert.notEqual(a.simulation.player.x,b.simulation.player.x);
 assert.equal(a.simulation.gear,0);assert.equal(b.simulation.gear,1);
 assert.equal(matchRequest({action:'wing',runId:a.runId,score:100,...command(1)}),null);
 assert.equal(advanceWing(a,b,command(1),1100),200);
 assert.equal(advanceWing(b,a,command(1),1100),200);
 assert.equal(advanceWing(a,b,command(1),1200),200);
 assert.equal(a.simulation.tick,6);assert.equal(b.simulation.tick,6);
 assert.equal(advanceWing(b,a,command(2),2200),200);
 assert.equal(a.simulation.tick,72);
 assert.deepEqual(a.simulation.enemies,b.simulation.enemies);
 assert.ok(a.simulation.enemies.length);
 assert.ok(!JSON.stringify(wingView(a,b)).includes(b.runId));
 const wing=wingView(a,b).wing;
 assert.deepEqual(Object.keys(wing.buffs).sort(),['magnet','missiles','overdrive','shield']);
 assert.equal(wing.weapon.kind,'blaster');assert.equal(wing.shieldHits,0);assert.equal(typeof wing.immuneSeconds,'number');
});
test('shared quota and boss damage advance both pilots, personal loot stays separate',()=>{
 const [a,b]=startWing(0,flights).map(r=>r.simulation);
 a.teamProgress=b.teamProgress=stageAt(3).quota;
 stepWing(a,b,NEUTRAL_INPUT,NEUTRAL_INPUT);
 assert.equal(a.stage,4);assert.equal(b.stage,4);
 stepWing(a,b,NEUTRAL_INPUT,NEUTRAL_INPUT);
 assert.equal(a.boss.hp,b.boss.hp);
 a.boss.hp=1;a.boss.y=100;a.boss.entered=true;
 b.bullets.push({id:99,x:a.boss.x+20,y:150,width:12,height:12,vx:0,vy:-4,damage:5});
 stepWing(a,b,NEUTRAL_INPUT,NEUTRAL_INPUT);
 assert.deepEqual([a.stage,b.stage,a.bossesDown,b.bossesDown],[5,5,1,1]);
 assert.equal(a.score,0);assert.equal(b.score,1);
 assert.notEqual(a.shards,b.shards);
});
test('surviving wingmate continues after individual extraction or a stale connection',()=>{
 const [a,b]=startWing(1000,flights);
 a.simulation.loot=20;a.simulation.warp=1;
 for(let i=1;i<=6;i++){
  advanceWing(a,b,command(i,{...NEUTRAL_INPUT,use:'warp'}),1000+i*1000);
  advanceWing(b,a,command(i),1000+i*1000);
 }
 assert.equal(a.simulation.status,'extracted');assert.equal(b.simulation.status,'active');
 const [c,d]=startWing(0,flights);
 for(let i=1;i<=3;i++)advanceWing(c,d,command(i),i*800);
 assert.equal(d.simulation.status,'abandoned');assert.equal(c.simulation.status,'active');
 assert.equal(c.simulation.tick,144);
});

// Model the persistence boundary, serializing each result as PostgreSQL JSONB does.
function database(){
 const rows=startWing(0,flights).map((r,i)=>{
  delete r.partner;r.simulation.stage=flights[i].stage;r.simulation.tick=400;r.simulation.loot=SHARD_GATE;
  return {subject:String(i),id:r.runId,session_hash:'s'+i,status:'active',private_state:r};
 });
 const credits=[],profiles=flights.map(f=>({ship_number:f.ship.shipNum,color:f.ship.color,progression:{shards:0,hulls:{}}}));
 let now=10000;
 function query(sql,args=[]){
  const [a,b,c,d,e]=args,r=rows.find(x=>x.id===a);
  if(['BEGIN','COMMIT','ROLLBACK','SAVEPOINT wing_limits'].includes(sql)||sql.startsWith('WITH ranked'))return [];
  if(sql.startsWith('SELECT private_state->'))return r&&r.subject===b&&r.session_hash===c?[{partner:r.private_state.partner,other:r.private_state.match?.other}]:[];
  if(sql.startsWith('SELECT subject FROM sheet_'))return [{subject:b}];
  if(sql.includes('id=ANY'))return rows.filter(x=>a.includes(x.id));
  if(sql.includes('clock_timestamp())*1000'))return [{ms:now}];
  if(sql.includes('SKIP LOCKED'))return rows.filter(x=>x.subject!==a&&x.private_state.match?.eligible);
  if(sql.includes('jsonb_set')){r.private_state.match=JSON.parse(b);return [];}
  if(sql.startsWith('SELECT p.display_name'))return [{display_name:'Nova Pilot'+a,progression:{hulls:{'1-red':{xp:750}}}}];
  if(sql.startsWith('SELECT ship_number')||sql.startsWith('SELECT progression'))return [profiles[a]];
  if(sql.startsWith('SELECT id FROM'))return rows.filter(x=>x.subject===a).reverse();
  if(sql.includes('daily_limits'))return [{starts:2}];
  if(sql.startsWith('INSERT INTO sheet_abyss_authoritative')){
   rows.push({id:a,subject:b,session_hash:c,status:'active',private_state:JSON.parse(e)});return [];
  }
  if(sql.startsWith('SELECT private_state FROM'))return [r];
  if(sql.includes('private_state=$2')){r.private_state=JSON.parse(b);r.status=c;return [];}
  if(sql.startsWith('UPDATE sheet_abyss_profiles')){profiles[a].progression=JSON.parse(b);return [];}
  if(sql.startsWith('INSERT INTO sheet_abyss_reward')){credits.push(a);return [];}
  throw Error(sql);
 }
 const pool={connect:async()=>({query:async(...args)=>({rows:structuredClone(query(...args))}),release(){}})};
 const call=async(i,action,extra={})=>{
  const r=rows[i];return matchOperation(pool,r.subject,r.session_hash,{action,runId:r.id,...extra});
 };
 return {rows,call,pool,credits,tick(){now+=100;}};
}
test('20 shards required, wrong session rejected and declining leaves both flights active',async()=>{
 const {rows,call,pool}=database();
 assert.equal((await matchOperation(pool,'0','s1',{action:'queue',runId:rows[0].id})).status,404);
 rows[0].private_state.simulation.loot=19;
 await call(0,'queue');assert.equal((await call(1,'queue')).data.phase,'search');
 rows[0].private_state.simulation.loot=20;
 const {ticket}= (await call(0,'queue')).data;
 assert.ok(ticket);await call(1,'leave');
 assert.equal((await call(0,'accept',{ticket})).data.phase,'closed');
 assert.ok(rows.every(r=>r.status==='active'));
});
test('dual consent, extraction, idempotent transfer, death settlement and read-only spectating',async()=>{
 const {rows,call,credits,tick}=database();
 await call(0,'queue');
 const {ticket,stage,peer}=(await call(1,'queue')).data;
 assert.equal(stage,3);
 assert.deepEqual(peer,{name:'Nova',level:3,shipLevel:rows[0].private_state.simulation.level,ship:rows[0].private_state.ship});
 assert.equal((await call(0,'accept',{ticket})).data.phase,'accepted');
 assert.equal((await call(1,'accept',{ticket})).data.phase,'extract');
 assert.equal((await call(0,'queue')).data.phase,'extract');
 for(const r of rows){r.status='completed';r.private_state.simulation.status='extracted';}
 assert.equal((await call(0,'ready',{ticket})).data.phase,'waiting');
 const joined=(await call(1,'ready',{ticket})).data;
 assert.equal(joined.state.stage,3);
 assert.equal((await call(0,'ready',{ticket})).data.state.stage,3);
 assert.equal((await call(1,'ready',{ticket})).data.state.runId,joined.state.runId);
 assert.equal(rows.length,4);
 const s=rows[2].private_state.simulation;
 s.player.hp=1;
 const shot={x:s.player.x+15,y:s.player.y+10,width:12,height:12,vx:0,vy:0,id:45};
 for(const r of rows.slice(2))r.private_state.simulation.enemyBullets=[{...shot}];
 tick();await call(3,'wing',command(1));
 assert.equal((await call(2,'wing',command(1))).data.status,'death');
 assert.equal((await call(2,'watch')).data.phase,'watch');
 assert.equal((await call(3,'watch')).data.phase,'closed');
 assert.deepEqual(credits,[],'death grants no SP');
 assert.equal(rows[3].status,'active');
});
test('a joined pair is stepped in memory and written at most once a second',async()=>{
 const {rows,call,tick}=database();
 await call(0,'queue');const {ticket}=(await call(1,'queue')).data;
 await call(0,'accept',{ticket});await call(1,'accept',{ticket});
 for(const r of rows){r.status='completed';r.private_state.simulation.status='extracted';}
 await call(0,'ready',{ticket});await call(1,'ready',{ticket});
 const realNow=Date.now;let clock=realNow();Date.now=()=>clock;
 const wait=ms=>{clock+=ms;};
 try{
 tick();await call(2,'wing',command(1));
 assert.equal(rows[2].private_state.sequence,1);
 for(let i=2;i<=4;i++){wait(60);assert.equal((await call(2,'wing',command(i))).data.sequence,i);}
 assert.equal(rows[2].private_state.sequence,1);
 wait(1000);
 await call(2,'wing',command(5));
 assert.equal(rows[2].private_state.sequence,5);
 assert.equal((await matchOperation(database().pool,'9','s9',{action:'wing',runId:rows[2].id,...command(6)})).status,404);
 }finally{Date.now=realNow;}
});

test('staggered encounter clears hold the first gate, then require fresh consent from both pilots',async()=>{
 const {advanceAuthority}=await import('../server/abyss-authority.js');
 const {enableEncounters}=await import('../server/abyss-simulation.js');
 const {rows,call}=database();
 const [a,b]=rows.map(r=>r.private_state);
 for(const run of [a,b]){
  run.simulation.tick=0;enableEncounters(run.simulation);
  run.startedAt=3000;run.lastAt=9900;
  run.simulation.tick=414;
 }
 Object.assign(a.simulation.encounter,{phase:'choice',cleared:5,until:416});
 await call(0,'queue');
 const {ticket,phase}=(await call(1,'queue')).data;
 assert.equal(phase,'forming');
 assert.equal((await call(0,'accept',{ticket})).data.phase,'forming');
 assert.equal(a.match.accepted,undefined);
 const input={action:'input',runId:a.runId,...command(1)};
 a.input={...NEUTRAL_INPUT,use:'continue'};
 advanceAuthority(a,input,10000);
 assert.equal(a.simulation.tick,420);
 assert.equal(a.simulation.encounter.phase,'choice');
 assert.equal(a.simulation.extract,null);
 assert.equal((await call(0,'queue')).data.phase,'forming');
 Object.assign(b.simulation.encounter,{phase:'choice',cleared:2,until:1000});
 assert.equal((await call(1,'queue')).data.phase,'offer');
 assert.equal(a.match.until,40000);
 assert.equal((await call(1,'accept',{ticket})).data.phase,'accepted');
 assert.equal((await call(0,'accept',{ticket})).data.phase,'extract');
});
test('a stale reservation cannot freeze the next wave or admit a late accept',async()=>{
 const {advanceAuthority}=await import('../server/abyss-authority.js');
 const {enableEncounters}=await import('../server/abyss-simulation.js');
 const {rows,call,tick}=database();
 const a=rows[0].private_state;
 a.simulation.tick=0;enableEncounters(a.simulation);a.simulation.tick=400;
 await call(0,'queue');
 const {ticket}=(await call(1,'queue')).data;
 for(let i=0;i<100;i++)tick();
 Object.assign(a.simulation.encounter,{phase:'choice',cleared:5,until:1198});
 a.lastAt=19900;a.simulation.tick=1194;
 advanceAuthority(a,{action:'input',runId:a.runId,...command(1)},20000);
 assert.equal(a.simulation.encounter.phase,'wave');
 assert.equal((await call(0,'accept',{ticket})).data.phase,'closed');
});

test('V3 packet outage keeps the clock advancing and expires stale controls',()=>{
 const [a,b]=startWing(0,flights.map(f=>({...f,stage:1})))
 for(const run of [a,b])run.simulation.encounter={version:1,repairable:true,phase:'wave',cleared:0,until:0}
 advanceWing(a,b,command(1,{dx:1,dy:0,fire:true}),100)
 for(let i=1;i<=8;i++)advanceWing(b,a,command(i),i*100)
 const shots=a.simulation.shots,x=a.simulation.player.x
 for(let i=9;i<=27;i++)advanceWing(b,a,command(i),i*100)
 assert.equal(a.simulation.shots,shots)
 assert.equal(a.simulation.player.x,x)
 assert.equal(advanceWing(a,b,command(2),2800),200)
 assert.equal(a.simulation.status,'active')
 assert.equal(a.simulation.tick,b.simulation.tick)
 for(let i=28;i<=82;i++)assert.equal(advanceWing(b,a,command(i),i*100),200)
 assert.equal(a.simulation.status,'abandoned')
 assert.equal(b.simulation.status,'active')
})
