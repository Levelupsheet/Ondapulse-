const response = await fetch('./api/admin/status').catch(() => null);
const status = document.querySelector('#status');
if (!response?.ok) {
  status.textContent = response?.status === 401 ? 'Sign in to continue.' :
    response?.status === 403 ? 'Operations access is restricted.' : 'Operations status is unavailable.';
} else {
  const data = await response.json();
  status.textContent = 'Operational data from PostgreSQL';
  const usd = micros => '$' + (micros / 1_000_000).toFixed(2);
  const costs = data.costs;
  const fields = [
    ['Operating ceiling', usd(costs.limit)],
    ['Fixed cost plus metered reservations', costs.fixedConfigured ? usd(costs.reserved) : 'Fixed costs not configured'],
    ['Month-end forecast', costs.forecast === null ? 'Unavailable' : usd(costs.forecast)],
    ['Budget notices reached', costs.notices.length ? costs.notices.map(value => value + '%').join(', ') : 'None'],
    ...costs.providers.map(provider => [provider.provider + ' requests this month', provider.requests]),
    ['Signed-in accounts', data.signed_in_accounts],
    ['Active paid memberships', data.active_paid_memberships],
    ['Cached research briefs', data.cached_briefs],
    ['AI reserved this month', '$' + (Number(data.reserved_microusd) / 1_000_000).toFixed(2)],
    ['Stored market assets', data.market?.assets ?? 'Unavailable'],
    ['Full snapshot', data.market?.generated_at ? new Date(data.market.generated_at).toLocaleString() : 'Unavailable'],
    ...Object.entries(data.market?.sources ?? {}).map(([source, outcome]) => ['Source ' + source, outcome]),
    ...data.jobs.map(job => [job.kind + ' scan', job.outcome +
      (job.last_success_at ? ' · Last success ' + new Date(job.last_success_at).toLocaleString() : '')])
  ];
  const report = document.querySelector('#report');
  const stats = document.createElement('dl');
  for (const [label, value] of fields) {
    const cell = document.createElement('div');
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = label;
    detail.textContent = value;
    cell.append(term, detail);
    stats.append(cell);
  }
  report.append(stats);
}

