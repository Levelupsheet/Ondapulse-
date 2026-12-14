import test from 'node:test';import assert from 'node:assert/strict';import {chooseUnowned,respinsEnabled,respinOperation} from '../server/abyss-respin.js';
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
