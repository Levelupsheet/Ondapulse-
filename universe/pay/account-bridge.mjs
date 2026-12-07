import {createHash,timingSafeEqual} from 'node:crypto';
import {sandboxPayApi} from '../../server/pay/sandbox-api.js';
function equal(a,b){if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
export function fixtureAccountForSubject(subject){
 if(typeof subject!=='string'||!subject||subject.length>256)throw Error('Invalid subject');
 const h=createHash('sha256').update('sheet-pay-staging-v1:'+subject).digest('hex');
 return h.slice(0,8)+'-'+h.slice(8,12)+'-4'+h.slice(13,16)+'-8'+h.slice(17,20)+'-'+h.slice(20,32);
}
export function accountBridge({config,repo,bridgeToken,request=fetch,clock=Date.now}){
 const enabled=typeof bridgeToken==='string'&&bridgeToken.length>=32&&bridgeToken!==config.operatorToken;
 let tail=Promise.resolve();
 return async({path,method,headers,body})=>{
  if(!enabled||method!=='POST'||!equal(headers.authorization,'Bearer '+bridgeToken))return {code:401,data:{error:'Staging bridge unavailable'}};
  const action=path.split('/').pop();if(!['create','capture','history'].includes(action))return {code:404,data:{error:'Not found'}};
  if(!body||typeof body.subject!=='string'||!body.payload||typeof body.payload!=='object')return {code:400,data:{error:'Invalid request'}};
  const work=tail.then(async()=>{
   const scoped=await repo.forAccount(fixtureAccountForSubject(body.subject));
   const handle=sandboxPayApi({config:{...config,accountCheckout:true},repo:scoped,request,clock});
   const result=await handle({method:action==='history'?'GET':'POST',path:'/api/payments/paypal/'+action,headers:{authorization:'Bearer '+config.operatorToken},body:body.payload});
   if(action==='history'&&result.code===200)result.data.testBalance=await scoped.balance();
   return result;
  });
  tail=work.catch(()=>{});
  try{return await work;}catch{return {code:503,data:{error:'Sandbox account checkout unavailable'}};}
 };
}
