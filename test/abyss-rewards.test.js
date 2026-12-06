import test from 'node:test';import assert from 'node:assert/strict';
import {queueReward,rewardReceipt,rewardsEnabled} from '../server/abyss-rewards.js';
test('only terminal server scores enter outbox; retry same event after lost acknowledgement',async()=>{
 let row, credits=0,fail=true;const events=new Map();
 const pool={async query(sql,args){if(sql.startsWith('INSERT')){row??={points:args[2],subject:args[1],id:args[0]};return {rows:[]};}
 if(sql.startsWith('SELECT'))return {rows:row?.subject===args[1]&&row?.id===args[0]?[row]:[]};
 if(fail){fail=false;throw Error('interrupted');}return {rows:[]};}};
 const ledger={async query(sql,args){assert.equal(args[0],'123');if(!events.has(args[1])){events.set(args[1],args[2]);credits+=args[2];}return {rows:[{balance:String(credits)}]};}};
 const run={runId:'session',simulation:{status:'active',score:42}};
 await assert.rejects(queueReward(pool,'google:123',run));
 run.simulation.status='death';await queueReward(pool,'google:123',run);
 assert.equal(await rewardReceipt(pool,ledger,'google:456','session'),null);
 assert.deepEqual(await rewardReceipt(pool,ledger,'google:123','session'),{status:'pending'});
 assert.deepEqual(await rewardReceipt(pool,ledger,'google:123','session'),{status:'saved',points:42,balance:42});
 assert.deepEqual(await rewardReceipt(pool,ledger,'google:123','session'),{status:'saved',points:42,balance:42});
 assert.equal(credits,42);
});
test('earning is explicit and requires ledger',()=>{const env={ONDAPULSE_PUBLIC_ORIGIN:'https://onda.sheethole.net',ABYSS_SP_EARNING:'1'};assert.equal(rewardsEnabled(env,null),false);assert.equal(rewardsEnabled(env,{}),true);});
