import test from 'node:test';import assert from 'node:assert/strict';import {chooseUnowned,respinsEnabled,respinOperation,replaceDestroyed,recoverRespin} from '../server/abyss-respin.js';
test('respin never selects owned ships and stops for complete collections',()=>{
 const all=[];for(let n=1;n<=3;n++)for(const color of ['red','green','blue','orange','purple'])all.push({ship_number:n,color});
 assert.equal(chooseUnowned(all),null);assert.deepEqual(chooseUnowned(all.slice(0,-1),()=>0),{shipNum:3,color:'purple'});
 assert.equal(respinsEnabled({},true),false);assert.equal(respinsEnabled({ABYSS_RESPINS_ENABLED:'1'},true),true);
});
test('durable respin survives a lost ledger acknowledgement and never buys twice',async()=>{
 const orders=[],ships=[{ship_number:1,color:'red'}];let active=ships[0],balance=96,fail=true;const receipts=new Map();
 const db={release(){},async query(sql,a=[]){
  if(['BEGIN','COMMIT','ROLLBACK'].includes(sql))return {rows:[]};
  if(sql.startsWith('SELECT id FROM sheet_abyss_authoritative_runs'))return {rows:[]};
  if(sql.startsWith('SELECT subject'))return {rows:[{subject:a[0]}]};
  if(sql.startsWith('SELECT ship_number'))return {rows:ships};
  if(sql.includes("status='pending'")&&sql.startsWith('SELECT'))return {rows:orders.filter(o=>o.subject===a[0]&&o.status==='pending')};
  if(sql.startsWith('SELECT *'))return {rows:orders.filter(o=>o.subject===a[0]&&o.request_id===a[1])};
  if(sql.startsWith('INSERT INTO sheet_abyss_respin_orders')){const o={request_id:a[0],subject:a[1],ship_number:a[2],color:a[3],remove_ship_number:a[4],remove_color:a[5],status:'pending'};orders.push(o);return {rows:[o]};}
  if(sql.startsWith('DELETE FROM sheet_abyss_owned_ships')){const i=ships.findIndex(s=>s.ship_number===a[1]&&s.color===a[2]);if(i>=0)ships.splice(i,1);return {rows:[]};}
  if(sql.startsWith('INSERT INTO sheet_abyss_owned_ships')){if(!ships.some(s=>s.ship_number===a[1]&&s.color===a[2]))ships.push({ship_number:a[1],color:a[2]});return {rows:[]};}
  if(sql.startsWith('UPDATE sheet_abyss_profiles')){active={ship_number:a[1],color:a[2]};return {rows:[]};}
  if(sql.startsWith('UPDATE sheet_abyss_respin_orders')){orders.find(o=>o.request_id===a[0]).status=sql.includes("'complete'")?'complete':'insufficient';return {rows:[]};}
  throw Error(sql);
 }};
 const pool={connect:async()=>db};
 const ledger={async query(sql,a){assert.match(sql,/abyss_respin_v2/);if(!receipts.has(a[1])){const charged=balance>=50;if(charged)balance-=50;receipts.set(a[1],charged);}if(fail){fail=false;throw Error('lost response');}return {rows:[{data:{charged:receipts.get(a[1]),balance}}]};}};
 assert.equal((await respinOperation(pool,ledger,'google:123','r1')).status,503);
 assert.equal(balance,46);assert.equal(ships.length,1);
 const retry=await respinOperation(pool,ledger,'google:123','r1');
 assert.equal(retry.status,200);assert.equal(retry.data.pointsBalance,46);assert.equal(ships.length,2);assert.notDeepEqual(active,ships[0]);
 assert.equal((await respinOperation(pool,ledger,'google:123','r1')).status,200);assert.equal(balance,46);
 assert.equal((await respinOperation(pool,ledger,'google:123','r2')).status,402);assert.equal(ships.length,2);assert.equal(balance,46);
 balance=150;assert.equal((await respinOperation(pool,ledger,'google:123','r3')).status,200);assert.equal(ships.length,3);const remove={shipNum:ships[0].ship_number,color:ships[0].color};assert.equal((await respinOperation(pool,ledger,'google:123','r4')).status,409);assert.equal(balance,100);assert.equal((await respinOperation(pool,ledger,'google:123','r4',remove)).status,200);assert.equal(ships.length,3);assert.equal(balance,50);assert.ok(!ships.some(s=>s.ship_number===remove.shipNum&&s.color===remove.color));
});

