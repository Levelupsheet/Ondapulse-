import test from 'node:test';import assert from 'node:assert/strict';import {rewardRequest,publishedBanks,redeemReward,rewardCatalog} from '../server/portal-rewards.js';
const id='00000000-0000-4000-8000-000000000001',env={ONDAPULSE_PUBLIC_ORIGIN:'https://onda.sheethole.net'};
const request=async url=>{assert.equal(url,'http://127.0.0.1:4322/api/content/pools');return {ok:true,json:async()=>({pools:[{key:'security',label:'Security+',questionCount:40,lane:'CERTIFICATIONS'},{key:'draft',questionCount:0,lane:'CERTIFICATIONS'}]})};};
test('portal redemption refuses client-supplied balance/user and requires ticket rules acceptance',()=>{
 const input={action:'cheat',selection:'security',requestId:id};assert.deepEqual(rewardRequest(input),input);assert.equal(rewardRequest({...input,subject:'victim'}),null);assert.equal(rewardRequest({...input,price:0}),null);
 assert.equal(rewardRequest({action:'ticket',selection:id,requestId:id}),null);assert.ok(rewardRequest({action:'free_ticket',selection:id,requestId:id,acceptedRules:true}));
});
test('only published test banks can be redeemed; other gates fail closed',async()=>{
 let calls=0;const ledger={query:async(sql,args)=>{calls++;if(sql.includes('portal_rewards')){assert.equal(args[0],'pilot');return {rows:[{data:{unlocked:true,enabled:true}}]};}return {rows:[{balance:'890'}]};}};
 const pool={query:async()=>{throw Error('Unexpected query');}};
 assert.equal((await redeemReward(pool,ledger,'google:pilot',env,true,{action:'cheat',selection:'draft',requestId:id},request)).status,404);
 assert.equal((await redeemReward(pool,ledger,'google:pilot',env,true,{action:'ticket',selection:id,requestId:id,acceptedRules:true},request)).status,503);
 assert.equal((await redeemReward(pool,ledger,'google:pilot',env,true,{action:'alpha',selection:'',requestId:id},request)).status,503);assert.equal(calls,0);
 const r=await redeemReward(pool,ledger,'google:pilot',env,true,{action:'cheat',selection:'security',requestId:id},request);assert.equal(r.status,200);assert.equal(r.data.balance,890);
});
test('catalog hides inactive campaign and unavailable research, lists only published banks',async()=>{
 const ledger={query:async()=>({rows:[{data:{balance:910,alphaEnabled:true,campaign:{id}}}]})};
 const pool={query:async()=>({rows:[{ship_number:1,color:'red'}]})};
 const r=await rewardCatalog(pool,ledger,'google:pilot',env,true,request);assert.equal(r.campaign,null);assert.equal(r.alphaEnabled,false);assert.equal(r.respinEnabled,true);assert.equal(r.banks.length,1);
});
