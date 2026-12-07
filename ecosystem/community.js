const broker=document.querySelector('[data-sheet-broker]')?.dataset.sheetBroker||document.body.dataset.broker||'';
const counterEls=[...document.querySelectorAll('[data-community-counter]')];
async function count(){
 if(!broker||!counterEls.length)return;
 try{const r=await fetch(broker+'api/community/count',{cache:'no-store'});const d=await r.json();if(!r.ok||!Number.isInteger(d.registeredMembers))throw Error();
 for(const el of counterEls){const next=d.registeredMembers.toLocaleString();if(el.textContent!==next){el.textContent=next;el.classList.remove('stat-updated');void el.offsetWidth;el.classList.add('stat-updated');}}
 }catch{for(const el of counterEls)el.textContent='Unavailable';}
}
void count();const timer=setInterval(()=>{if(!document.hidden)void count();},120000);window.addEventListener('pagehide',()=>clearInterval(timer),{once:true});
const $=id=>document.getElementById(id);
if($('giveaway-status')){
 const api=broker+'api/community/giveaway';let campaign=null,busy=false;
 async function load(){
  try{const r=await fetch(api,{credentials:'include',cache:'no-store'});if(!r.ok)throw Error();const d=await r.json();campaign=d.campaign;
   $('giveaway-status').textContent=d.available?(campaign?'Campaign '+(campaign.accepting?'open':'awaiting review'):'The next SheeTy Universe giveaway is coming.'):'Giveaway is awaiting setup and approval.';
   $('giveaway-prize').textContent=campaign?'$'+(campaign.prizeCents/100).toFixed(2):'$25 planned prize';
   $('giveaway-goal').textContent=campaign?campaign.target+' Participant Community Goal':'50 Participant Community Goal';
   $('participants').textContent=campaign?campaign.participants.toLocaleString():'—';
   $('remaining').textContent=campaign?Math.max(0,campaign.target-campaign.participants)+' participants remaining':'No active campaign';
   $('progress').max=campaign?.target||50;$('progress').value=campaign?.participants||0;
   $('entry-count').textContent=campaign&&d.signedIn?(campaign.entries??0)+' / 1':'—';
   const date=v=>v?new Date(v).toLocaleString():'—';
   $('dates').textContent=campaign?'Opens '+date(campaign.startsAt)+' · Review '+date(campaign.reviewAt)+' · Final deadline '+date(campaign.deadline):'Dates will be published with approved rules.';
   for(const [id,value,pattern] of [['x-account',campaign?.social?.account,/^https:\/\/x[.]com\/[A-Za-z0-9_]{1,15}\/?$/],['x-announcement',campaign?.social?.announcement,/^https:\/\/x[.]com\/[A-Za-z0-9_]{1,15}\/status\/[0-9]+\/?$/]]){const a=$(id);a.hidden=!(typeof value==='string'&&pattern.test(value));if(!a.hidden)a.href=value;}
   $('rules-text').textContent=campaign?.rulesText||'Official Rules are pending legal and owner approval. No drawing is open.';
   $('signin').hidden=d.signedIn;$('entry-form').hidden=!d.signedIn||!campaign?.accepting||campaign.entries>0;
   $('wait-form').hidden=!d.signedIn||!d.available||!!campaign||d.waitlisted;
   $('wait-count').textContent=d.waitlist==null?'Waitlist unavailable':d.waitlist+' registered expressions of interest';
   $('history').replaceChildren();for(const item of d.history||[]){const p=document.createElement('p');p.textContent=item.title+' · '+item.status+' · '+(item.winner||'No winner');$('history').append(p);}if(!$('history').children.length)$('history').textContent='No published drawings.';
   $('wins').replaceChildren();for(const w of d.wins||[]){const p=document.createElement('p');p.textContent=w.claimed?'Prize claim submitted':'You were selected. Claim before '+date(w.claimDeadline);if(!w.claimed){const b=document.createElement('button');b.textContent='Claim prize';b.onclick=()=>submit({action:'claim',campaignId:w.campaignId});p.append(' ',b);}$('wins').append(p);}
  }catch{$('giveaway-status').textContent='Service temporarily unavailable; no participation assumed.';$('entry-form').hidden=true;$('wait-form').hidden=true;}
 }
 async function submit(data){if(busy)return;busy=true;$('form-result').textContent='Submitting…';try{const r=await fetch(api,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const d=await r.json();$('form-result').textContent=d.ok?'Saved.':d.error||'Not available';await load();}catch{$('form-result').textContent='Connection unavailable. Please retry.';}finally{busy=false;}}
 $('entry-form').addEventListener('submit',e=>{e.preventDefault();if(!campaign)return;void submit({action:'enter',campaignId:campaign.id,requestId:crypto.randomUUID(),state:$('entry-state').value,ageConfirmed:$('entry-age').checked,rulesAccepted:$('entry-rules').checked,rulesVersion:campaign.rulesVersion});});
 $('wait-form').addEventListener('submit',e=>{e.preventDefault();void submit({action:'wait',state:$('wait-state').value,ageConfirmed:$('wait-age').checked,consent:$('wait-consent').checked});});
 void load();
}
