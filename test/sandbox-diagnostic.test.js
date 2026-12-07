import test from 'node:test';import assert from 'node:assert/strict';import {createSandboxOrder} from '../server/pay/paypal-sandbox.js';import {diagnostic} from '../server/pay/sandbox-diagnostic.js';import {sandboxPayApi} from '../server/pay/sandbox-api.js';
const config={mode:'sandbox',isolatedDatabase:true,clientId:'fixture',secret:'fixture-secret',merchantId:'fixture',operatorToken:'x'.repeat(32)};
const id='10000000-0000-4000-8000-000000000001',intent={id,method:'paypal',cents:199};
test('provider error returns only safe stage and code, not raw secrets',async()=>{
 const request=async()=>({ok:false,status:401,json:async()=>({error:'invalid_client',error_description:'fixture-secret'})});
 await assert.rejects(createSandboxOrder(config,intent,request),e=>{assert.deepEqual(diagnostic(e),{stage:'paypal_oauth',http:401,code:'invalid_client',issue:null});return true;});
});
test('sandbox create exposes stage for authorized diagnosis only',async()=>{
 const repo={isolatedFixture:true,create:async()=>({...intent,points:100,expiresAt:Date.now()+10000})};
 const handle=sandboxPayApi({config,repo,request:async()=>({ok:false,status:401,json:async()=>({error:'invalid_client',error_description:'fixture-secret'})})});
 const r=await handle({method:'POST',path:'/api/payments/paypal/create',headers:{authorization:'Bearer '+config.operatorToken},body:{requestId:id,points:100}});
 assert.equal(r.code,503);assert.equal(r.data.diagnostic.code,'invalid_client');assert.ok(!JSON.stringify(r).includes('fixture-secret'));
});
