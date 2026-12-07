import {SandboxDiagnostic,providerFailure} from './sandbox-diagnostic.js';
// Not reachable from deployed HTTP routes. Sandbox only; caller must bind the returned
// order ID to the durable intent and verify/reconcile the capture separately.
async function call(config,path,body,request,id){
 if(config.mode!=='sandbox'||config.isolatedDatabase!==true)throw Error('Live PayPal disabled');
 if(!config.clientId||!config.secret)throw Error('Sandbox credentials required');
 const base='https://api-m.sandbox.paypal.com';
 let response;try{response=await request(base+'/v1/oauth2/token',{method:'POST',headers:{Authorization:'Basic '+Buffer.from(config.clientId+':'+config.secret).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials',redirect:'error',signal:AbortSignal.timeout(10000)});}catch{throw new SandboxDiagnostic('paypal_oauth_network');}
 if(!response.ok)throw await providerFailure('paypal_oauth',response);
 const {access_token}=await response.json();if(!access_token)throw new SandboxDiagnostic('paypal_oauth_response');
 let r;try{r=await request(base+path,{method:'POST',headers:{Authorization:'Bearer '+access_token,'Content-Type':'application/json','PayPal-Request-Id':id},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(10000)});}catch{throw new SandboxDiagnostic('paypal_order_network');}
 if(!r.ok)throw await providerFailure('paypal_order',r);return r.json();
}
export async function createSandboxOrder(config,intent,request=fetch){
 if(intent.method!=='paypal'||!Number.isSafeInteger(intent.cents)||intent.cents<=0||!/^[0-9a-f-]{36}$/i.test(intent.id))throw Error('Invalid intent');
 const staging=config.accountCheckout===true;const origin=staging?'https://www-staging.sheethole.net':'https://www.sheethole.net';const returnUrl=staging?origin+'/pay.html?checkout=sandbox-return&intentId='+intent.id:origin+'/?view=account&checkout=sandbox-return';const cancelUrl=staging?origin+'/pay.html?checkout=sandbox-cancel':origin+'/?view=account&checkout=sandbox-cancel';
 return call(config,'/v2/checkout/orders',{intent:'CAPTURE',purchase_units:[{custom_id:intent.id,description:'SheeTy Pay sandbox SP bundle',amount:{currency_code:'USD',value:(intent.cents/100).toFixed(2)}}],payment_source:{paypal:{experience_context:{brand_name:'SheeTy Pay Sandbox',shipping_preference:'NO_SHIPPING',user_action:'CONTINUE',return_url:returnUrl,cancel_url:cancelUrl}}}},request,intent.id);
}
export async function captureSandboxOrder(config,intent,request=fetch){
 if(intent.method!=='paypal'||!/^[A-Za-z0-9_-]{1,128}$/.test(intent.providerOrder)||!/^[0-9a-f-]{36}$/i.test(intent.id))throw Error('Invalid intent');
 return call(config,'/v2/checkout/orders/'+intent.providerOrder+'/capture',{},request,'c-'+intent.id);
}
