import assert from 'node:assert/strict';
import {sandboxRepository} from './sandbox-repo.mjs';
import {sandboxPayApi} from '../../server/pay/sandbox-api.js';
if(!process.env.PGLITE_MODULE)throw Error('Specify isolated PGLITE_MODULE');
const {PGlite}=await import(process.env.PGLITE_MODULE);const db=new PGlite();
try{
 const repo=await sandboxRepository(db);
 const now=Date.now(),id='10000000-0000-4000-8000-000000000001',config={mode:'sandbox',isolatedDatabase:true,clientId:'fixture',secret:'fixture',merchantId:'merchant',operatorToken:'x'.repeat(32),webhookId:'webhook'};
 let state='CREATED',captures=0;
 const order=()=>({id:'ORDER1',status:state,purchase_units:[{custom_id:id,payee:{merchant_id:'merchant'},amount:{value:'1.99',currency_code:'USD'},payments:{captures:state==='COMPLETED'?[{id:'CAPTURE1',status:'COMPLETED',amount:{currency_code:'USD',value:'1.99'},create_time:new Date(now).toISOString()}]:[]}}],links:[{rel:'approve',href:'https://www.sandbox.paypal.com/checkoutnow?token=ORDER1'}]});
 const request=async(url,opt)=>({ok:true,json:async()=>{if(url.includes('/oauth2/'))return {access_token:'fixture'};if(url.endsWith('/verify-webhook-signature'))return {verification_status:'SUCCESS'};if(url.endsWith('/capture')){captures++;state='COMPLETED';}return order();}});
 const api=sandboxPayApi({config,repo,request,clock:()=>now});
 const call=(p,b={},method='POST',h={authorization:'Bearer '+config.operatorToken})=>api({path:'/api/payments/paypal/'+p,method,body:b,headers:h});
 assert.equal((await call('create',{requestId:id,points:100})).code,200);state='APPROVED';
 const results=await Promise.all([call('capture',{intentId:id}),call('capture',{intentId:id})]);assert.ok(results.every(r=>r.data.points===100));assert.equal(captures,1);
 const ledger=(await db.query('SELECT bucket,delta FROM universe.points_entries')).rows;assert.deepEqual(ledger,[{bucket:'purchased',delta:100}]);
 const h={'paypal-transmission-id':'fixture','paypal-transmission-time':'fixture','paypal-cert-url':'https://example.invalid','paypal-auth-algo':'SHA256withRSA','paypal-transmission-sig':'fixture'};
 const event={id:'EVENT1',event_type:'PAYMENT.CAPTURE.REFUNDED',resource:{supplementary_data:{related_ids:{order_id:'ORDER1',capture_id:'CAPTURE1'}}}};
 assert.equal((await call('webhook',event,'POST',h)).code,200);assert.equal((await call('webhook',event,'POST',h)).data.duplicate,true);
 assert.equal((await call('capture',{intentId:id})).code,409);assert.equal((await call('history',{},'GET')).data.history[0].review,true);
 assert.equal((await db.query('SELECT count(*)::int AS n FROM universe.pay_receipts')).rows[0].n,1);
 console.log('PASS: isolated PostgreSQL-compatible checkout, concurrent duplicate capture, purchased SP credit, authenticated history and refund review; provider mocked.');
}finally{await db.close();}