// Owner recording, 23 December 2026: hull destroyed, a paid roll the ledger would not
// settle, and the free replacement answered "Resolve the current flight or roll first".
test('an unsettled paid roll never blocks the free replacement of a wreck',async()=>{
 const subject='google:9';
 const world=()=>{
  const w={orders:[],ships:[{ship_number:1,color:'blue'},{ship_number:2,color:'blue'},{ship_number:3,color:'blue'}],
   profile:{ship_number:2,color:'blue',progression:{shards:5,hulls:{'2-blue':{destroyed:true,stage:6,saved:true,xp:900},'1-blue':{xp:4000,stage:3}}}},flying:false,ledgerUp:false,balance:500};
  const db={release(){},async query(sql,a=[]){
   if(['BEGIN','COMMIT','ROLLBACK'].includes(sql))return {rows:[]};
   if(sql.startsWith('SELECT id FROM sheet_abyss_authoritative_runs'))return {rows:w.flying?[{id:'x'}]:[]};
   if(sql.startsWith('UPDATE sheet_abyss_authoritative_runs')||sql.startsWith('SELECT id,private_state'))return {rows:[],rowCount:0};
   if(sql.startsWith('SELECT subject'))return {rows:[{subject:a[0]}]};
   if(sql.startsWith('SELECT ship_number,color,progression'))return {rows:[structuredClone(w.profile)]};
   if(sql.startsWith('SELECT ship_number'))return {rows:w.ships.map(s=>({...s}))};
   if(sql.includes("status='pending'")&&sql.startsWith('SELECT'))return {rows:w.orders.filter(o=>o.status==='pending')};
   if(sql.startsWith('SELECT *'))return {rows:w.orders.filter(o=>o.request_id===a[1])};
   if(sql.startsWith('DELETE FROM sheet_abyss_owned_ships')){w.ships=w.ships.filter(s=>!(s.ship_number===a[1]&&s.color===a[2]));return {rows:[]};}
   if(sql.startsWith('INSERT INTO sheet_abyss_owned_ships')){if(!w.ships.some(s=>s.ship_number===a[1]&&s.color===a[2]))w.ships.push({ship_number:a[1],color:a[2]});return {rows:[]};}
   if(sql.startsWith('UPDATE sheet_abyss_profiles')){w.profile={ship_number:a[1],color:a[2],progression:JSON.parse(a[3])};return {rows:[]};}
   if(sql.startsWith('UPDATE sheet_abyss_respin_orders SET remove_ship_number')){Object.assign(w.orders.find(o=>o.request_id===a[0]),{remove_ship_number:a[1],remove_color:a[2]});return {rows:[],rowCount:1};}
   if(sql.startsWith('UPDATE sheet_abyss_respin_orders')){w.orders.find(o=>o.request_id===a[0]).status=sql.includes("'complete'")?'complete':'insufficient';return {rows:[]};}
   throw Error(sql);
  }};
  w.pool={connect:async()=>db,query:db.query};
  w.ledger={async query(){if(!w.ledgerUp)throw Error('Conflicting respin');w.balance-=50;return {rows:[{data:{charged:true,balance:w.balance}}]};}};
  return w;
 };
 const quiet=console.error;console.error=()=>{};
 try{
  // The paid roll was going to take the wreck's berth.
  let w=world();
  w.orders.push({request_id:'r1',subject,ship_number:1,color:'purple',remove_ship_number:2,remove_color:'blue',status:'pending'});
  assert.equal((await recoverRespin(w.pool,w.ledger,subject)).status,503,'the ledger still refuses the roll');
  const free=await replaceDestroyed(w.pool,subject,{shipNum:2,color:'blue'});
  assert.equal(free.status,200);assert.equal(free.data.stage,6);assert.equal(free.data.pendingRoll,'replaces');
  assert.notDeepEqual(free.data.ship,{shipNum:1,color:'purple'},'the promised hull is never drawn for free');
  assert.equal(w.ships.length,3);assert.ok(!w.ships.some(s=>s.ship_number===2&&s.color==='blue'));
  assert.deepEqual([w.orders[0].remove_ship_number,w.orders[0].remove_color],[free.data.ship.shipNum,free.data.ship.color]);
  assert.equal(w.orders[0].status,'pending','the paid roll is still owed');
  // When the ledger answers, the paid hull arrives in that berth and the hangar stays at three.
  w.ledgerUp=true;
  const paid=await recoverRespin(w.pool,w.ledger,subject);
  assert.equal(paid.status,200);assert.deepEqual(paid.data.ship,{shipNum:1,color:'purple'});
  assert.equal(w.ships.length,3);assert.ok(w.ships.some(s=>s.ship_number===1&&s.color==='purple'));
  assert.ok(!w.ships.some(s=>s.ship_number===free.data.ship.shipNum&&s.color===free.data.ship.color));
  // The paid roll was going to replace a different ship: nothing about it changes.
  w=world();
  w.orders.push({request_id:'r2',subject,ship_number:1,color:'purple',remove_ship_number:3,remove_color:'blue',status:'pending'});
  const other=await replaceDestroyed(w.pool,subject,{shipNum:2,color:'blue'});
  assert.equal(other.status,200);assert.equal(other.data.pendingRoll,'kept');
  assert.deepEqual([w.orders[0].remove_ship_number,w.orders[0].remove_color],[3,'blue']);
  // No paid roll: the answer is unchanged. In flight: still refused.
  w=world();
  const plain=await replaceDestroyed(w.pool,subject,{shipNum:2,color:'blue'});
  assert.equal(plain.status,200);assert.equal('pendingRoll' in plain.data,false);
  w=world();w.flying=true;
  assert.equal((await replaceDestroyed(w.pool,subject,{shipNum:2,color:'blue'})).status,409);
 }finally{console.error=quiet;}
});

