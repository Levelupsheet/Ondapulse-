const broker=document.querySelector('[data-sheet-broker]')?.dataset.sheetBroker||document.body.dataset.broker||'';
const counterEls=[...document.querySelectorAll('[data-community-counter]')];
const whole = n => Number.isSafeInteger(n) && n >= 0;
const positive = n => whole(n) && n > 0;
const format = n => n.toLocaleString('en-US');
async function read(path, credentials = 'include') {
  if (!broker) throw Error();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(broker + 'api/' + path, {
      credentials, cache: 'no-store', signal: controller.signal
    });
    if (response.status !== 200) throw Error(String(response.status));
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function count() {
  if (!counterEls.length) return;
  try {
    const {registeredMembers:n, asOf} = await read('community/count','omit');
    if (!whole(n) || typeof asOf !== 'string' || !Number.isFinite(Date.parse(asOf))) throw Error();
    for (const label of document.querySelectorAll('[data-member-label]')) {
      label.textContent = n === 1 ? 'registered member' : 'registered members';
    }
    for (const el of counterEls) {
      el.parentElement.hidden = false;
      if (el.textContent === format(n)) continue;
      el.textContent = format(n);
      el.classList.remove('stat-updated');
      void el.offsetWidth;
      el.classList.add('stat-updated');
    }
  } catch {
    for (const el of counterEls) el.parentElement.hidden = true;
  }
}
if (counterEls.length) {
  let timer;
  window.addEventListener('pageshow', () => {
    void count();
    timer = setInterval(() => { if (!document.hidden) void count(); }, 120000);
  });
  window.addEventListener('pagehide', () => clearInterval(timer));
}
const $=id=>document.getElementById(id);
const date=v=>v?new Date(v).toLocaleString():'—';
const money=v=>Number.isFinite(v)?'$'+(v/100).toFixed(2):'—';
const api=broker+'api/community/giveaway';
const line=(parent,value)=>{const p=document.createElement('p');p.textContent=value;parent.append(p);return p;};
const button=(parent,label,action)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;parent.append(b);return b;};
if($('giveaway-status')){
 let campaign=null,busy=false,returning=false,selected=null,page=0,opened=new Set(),requestId=null;
 const openDialog=id=>{const dialog=$(id);if(dialog&&!dialog.open)dialog.showModal();};
 for(const b of document.querySelectorAll('[data-dialog]'))b.addEventListener('click',()=>openDialog(b.dataset.dialog));
 function openBookmark(){
   if(['#my-entries','#rules'].includes(location.hash))openDialog(location.hash.slice(1));
 }
 openBookmark();
 window.addEventListener('hashchange',openBookmark);
 document.querySelector('.site-links a[href$="#rules"]')?.addEventListener('click',event=>{
   if(!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){event.preventDefault();openDialog('rules');}
 });
 function stateStatus(){const state=$('entry-state').value,eligible=campaign?.jurisdictions||['VA'];const denied=!returning&&state&&!eligible.includes(state);$('entry-state-status').textContent=denied?'This state is not eligible for the current campaign.':!returning&&state?'Residence selected. Eligibility is subject to the Official Rules.':'';$('entry-form').querySelector('button[type=submit]').disabled=Boolean(denied);}
 $('entry-state').addEventListener('change',stateStatus);
 function registration(mode){returning=mode;$('registration-fields').hidden=mode;$('registration-fields').disabled=mode;$('returning-entry').hidden=!mode;stateStatus();}
 async function directory(){
  const root=$('directory-items');root.replaceChildren();$('directory-prev').disabled=true;$('directory-next').disabled=true;if(!campaign){line(root,'No active participant directory.');return;}
  try{const r=await fetch(broker+'api/community/directory?campaign='+encodeURIComponent(campaign.id)+'&page='+page,{credentials:'include'});if(!r.ok)throw Error();const d=await r.json();line(root,d.participants+' eligible participants · '+d.visible+' opted in');for(const v of d.items)line(root,v.label+' · '+v.entries+' verified entry');$('directory-prev').disabled=page===0;$('directory-next').disabled=(page+1)*25>=d.visible;}catch{line(root,'Directory unavailable.');}
 }
 function showWinner(w){selected=w;$('winner-details').textContent=w.prizeTitle+' · '+money(w.prizeCents)+' · Campaign '+w.campaignId+' · Drawn '+date(w.drawnAt)+' · Claim by '+date(w.claimDeadline);$('winner-support').textContent='Support: '+w.support;$('shipping-fields').hidden=!w.shippingRequired;$('shipping-fields').disabled=!w.shippingRequired;$('claim-form').reset();$('claim-result').textContent='';if(!$('winner-dialog').open)$('winner-dialog').showModal();}
 async function load(){
  try{const r=await fetch(api,{credentials:'include',cache:'no-store'});if(!r.ok)throw Error();const d=await r.json();if(campaign?.id!==d.campaign?.id){page=0;requestId=null;}campaign=d.campaign;
   $('giveaway-status').textContent=d.available?(campaign?'Campaign '+(campaign.accepting?'open':'awaiting review'):'The next SheeTy Universe giveaway is coming.'):'Giveaway is awaiting setup and approval.';
   $('giveaway-prize').textContent=campaign?money(campaign.prizeCents):'$25';$('prize-description').textContent=campaign?.prize?.title?campaign.prize.title+' · '+campaign.prize.description:'Proposed cash giveaway · not yet open';
   $('giveaway-goal').textContent=(campaign?.target||50)+' Participant Community Goal';$('participants').textContent=campaign?.participants??'—';$('remaining').textContent=campaign?Math.max(0,campaign.target-campaign.participants)+' participants remaining':'No active campaign';
   $('progress').max=campaign?.target||50;$('progress').value=campaign?.participants||0;$('valid-entries').textContent=campaign?campaign.validEntries+' valid entries':'';
   $('entry-count').textContent=campaign&&d.signedIn?(campaign.entries??0)+' / 1':'—';$('dates').textContent=campaign?'Opens '+date(campaign.startsAt)+' · Review '+date(campaign.reviewAt)+' · Final deadline '+date(campaign.deadline):'Dates will be published with approved rules.';
   $('rules-text').textContent=campaign?.rulesText||'Official Rules are pending legal and owner approval. No drawing is open.';
   $('signin').hidden=d.signedIn;$('entry-form').hidden=!d.signedIn||!campaign?.accepting||campaign.entries>0;registration(Boolean(campaign?.canReturn));$('entry-email').textContent=d.verifiedEmail?'Verified email: '+d.verifiedEmail:'';
   if(d.profile){$('entry-state').value=d.profile.state;$('entry-directory').checked=d.profile.anonymousDirectory;$('entry-email-notices').checked=d.profile.emailNotices;$('pref-directory').checked=d.profile.anonymousDirectory;$('pref-email').checked=d.profile.emailNotices;}
   stateStatus();$('wait-form').hidden=!d.signedIn||!d.available||!!campaign||d.waitlisted;$('wait-section').hidden=$('wait-form').hidden;$('wait-count').textContent=d.waitlist==null?'Waitlist unavailable':d.waitlist+' registered expressions of interest';
   $('profile-summary').textContent=d.signedIn?(d.profile?'Registered · '+d.profile.state+', United States':'No sweepstakes profile yet.'):'Sign in to view your own participation.';$('preferences-form').hidden=!d.profile;
   const entries=$('my-entry-list');entries.replaceChildren();for(const item of d.myEntries||[])line(entries,item.title+' · '+date(item.enteredAt)+' · '+(item.eligible?'Eligible entry':'Excluded')+' · Confirmation '+item.confirmationId);if(!entries.children.length)line(entries,'No entries to display.');
   const history=$('history'),winners=$('winner-history');history.replaceChildren();winners.replaceChildren();for(const item of d.history||[]){const card=document.createElement('article');card.id='history-'+item.campaignId;line(card,item.title+' · '+money(item.prizeCents)+' · '+item.status);line(card,'Campaign '+item.campaignId+' · Opened '+date(item.startsAt)+' · Closed '+date(item.closedAt)+' · Drawn '+date(item.drawnAt));line(card,item.participants+' eligible participants · '+item.validEntries+' entries · Rules '+item.rulesVersion);const detail=document.createElement('details'),summary=document.createElement('summary'),rules=document.createElement('pre');summary.textContent='Official Rules '+item.rulesVersion;rules.textContent=item.rulesText;detail.append(summary,rules);card.append(detail);history.append(card);if(item.winner)line(winners,item.winner+' · '+money(item.prizeCents)+' · '+date(item.drawnAt)+' · '+item.claimStatus+' · '+item.fulfillmentStatus);}
   if(!history.children.length)line(history,'No published drawings.');if(!winners.children.length)line(winners,'No published winners.');
   const notices=$('notifications');notices.replaceChildren();for(const n of d.notices||[]){const p=line(notices,(n.readAt?'Read':'Unread')+' · '+({entry:'Entry confirmed',winner:'Winner alert',claim:'Claim submitted',deadline:'Claim deadline approaching',fulfilled:'Fulfillment updated'}[n.kind]||n.kind)+' · '+date(n.createdAt));if(!n.readAt)button(p,'Mark read',()=>submit({action:'read_notice',noticeId:n.id}));}
   $('wins').replaceChildren();for(const w of d.wins||[]){const p=line($('wins'),w.prizeTitle+' · '+w.claimStatus+' · Claim deadline '+date(w.claimDeadline));if(w.tracking)line(p,w.carrier+' · '+w.tracking+' · Shipped '+date(w.shippedAt));if(w.claimStatus==='pending'){button(p,'Claim prize',()=>showWinner(w));if(!opened.has(w.campaignId)){opened.add(w.campaignId);showWinner(w);}}}
   void directory();
  }catch{$('giveaway-status').textContent='Service temporarily unavailable; no participation assumed.';$('entry-form').hidden=true;$('wait-form').hidden=true;$('wait-section').hidden=true;}
 }
 async function submit(data,output=$('form-result')){if(busy)return;busy=true;output.textContent='Submitting…';try{const r=await fetch(api,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const d=await r.json();output.textContent=d.ok?(d.confirmationId?'Entry confirmed · '+d.confirmationId:'Saved.'):d.error||'Not available';await load();return d.ok;}catch{output.textContent='Connection unavailable. Please retry.';}finally{busy=false;}}
 $('edit-registration').onclick=()=>registration(false);
 $('entry-form').addEventListener('submit',e=>{e.preventDefault();if(!campaign)return;requestId??=crypto.randomUUID();void submit({action:'enter',campaignId:campaign.id,requestId,fingerprint:campaign.fingerprint,mode:returning?'returning':'register',networkDisclosureAccepted:$('network-disclosure').checked,...(!returning?{country:'US',state:$('entry-state').value,ageConfirmed:$('entry-age').checked,rulesAccepted:$('entry-rules').checked,privacyAccepted:$('entry-privacy').checked,anonymousDirectory:$('entry-directory').checked,emailNotices:$('entry-email-notices').checked}:{})});});
 $('wait-form').addEventListener('submit',e=>{e.preventDefault();void submit({action:'wait',state:$('wait-state').value,ageConfirmed:$('wait-age').checked,consent:$('wait-consent').checked});});
 $('preferences-form').addEventListener('submit',e=>{e.preventDefault();void submit({action:'preferences',anonymousDirectory:$('pref-directory').checked,emailNotices:$('pref-email').checked,smsOptOut:true});});
 $('claim-form').addEventListener('submit',async e=>{e.preventDefault();if(!selected)return;const values=Object.fromEntries(new FormData(e.currentTarget));const data={action:'claim',campaignId:selected.campaignId};if(selected.shippingRequired)data.shipping={...values,confirmed:values.confirmed==='on',state:'VA',country:'US'};if(await submit(data,$('claim-result'))){$('claim-form').reset();$('winner-dialog').close();}});
 $('winner-rules').onclick=()=>{ $('winner-dialog').close();openDialog('drawings');const card=$('history-'+selected?.campaignId);card?.querySelector('details')?.setAttribute('open','');card?.scrollIntoView({block:'nearest'});};$('directory-prev').onclick=()=>{page=Math.max(0,page-1);void directory();};$('directory-next').onclick=()=>{page++;void directory();};
 void load();
}else if(broker&&$('ecosystem-winner-alert')){
 async function winnerAlert(){try{const r=await fetch(api,{credentials:'include',cache:'no-store'});const d=await r.json();const show=r.ok&&d.signedIn&&d.wins?.some(x=>x.claimStatus==='pending');for(const id of ['account-winner-alert','ecosystem-winner-alert'])$(id).hidden=!show;}catch{for(const id of ['account-winner-alert','ecosystem-winner-alert'])$(id).hidden=true;}}
 void winnerAlert();window.addEventListener('focus',winnerAlert);$('login-open')?.addEventListener('click',winnerAlert);
}

// Move the existing account read into the shared shell. No new account fields.
const login = $('login-dialog');
const opener = $('login-open');
if (login && opener && (!opener.href || opener.origin === location.origin)) {
  const hub = $('universe');
  let pending;
  function renderAccount(data, unavailable = false) {
    const signedIn = data?.signedIn === true;
    const name = typeof data?.displayName === 'string' && data.displayName.trim().slice(0,100);
    const points = data?.pointsBalance;
    opener.textContent = $('login-title').textContent = signedIn ? 'Account' : 'Log in';
    $('account-status').textContent = unavailable ? 'Account unavailable. Try again.'
      : signedIn ? '' : 'Log in with Google to save your ship and view SheeT Points.';
    $('account-summary').hidden = !signedIn;
    $('account-name').textContent = signedIn ? name || 'Account' : '';
    $('account-balance').textContent = signedIn && Number.isSafeInteger(points) && points >= 0
      ? format(points) + ' SP' : 'Unavailable';
    login.querySelector('.login-options').hidden = signedIn || !broker;
    $('sheet-signout').hidden = !signedIn;
    if (broker) $('sheet-signout').action = broker + 'api/auth/logout?return=universe';
    for (const link of document.querySelectorAll('[data-play],.abyss .launch')) {
      link.dataset.guestHref ||= link.href;
      link.href = signedIn ? new URL('/api/sheet/login',link.dataset.guestHref).href : link.dataset.guestHref;
    }
  }
  // Opening the dialog always asks, also from the entrance while the hub is still hidden.
  function refreshAccount(asked) {
    if ((hub?.hidden && asked !== true) || document.hidden || pending) return;
    pending = read('auth/sheet/status').then(data => {
      if (typeof data?.signedIn !== 'boolean' ||
          (data.displayName != null && (typeof data.displayName !== 'string' || data.displayName.length > 100)) ||
          (data.pointsBalance != null && !whole(data.pointsBalance))) throw Error();
      renderAccount(data);
    }).catch(() => renderAccount(null,true)).finally(() => { pending = null; });
  }
  opener.addEventListener('click',event=>{
    if(event.metaKey||event.altKey||event.ctrlKey||event.shiftKey)return;
    event.preventDefault();
    opener.focus({preventScroll:true});
    login.showModal();
    login.scrollTop=0;
    refreshAccount(true);
  });
  login.addEventListener('close',()=>opener.focus({preventScroll:true}));
  document.addEventListener('universe:account',refreshAccount);
  document.addEventListener('visibilitychange',refreshAccount);
  window.addEventListener('pageshow',refreshAccount);
  if(!hub)refreshAccount();
}

// Only contact a configured media provider after the viewer requests that clip.
for (const button of document.querySelectorAll('.clip-play')) {
  button.addEventListener('click',()=>{
    const status=button.closest('figure').querySelector('.clip-status');
    const player=document.createElement('iframe');
    player.title=button.dataset.title;
    player.allow='encrypted-media; fullscreen; picture-in-picture';
    player.allowFullscreen=true;
    player.src=button.dataset.src;
    status.textContent='Loading player…';
    const slow=setTimeout(()=>status.textContent='Player unavailable or slow to respond. Try again later.',10000);
    player.addEventListener('load',()=>{
      clearTimeout(slow);
      status.textContent='If the player is blocked, check your browser settings.';
    },{once:true});
    button.replaceWith(player);
    player.focus();
  },{once:true});
}