if(response?.ok){
 const section=document.querySelector('#community-ops'),out=document.querySelector('#community-admin-status'),actions=document.querySelector('#campaign-actions');
 section.hidden=false;
 async function post(input){
  try{const r=await fetch('/api/community/admin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});const d=await r.json();out.textContent=r.ok&&d.ok?'Action saved':d.error||'Rejected';await load();}
  catch{out.textContent='Community action unavailable';}
 }
 async function load(){
  try{const r=await fetch('/api/community/admin');if(!r.ok)throw Error();const d=await r.json();
   const metrics=document.querySelector('#community-metrics');metrics.replaceChildren();for(const [key,value] of Object.entries(d.metrics)){if(typeof value!=='number')continue;const p=document.createElement('p');p.textContent=key.replaceAll('_',' ')+': '+value;metrics.append(p);}
   const growth=document.querySelector('#growth-chart');growth.replaceChildren();for(const item of d.metrics.registrations||[]){const row=document.createElement('p'),bar=document.createElement('progress');bar.max=Math.max(1,...d.metrics.registrations.map(a=>Number(a.n)));bar.value=Number(item.n);row.append(item.day+' · '+item.n+' ',bar);growth.append(row);}if(!growth.children.length)growth.textContent='No new registration history yet.';
   document.querySelector('#community-engine').textContent=JSON.stringify({apps:d.metrics.apps,engine:d.engine,socialProvider:d.socialProvider,networkScreenConfigured:d.networkScreenConfigured,networkCounts:d.networkCounts},null,2);
   document.querySelector('#waitlist-admin').textContent=d.engine?.waitlist>=50?'Waitlist threshold reached — review interest before resuming.':(d.engine?.waitlist??'Unavailable')+' waitlist registrations';
   actions.replaceChildren();for(const campaign of d.engine?.campaigns||[]){const item=document.createElement('p');item.textContent=campaign.title+' · '+campaign.status;
    if(campaign.status==='draft'){const b=document.createElement('button');b.textContent='Approve rules and reserve prize';b.disabled=!d.activationEnabled||d.engine?.engagementDrafts?.some(x=>x.campaign_id===campaign.id&&x.mode==='engagement');b.onclick=()=>{if(confirm('Confirm legal approval, final rules, and reservation of the full prize?'))void post({action:'activate',campaignId:campaign.id,confirmation:'APPROVE RULES AND RESERVE PRIZE'});};item.append(' ',b);}actions.append(item);}
   if(!d.activationEnabled)out.textContent='Production activation is disabled; only draft preparation is available.';
  }catch{out.textContent='Community analytics unavailable.';}
 }
 document.querySelector('#exclude-member').addEventListener('submit',e=>{e.preventDefault();if(confirm('Exclude this reviewed account from community metrics and future entry?'))void post({action:'exclude_member',...Object.fromEntries(new FormData(e.currentTarget))});});
 document.querySelector('#campaign-draft').addEventListener('submit',e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget));for(const n of ['prizeCents','target','durationDays','reviewDays','claimDays','shippingCents','emailCents','smsCents','processingCents','otherCents'])data[n]=Number(data[n]);void post({...data,action:'draft',jurisdictions:['VA']});});
 document.querySelector('#exclude-entry').addEventListener('submit',e=>{e.preventDefault();if(confirm('Exclude eligible entry only for documented rules violation?'))void post({action:'exclude',...Object.fromEntries(new FormData(e.currentTarget))});});
 document.querySelector('#fulfillment-form').addEventListener('submit',e=>{e.preventDefault();if(confirm('Record an already completed, independently verified external payout? This does not send funds.'))void post({action:'fulfill',confirmation:'RECORD EXTERNAL PAYMENT',...Object.fromEntries(new FormData(e.currentTarget))});});
 const draftForm=document.querySelector('#campaign-draft');
 const showCost=()=>{const f=new FormData(draftForm);document.querySelector('#projected-cost').textContent='Projected total: $'+(['prizeCents','shippingCents','emailCents','smsCents','processingCents','otherCents'].reduce((sum,n)=>sum+Number(f.get(n)||0),0)/100).toFixed(2)+' · additional expenses remain blocked.';};draftForm.addEventListener('input',showCost);showCost();
 for(const [id,action,confirmation] of [['claim-review','review_claim','ELIGIBILITY VERIFIED'],['shipment-form','ship','RECORD EXTERNAL SHIPMENT']])document.querySelector('#'+id).addEventListener('submit',e=>{e.preventDefault();if(confirm(confirmation+'?'))void post({action,confirmation,...Object.fromEntries(new FormData(e.currentTarget))});});
 const privateShipping=document.querySelector('#private-shipping');document.querySelector('#clear-shipping').onclick=()=>privateShipping.textContent='';window.addEventListener('pagehide',()=>privateShipping.textContent='');
 document.querySelector('#shipping-access').addEventListener('submit',async e=>{e.preventDefault();privateShipping.textContent='';if(!confirm('Access private shipping information for authorized fulfillment only?'))return;try{const r=await fetch('/api/community/admin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'view_shipping',confirmation:'AUTHORIZED FULFILLMENT ACCESS',...Object.fromEntries(new FormData(e.currentTarget))})});const d=await r.json();privateShipping.textContent=r.ok?JSON.stringify(d.shipping,null,2):'Access denied';}catch{privateShipping.textContent='Unavailable';}});
 for(const a of ['pause','resume'])document.querySelector('#'+a+'-future').onclick=()=>post({action:a,reason:document.querySelector('#pause-reason').value});
 await load();
}