test('a refused ledger call is named for the pilot without leaking the ledger text',async()=>{
 const {ledgerReason}=await import('../server/abyss-respin.js');
 assert.equal(ledgerReason({code:'42883',message:'function universe.abyss_respin_v2(text, uuid, integer, text) does not exist'}),'ledger-function-missing');
 assert.equal(ledgerReason({code:'42501',message:'permission denied for function abyss_respin_v2'}),'ledger-permission-denied');
 assert.equal(ledgerReason({code:'ECONNREFUSED',message:'connect ECONNREFUSED 127.0.0.1:5432'}),'ledger-unreachable');
 assert.equal(ledgerReason({code:'P0001',message:'Conflicting respin'}),'conflicting-order');
 assert.equal(ledgerReason({code:'P0001',message:'Unknown account for someone@example.com'}),'ledger-rejected');
 assert.equal(ledgerReason(Error('Invalid receipt')),'bad-receipt');
 assert.equal(ledgerReason({code:'23514',message:'violates check constraint "points_entries_reason_check"'}),'ledger-error-23514');
 assert.equal(ledgerReason(null),'ledger-error');
});

test('boosted rolls are offered only while the ledger can settle them',async()=>{
 const {respinsReady,waitingRespin}=await import('../server/abyss-respin.js');
 const quiet=console.error;console.error=()=>{};
 try{
  assert.deepEqual(await respinsReady(null),{ready:false,why:'sp-ledger-off'});
  // A ledger activated before migration 012: the function is not there.
  let rows=[],asked=0;
  const old={async query(sql){asked++;assert.match(sql,/pg_proc/);assert.match(sql,/abyss_respin_v2/);return {rows};}};
  assert.equal((await respinsReady(old,1000)).why,'ledger-function-missing');
  // A no is not asked again for a minute, then it is.
  assert.equal((await respinsReady(old,30000)).ready,false);assert.equal(asked,1);
  rows=[{ok:false}];
  assert.equal((await respinsReady(old,62000)).why,'ledger-permission-denied');assert.equal(asked,2);
  rows=[{ok:true}];
  assert.equal((await respinsReady(old,123000)).ready,true);assert.equal(asked,3);
  // A yes is kept.
  rows=[];assert.equal((await respinsReady(old,999000)).ready,true);assert.equal(asked,3);
  const down={async query(){throw Object.assign(Error('connect ECONNREFUSED'),{code:'ECONNREFUSED'});}};
  assert.equal((await respinsReady(down)).why,'ledger-unreachable');
  // A saved order is described without touching the ledger.
  const pool={async query(sql,args){assert.match(sql,/sheet_abyss_respin_orders/);assert.match(sql,/pending/);return {rows:args[0]==='google:1'?[{request_id:'r-1',remove_ship_number:2,remove_color:'blue'}]:[]};}};
  assert.deepEqual(await waitingRespin(pool,'google:1','ledger-function-missing'),{requestId:'r-1',reason:'ledger-function-missing',removeShip:{shipNum:2,color:'blue'}});
  assert.equal(await waitingRespin(pool,'google:2'),null);
 }finally{console.error=quiet;}
});

