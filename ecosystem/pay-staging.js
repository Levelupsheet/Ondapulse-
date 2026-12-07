// Public production preview never enables checkout.
if(location.origin==='https://www-staging.sheethole.net'&&document.body.dataset.stagingPay==='1'){
 const api='https://onda-staging.sheethole.net/api/auth/sheet/pay/';
 const $=id=>document.getElementById(id),buttons=[...document.querySelectorAll('[data-pay-points]')];
 const status=$('stage-pay-status'),historyBox=$('stage-pay-history'),login=$('stage-pay-login'),balance=$('stage-test-balance');
 let ready=false,busy=false;
 const params=new URLSearchParams(location.search),returnIntent=params.get('checkout')==='sandbox-return'?params.get('intentId'):null;
 // Ignore PayPal-supplied token and payer parameters; only server-bound intent is used.
 if(params.has('checkout'))history.replaceState(null,'','/pay.html');
 $('pay-preview').hidden=true;$('pay-history-preview').hidden=true;$('staging-pay-panel').hidden=false;historyBox.hidden=false;
 async function call(action,body){
  const r=await fetch(api+action,{method:body?'POST':'GET',credentials:'include',cache:'no-store',...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  const d=await r.json();return {code:r.status,data:d};
 }
 function toggle(){buttons.forEach(b=>{b.disabled=!ready||busy;b.textContent=ready?'PayPal Sandbox':'PayPal · Sign in required';});}
 async function load(){
  const r=await call('history');if(r.code===401){ready=false;login.hidden=false;status.textContent='Sign in before purchasing test SP.';toggle();return false;}
  if(r.code!==200){ready=false;status.textContent='Staging checkout is unavailable.';toggle();return false;}
  ready=true;login.hidden=true;balance.textContent=Number.isSafeInteger(r.data.testBalance)?r.data.testBalance.toLocaleString():'—';
  historyBox.replaceChildren();
  for(const item of r.data.history||[]){const card=document.createElement('p');card.textContent=item.points+' SP · $'+(item.cents/100).toFixed(2)+' · '+(item.review?'Refund review':item.purchased_points?'Completed':'Not credited');if(!item.review&&!item.purchased_points&&item.provider_order){const b=document.createElement('button');b.type='button';b.textContent='Check payment';b.addEventListener('click',()=>finish(item.id));card.append(' ',b);}historyBox.append(card);}
  if(!historyBox.children.length)historyBox.textContent='No sandbox purchases yet.';
  toggle();return true;
 }
 async function finish(id){if(busy)return;busy=true;toggle();status.textContent='Verifying the sandbox payment…';try{const r=await call('capture',{intentId:id});if(r.code===200){await load();status.textContent='Sandbox payment verified. '+r.data.points+' test SP credited (duplicates do not add points).';}else{status.textContent=r.data.error||'Payment not yet verified.';await load();}}catch{status.textContent='Verification interrupted; use Check payment to safely retry.';}finally{busy=false;toggle();}}
 buttons.forEach(b=>b.addEventListener('click',async()=>{if(!ready||busy)return;busy=true;toggle();status.textContent='Creating sandbox order…';try{const points=Number(b.dataset.payPoints);const key='sheet-pay-staging-'+points;const requestId=sessionStorage.getItem(key)||crypto.randomUUID();sessionStorage.setItem(key,requestId);const r=await call('create',{requestId,points});if(r.code===200&&r.data.approvalUrl){const u=new URL(r.data.approvalUrl);if(u.protocol!=='https:'||!['www.sandbox.paypal.com','sandbox.paypal.com'].includes(u.hostname)||u.username||u.password||u.port)throw Error();sessionStorage.removeItem(key);location.assign(u.href);return;}status.textContent=r.data.error||'Checkout unavailable.';if(r.code===409)sessionStorage.removeItem(key);}catch{status.textContent='Checkout interrupted. Retry the same bundle.';}finally{busy=false;toggle();}}));
 toggle();load().then(ok=>{if(ok&&returnIntent)finish(returnIntent);else if(ok)status.textContent=params.get('checkout')==='sandbox-cancel'?'Sandbox checkout cancelled; no credit inferred.':'Signed in. Select a test SP bundle.';}).catch(()=>status.textContent='Staging checkout unavailable.');
}
