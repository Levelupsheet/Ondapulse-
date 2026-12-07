import test from 'node:test';
import assert from 'node:assert/strict';
import {allocation,bundle,safeSettlement,TOKEN,USDC,CHAIN,POOL,FOUNDER,paymentAvailability} from '../server/pay/policy.js';
import {verifySheetReceipt,verifyPayPalCapture} from '../server/pay/verify.js';
import {rpcClient} from '../server/pay/providers.js';
import {reconcilePayment,verifyFromProvider} from '../server/pay/service.js';
import {createSandboxOrder,captureSandboxOrder} from '../server/pay/paypal-sandbox.js';
const deposit='0x'+'a'.repeat(40),hash='0x'+'1'.repeat(64),blockHash='0x'+'2'.repeat(64),now=1700000000000;
const intent={id:'a0000000-0000-4000-8000-000000000001',method:'sheet',chainId:CHAIN,deposit,amount:'1000000',points:100,cents:199,createdAt:now-1000,expiresAt:now+10000};
const proof={chainId:CHAIN,hash,receipt:{status:'0x1',transactionHash:hash,blockHash,blockNumber:'0x20',logs:[{address:TOKEN,topics:['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef','0x'+'a'.repeat(64),'0x'+'0'.repeat(24)+deposit.slice(2)],data:'0x'+BigInt(intent.amount).toString(16).padStart(64,'0'),logIndex:'0x1',removed:false}]},transaction:{hash,blockHash},block:{hash:blockHash,number:'0x20',timestamp:'0x'+(BigInt(now)/1000n).toString(16)},finalized:{number:'0x22'}};
const paypalIntent={...intent,method:'paypal',providerOrder:'ORDER123'};
const order={id:'ORDER123',status:'COMPLETED',purchase_units:[{custom_id:intent.id,payee:{merchant_id:'MERCHANT'},payments:{captures:[{id:'CAPTURE1',status:'COMPLETED',amount:{currency_code:'USD',value:'1.99'},create_time:new Date(now).toISOString()}]}}]};
test('SHEET split exact, floor reserved amount, 20% purchased SP bonus',()=>{assert.deepEqual(allocation('1000000'),{burn:'200000',treasury:'800000'});assert.deepEqual(allocation('11'),{burn:'2',treasury:'9'});assert.equal(bundle(4000,'sheet').credit,4800);assert.equal(bundle(100,'paypal').credit,100);assert.throws(()=>allocation('-1'));});
test('canonical finalized transfer of exact deployed token, no mint or incorrect recipient',()=>{
 assert.equal(verifySheetReceipt(intent,proof).externalId,CHAIN+':'+hash+':1');
 for(const mutate of [p=>p.chainId=84532,p=>p.receipt.status='0x0',p=>p.finalized.number='0x1',p=>p.block.hash=hash,p=>p.receipt.logs[0].address=USDC,p=>p.receipt.logs[0].data='0x'+'0'.repeat(64),p=>p.receipt.logs.push(p.receipt.logs[0]),p=>p.receipt.logs[0].topics[2]='0x'+'0'.repeat(64),p=>p.receipt.logs[0].topics[1]='0x'+'0'.repeat(64),p=>p.receipt.logs[0].removed=true]){const p=structuredClone(proof);mutate(p);assert.throws(()=>verifySheetReceipt(intent,p));}
 assert.throws(()=>verifySheetReceipt({...intent,expiresAt:now-1},proof));
});
test('PayPal rejects wrong merchant, amount, currency, pending or refund',()=>{
 assert.equal(verifyPayPalCapture(paypalIntent,order,'MERCHANT').externalId,'CAPTURE1');
 for(const mutate of [o=>o.status='APPROVED',o=>o.purchase_units[0].custom_id='other',o=>o.purchase_units[0].payee.merchant_id='attacker',o=>o.purchase_units[0].payments.captures[0].amount.value='0.01',o=>o.purchase_units[0].payments.captures[0].amount.currency_code='EUR',o=>o.purchase_units[0].payments.captures[0].status='REFUNDED']){const o=structuredClone(order);mutate(o);assert.throws(()=>verifyPayPalCapture(paypalIntent,o,'MERCHANT'));}
});
test('reconciliation uses durable quote and idempotent receipt key, not client points',async()=>{
 let queries=0;const db={query:async(sql,args)=>{queries++;assert.match(sql,/universe.pay_credit/);assert.deepEqual(args,[intent.id,'sheet',CHAIN+':'+hash+':1','1000000']);return {rows:[{points:120}]};}};
 await Promise.all([reconcilePayment({intent,proof,db}),reconcilePayment({intent,proof,db})]);assert.equal(queries,2);
 await assert.rejects(reconcilePayment({intent:{...intent,cents:1},proof,db}));assert.equal(queries,2);
});
test('settlement rejects founder funds, suspicious quotes, insufficient net and daily limit',()=>{
 const i={chainId:CHAIN,poolId:POOL,token:TOKEN,outputToken:USDC,routeVerified:true,simulated:true,emergencyStop:false,wallet:deposit,quotedAt:now-100,expiresAt:now+1000,impactBps:50,slippageBps:50,referenceDeviationBps:30,referenceSamples:3,buyTaxBps:100,sellTaxBps:100,dexFeeBps:0,amount:'1000',minimumOut:'5000000',gasUsdMicros:'500000',available:'10000',spentToday:'1000'};
 const l={treasuryWallet:deposit,maxImpactBps:100,maxSlippageBps:100,maxDeviationBps:100,maxSellTaxBps:100,maxDexFeeBps:30,maxTrade:'2000',maxDaily:'3000',minNetUsdMicros:'1000000'};
 assert.deepEqual(safeSettlement(i,l,now),{ok:true,netUsdMicros:'4500000'});
 for(const patch of [{wallet:FOUNDER},{routeVerified:false},{emergencyStop:true},{expiresAt:now},{referenceDeviationBps:200},{referenceSamples:1},{impactBps:200},{sellTaxBps:110},{minimumOut:'300000'},{spentToday:'2500'},{available:'20'},{poolId:'other'}])assert.equal(safeSettlement({...i,...patch},l,now).ok,false);
});
test('all production methods and arbitrary write RPCs fail closed',async()=>{
 assert.equal(paymentAvailability().sheet,false);assert.equal(paymentAvailability().paypal,false);
 await assert.rejects(rpcClient('https://example.invalid',()=>{throw Error('should not request');})('eth_sendRawTransaction'),/Write RPC disabled/);
 await assert.rejects(verifyFromProvider(intent,{mode:'production'},{}),/disabled/);
 await assert.rejects(createSandboxOrder({mode:'live'},paypalIntent),/disabled/);
 await assert.rejects(captureSandboxOrder({mode:'live'},paypalIntent),/disabled/);
});
test('sandbox order create and capture use sandbox host and stable request IDs',async()=>{
 const calls=[];const req=async(url,opts)=>{calls.push([url,opts]);return {ok:true,json:async()=>url.includes('oauth2')?{access_token:'fixture'}:{id:'ORDER123'}};};
 const config={mode:'sandbox',isolatedDatabase:true,clientId:'fixture',secret:'fixture'};
 await createSandboxOrder(config,paypalIntent,req);await captureSandboxOrder(config,paypalIntent,req);
 assert.ok(calls.every(([u])=>u.startsWith('https://api-m.sandbox.paypal.com/')));assert.equal(calls[1][1].headers['PayPal-Request-Id'],intent.id);assert.equal(JSON.parse(calls[1][1].body).purchase_units[0].amount.value,'1.99');
});
