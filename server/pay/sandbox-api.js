// Isolated sandbox checkout. Never imported by production HTTP services.
// The repository is bound to a synthetic fixture account; no production identity or ledger.
import {SandboxDiagnostic,diagnostic} from './sandbox-diagnostic.js';
import {timingSafeEqual} from 'node:crypto';
import {bundle} from './policy.js';
import {createSandboxOrder,captureSandboxOrder} from './paypal-sandbox.js';
import {paypalOrder} from './providers.js';
import {verifyPayPalCapture} from './verify.js';
import {reconcilePayment} from './service.js';
const ID=/^[A-Za-z0-9_-]{1,128}$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const BASE='https://api-m.sandbox.paypal.com';
const EVENTS=new Set(['CHECKOUT.ORDER.APPROVED','PAYMENT.CAPTURE.COMPLETED','PAYMENT.CAPTURE.PENDING','PAYMENT.CAPTURE.DENIED','PAYMENT.CAPTURE.REFUNDED','PAYMENT.CAPTURE.REVERSED']);
const REVIEW=new Set(['PAYMENT.CAPTURE.REFUNDED','PAYMENT.CAPTURE.REVERSED']);
function assertSandbox(config){
 if(config.mode!=='sandbox'||config.isolatedDatabase!==true||!config.clientId||!config.secret||!config.merchantId)throw Error('Sandbox credentials and isolated database required');
}
export async function verifySandboxWebhook(config,headers,event,request=fetch){
 assertSandbox(config);
 if(!config.webhookId||!ID.test(event?.id||'')||!EVENTS.has(event.event_type))return false;
 const fields={transmission_id:'paypal-transmission-id',transmission_time:'paypal-transmission-time',cert_url:'paypal-cert-url',auth_algo:'paypal-auth-algo',transmission_sig:'paypal-transmission-sig'};
 const payload={webhook_id:config.webhookId,webhook_event:event};
 for(const [k,h] of Object.entries(fields)){
  const value=headers[h];if(typeof value!=='string'||!value||value.length>4096)return false;payload[k]=value;
 }
 const token=await request(BASE+'/v1/oauth2/token',{method:'POST',headers:{Authorization:'Basic '+Buffer.from(config.clientId+':'+config.secret).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials',redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!token.ok)throw Error('Sandbox OAuth unavailable');
 const {access_token}=await token.json();if(typeof access_token!=='string'||!access_token)throw Error('Sandbox OAuth failed');
 // PayPal performs signature verification; we never fetch the caller-supplied certificate URL.
 const r=await request(BASE+'/v1/notifications/verify-webhook-signature',{method:'POST',headers:{Authorization:'Bearer '+access_token,'Content-Type':'application/json'},body:JSON.stringify(payload),redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Webhook verification unavailable');
 return (await r.json()).verification_status==='SUCCESS';
}
function approvalLink(order){
 const link=order.links?.find(x=>x.rel==='approve'||x.rel==='payer-action');if(!link)return null;
 const u=new URL(link.href);if(u.protocol!=='https:'||!['www.sandbox.paypal.com','sandbox.paypal.com'].includes(u.hostname)||u.username||u.password||u.port)throw new SandboxDiagnostic('paypal_approval_url');return u.href;
}
function status(code,data){return {code,data};}
function secureEqual(a,b){if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
export function sandboxPayApi({config,repo,request=fetch,clock=Date.now}){
 assertSandbox(config);if(!repo?.isolatedFixture||typeof config.operatorToken!=='string'||config.operatorToken.length<32)throw Error('Sandbox test operator required');
 // Serialize state mutations within the isolated one-process harness (not a production locking strategy).
 let tail=Promise.resolve();
 const serial=work=>{const result=tail.then(work);tail=result.catch(()=>{});return result;};
 async function settle(intent,order){
  if(await repo.hasReview(intent.id,intent.providerOrder))return status(409,{error:'Refund or reversal review pending'});
  const result=await reconcilePayment({intent,proof:order,merchantId:config.merchantId,db:repo.db,clock});
  return status(200,{status:'COMPLETED',points:result.points,captureId:result.externalId});
 }
 return async function handle({method,path,headers={},body={}}){
  if(method!=='POST'&&method!=='GET')return status(405,{error:'Method not allowed'});
  if(path==='/api/payments/paypal/webhook'){
   if(method!=='POST')return status(405,{error:'Method not allowed'});
   try{
    if(!await verifySandboxWebhook(config,headers,body,request))return status(401,{error:'Unverified webhook'});
    return await serial(async()=>{
     if(await repo.eventExists(body.id))return status(200,{duplicate:true});
     const resource=body.resource||{},related=resource.supplementary_data?.related_ids||{};
     const orderId=body.event_type==='CHECKOUT.ORDER.APPROVED'?resource.id:related.order_id;
     const captureId=body.event_type==='PAYMENT.CAPTURE.COMPLETED'?resource.id:related.capture_id;
     const intent=await (repo.findProviderGlobal||repo.findProvider)(orderId,captureId);
     if(REVIEW.has(body.event_type)){
      // A verified but unmappable refund is kept for manual reconciliation, never ignored.
      await repo.review(body.id,intent?.id||null,orderId||null,captureId||null,body.event_type);
     }else if(body.event_type==='PAYMENT.CAPTURE.COMPLETED'){
      if(!intent)return status(503,{error:'Order not yet bound; retry'});
      const order=await paypalOrder(config,intent.providerOrder,request);
      const verified=verifyPayPalCapture(intent,order,config.merchantId);
      if(verified.externalId!==resource.id)return status(409,{error:'Conflicting capture'});
      const result=await settle(intent,order);if(result.code!==200)return result;
     }
     // APPROVED, PENDING and DENIED do not credit points; buyer/operator initiates capture.
     await repo.recordEvent(body.id,body.event_type);
     return status(200,{received:true});
    });
   }catch{return status(503,{error:'Webhook reconciliation unavailable; retry'});}
  }
  if(!secureEqual(headers.authorization,'Bearer '+config.operatorToken))return status(401,{error:'Sandbox operator authentication required'});
  let stage='sandbox_request';
  try{return await serial(async()=>{
   if(path==='/api/payments/paypal/create'&&method==='POST'){
    if(!UUID.test(body.requestId||'')||!Number.isSafeInteger(body.points))return status(400,{error:'Invalid request'});
    let price;try{price=bundle(body.points,'paypal');}catch{return status(400,{error:'Unknown bundle'});}
    stage='fixture_create';const intent=await repo.create(body.requestId,price,clock());
    if(intent.points!==price.points)return status(409,{error:'Request already bound to another bundle'});
    if(clock()>=intent.expiresAt)return status(409,{error:'Expired intent'});
    stage='paypal_order';const order=intent.providerOrder?await paypalOrder(config,intent.providerOrder,request):await createSandboxOrder(config,intent,request);
    if(!ID.test(order.id||''))throw Error('Invalid provider order');
    stage='fixture_bind';await repo.bind(intent.id,order.id);stage='paypal_approval_url';
    return status(200,{intentId:intent.id,orderId:order.id,approvalUrl:approvalLink(order),status:order.status});
   }
   if(path==='/api/payments/paypal/capture'&&method==='POST'){
    if(!UUID.test(body.intentId||''))return status(400,{error:'Invalid intent'});
    const intent=await repo.find(body.intentId);if(!intent?.providerOrder)return status(404,{error:'Unknown intent'});
    if(await repo.hasReview(intent.id,intent.providerOrder))return status(409,{error:'Refund or reversal review pending'});
    let order=await paypalOrder(config,intent.providerOrder,request);
    if(order.status==='APPROVED'){
     const unit=order.purchase_units?.[0];
     if(order.id!==intent.providerOrder||order.purchase_units?.length!==1||unit?.custom_id!==intent.id||unit?.payee?.merchant_id!==config.merchantId||unit?.amount?.currency_code!=='USD'||unit?.amount?.value!==(intent.cents/100).toFixed(2))return status(409,{error:'Approved order details do not match the intent'});
     if(clock()>=intent.expiresAt)return status(409,{error:'Expired intent'});
     await captureSandboxOrder(config,intent,request);
     order=await paypalOrder(config,intent.providerOrder,request);
    }
    if(order.status!=='COMPLETED')return status(409,{error:'Payment not completed'});
    return settle(intent,order);
   }
   if(path==='/api/payments/paypal/history'&&method==='GET')return status(200,{sandbox:true,history:await repo.history()});
   return status(404,{error:'Not found'});
  });}catch(e){return status(503,{error:'Sandbox operation unavailable; retry same intent',diagnostic:diagnostic(e,stage)});}
 };
}
