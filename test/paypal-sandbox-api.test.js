import test from 'node:test';
import assert from 'node:assert/strict';
import {sandboxPayApi} from '../server/pay/sandbox-api.js';
const id='10000000-0000-4000-8000-000000000001',token='x'.repeat(32),now=Date.parse('2026-12-06T18:00:00Z');
const config={mode:'sandbox',isolatedDatabase:true,clientId:'dummy',secret:'dummy',merchantId:'merchant',webhookId:'webhook',operatorToken:token};
const operator={authorization:'Bearer '+token};
const wh={'paypal-transmission-id':'t','paypal-transmission-time':'time','paypal-cert-url':'https://example.invalid','paypal-auth-algo':'SHA256withRSA','paypal-transmission-sig':'sig'};
function fixture(){
 let intent,receipt,order;const events=new Set(),reviews=[];let signed=true,merchant='merchant',captureCalls=0,createCalls=0,creditCalls=0;
 const repo={isolatedFixture:true,db:{async query(sql,args){assert.match(sql,/pay_credit/);assert.equal(args[0],id);creditCalls++;if(!receipt)receipt={points:100,ref:args[2]};return {rows:[{points:receipt.points}]};}},
 async create(i,price,t){return intent??={id:i,method:'paypal',points:price.points,cents:price.cents,createdAt:t,expiresAt:t+1800000};},
 async bind(i,p){if(intent.id!==i||intent.providerOrder&&intent.providerOrder!==p)throw Error();intent.providerOrder=p;},async find(i){return intent?.id===i?intent:null;},
 async findProvider(o,c){return o===intent?.providerOrder||c===receipt?.ref?intent:null;},
 async eventExists(i){return events.has(i);},async recordEvent(i){events.add(i);},async review(...a){reviews.push(a);},async hasReview(){return reviews.length>0;},async history(){return receipt?[receipt]:[];}};
 const orderData=()=>({id:'ORDER1',status:order,purchase_units:[{custom_id:id,payee:{merchant_id:merchant},amount:{currency_code:'USD',value:'1.99'},payments:{captures:order==='COMPLETED'?[{id:'CAPTURE1',status:'COMPLETED',amount:{currency_code:'USD',value:'1.99'},create_time:new Date(now).toISOString()}]:[]}}],links:[{rel:'approve',href:'https://www.sandbox.paypal.com/checkoutnow?token=ORDER1'}]});
 const request=async(url,opts)=>{assert.match(url,/^https:\/\/api-m.sandbox.paypal.com\//);
  let data;if(url.includes('/oauth2/'))data={access_token:'fixture'};else if(url.endsWith('/verify-webhook-signature')){const b=JSON.parse(opts.body);assert.equal(b.webhook_id,'webhook');data={verification_status:signed?'SUCCESS':'FAILURE'};}
  else if(url.endsWith('/orders')&&opts.method==='POST'){createCalls++;order='CREATED';data=orderData();}
  else if(url.endsWith('/capture')){captureCalls++;assert.equal(opts.headers['PayPal-Request-Id'].length,38);order='COMPLETED';data=orderData();}
  else data=orderData();return {ok:true,json:async()=>data};};
 const handle=sandboxPayApi({config,repo,request,clock:()=>now});const call=(path,body={},headers=operator,method='POST')=>handle({method,path:'/api/payments/paypal/'+path,headers,body});
 return {call,approve(){order='APPROVED';},complete(){order='COMPLETED';},rejectSignature(){signed=false;},wrongMerchant(){merchant='other';},stats:()=>({captureCalls,createCalls,creditCalls,receipt,events:events.size,reviews:reviews.length})};
}
const event=(kind,id='EVENT1')=>({id,event_type:kind,resource:{id:'CAPTURE1',supplementary_data:{related_ids:{order_id:'ORDER1',capture_id:'CAPTURE1'}}}});
test('sandbox checkout authenticates, binds price, validates merchant, captures once and reads history',async()=>{
 const f=fixture();assert.equal((await f.call('create',{requestId:id,points:100},{})).code,401);
 assert.equal((await f.call('create',{requestId:id,points:100})).code,200);assert.equal((await f.call('create',{requestId:id,points:100})).code,200);
 assert.equal((await f.call('create',{requestId:id,points:300})).code,409);
 assert.equal((await f.call('capture',{intentId:id})).code,409);f.approve();
 const [a,b]=await Promise.all([f.call('capture',{intentId:id}),f.call('capture',{intentId:id})]);assert.equal(a.data.points,100);assert.equal(b.data.points,100);
 assert.equal(f.stats().captureCalls,1);assert.equal(f.stats().createCalls,1);assert.equal((await f.call('history',{},operator,'GET')).data.history.length,1);
});
test('webhook verification, duplicate and refund review block follow-up credit',async()=>{
 const f=fixture();await f.call('create',{requestId:id,points:100});f.complete();f.rejectSignature();
 assert.equal((await f.call('webhook',event('PAYMENT.CAPTURE.COMPLETED'),wh)).code,401);assert.equal(f.stats().creditCalls,0);
 const g=fixture();await g.call('create',{requestId:id,points:100});g.complete();
 assert.equal((await g.call('webhook',event('PAYMENT.CAPTURE.COMPLETED'),wh)).code,200);
 assert.equal((await g.call('webhook',event('PAYMENT.CAPTURE.COMPLETED'),wh)).data.duplicate,true);
 assert.equal(g.stats().creditCalls,1);
 assert.equal((await g.call('webhook',event('PAYMENT.CAPTURE.REFUNDED','EVENT2'),wh)).code,200);
 assert.equal((await g.call('capture',{intentId:id})).code,409);assert.equal(g.stats().reviews,1);
});
test('approved merchant mismatch rejected before capture, production mode forbidden',async()=>{
 const f=fixture();await f.call('create',{requestId:id,points:100});f.approve();f.wrongMerchant();
 assert.equal((await f.call('capture',{intentId:id})).code,409);assert.equal(f.stats().captureCalls,0);
 assert.throws(()=>sandboxPayApi({config:{...config,mode:'live'},repo:{isolatedFixture:true}}));
});
