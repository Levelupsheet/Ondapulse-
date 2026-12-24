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
 function openDialog(id) {
   const dialog = $(id);
   if (!dialog || dialog.open) return;
   const trigger = document.activeElement === document.body ?
     document.querySelector('[data-dialog="'+id+'"]') : document.activeElement;
   dialog.addEventListener('close',()=>trigger?.focus(),{once:true});
   dialog.showModal();
 }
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
  try{const r=await fetch(broker+'api/community/directory?campaign='+encodeURIComponent(campaign.id)+'&page='+page,{credentials:'include'});if(r.status!==200)throw Error();const d=await r.json();if(!whole(d?.participants)||!whole(d.visible)||!Array.isArray(d.items)||!d.items.every(v=>typeof v?.label==='string'&&whole(v.entries)))throw Error();line(root,d.participants+' eligible participants · '+d.visible+' opted in');for(const v of d.items)line(root,v.label+' · '+v.entries+' verified entry');$('directory-prev').disabled=page===0;$('directory-next').disabled=(page+1)*25>=d.visible;}catch{line(root,'Directory unavailable.');}
 }
 function showWinner(w){selected=w;$('winner-details').textContent=w.prizeTitle+' · '+money(w.prizeCents)+' · Campaign '+w.campaignId+' · Drawn '+date(w.drawnAt)+' · Claim by '+date(w.claimDeadline);$('winner-support').textContent='Support: '+w.support;$('shipping-fields').hidden=!w.shippingRequired;$('shipping-fields').disabled=!w.shippingRequired;$('claim-form').reset();$('claim-result').textContent='';if(!$('winner-dialog').open)$('winner-dialog').showModal();}
 function setOverviewVisible(visible) {
   for (const item of document.querySelectorAll('#overview :is(.prize-hero,.giveaway-grid,#giveaway-goal,#progress,#remaining,#valid-entries,#dates)')) {
     item.hidden = !visible;
   }
 }
 function unavailable() {
   campaign = null;
   setOverviewVisible(false);
   $('giveaway-status').textContent = 'Giveaway unavailable. Try again later.';
   $('profile-summary').textContent = 'Participation records unavailable.';
   $('rules-text').textContent = 'Campaign rules unavailable.';
   for (const id of ['signin','entry-form','wait-form','wait-section','preferences-form','entries-login']) $(id).hidden = true;
   for (const id of ['history','winner-history','wins','my-entry-list','notifications','wait-count','entry-email','directory-items']) $(id).replaceChildren();
   for (const id of ['history','winner-history','directory-items']) line($(id),'Unavailable. Try again later.');
 }
 setOverviewVisible(false);
 async function load(){
  try {
   const d = await read('community/giveaway');
   const c = d?.campaign;
   if (d?.available !== true || typeof d.signedIn !== 'boolean' ||
       typeof d.enabled !== 'boolean' || typeof d.paused !== 'boolean' ||
       (d.signedIn && (!Array.isArray(d.myEntries) || !d.myEntries.every(validEntry))) ||
       (c !== null && (!c?.id || typeof c.accepting !== 'boolean' || !positive(c.target) ||
          !whole(c.participants) || !whole(c.validEntries) || !whole(c.prizeCents) ||
          (c.entries != null && !whole(c.entries)) || !Array.isArray(c.jurisdictions) ||
          typeof c.rulesText !== 'string' || !c.rulesText.trim()))) throw Error();
   if (campaign?.id !== c?.id) { page = 0; requestId = null; }
   campaign = c;
   setOverviewVisible(Boolean(c));
   const entered = d.signedIn && c?.entries > 0;
   // V1.9: entry and waitlist logic is unchanged. `accepting` alone opens entry, as before; the
   // server does not close entry or the waitlist on `paused`, so the page must not either.
   const open = c?.accepting === true;
   $('giveaway-status').textContent = entered ? 'Your entry is confirmed' : open ? 'Campaign open' :
     d.paused ? 'Giveaway paused' : !c ? 'No active giveaway' :
     !d.enabled ? 'Entries are closed' : 'Entry is currently closed';
   if (c) {
     $('giveaway-prize').textContent = money(c.prizeCents);
     $('prize-description').textContent = [c.prize?.title,c.prize?.description].filter(Boolean).join(' · ');
     $('giveaway-goal').textContent = format(c.target)+' participant goal';
     $('participants').textContent = format(c.participants);
     $('remaining').textContent = format(Math.max(0,c.target-c.participants))+' participants remaining';
     $('progress').max = c.target;
     $('progress').value = c.participants;
     $('valid-entries').textContent = format(c.validEntries)+' valid entries';
     $('entry-count').textContent = d.signedIn ? (c.entries ?? 0)+' / 1' : '—';
     $('dates').textContent = 'Opens '+date(c.startsAt)+' · Review '+date(c.reviewAt)+' · Final deadline '+date(c.deadline);
   }
   $('rules-text').textContent = c?.rulesText ?? 'Official Rules are pending legal and owner approval. No drawing is open.';
   $('signin').hidden = d.signedIn;
   $('signin').textContent = c ? 'Log in with Google to participate' : 'Log in for the free waitlist';
   $('entries-login').hidden = d.signedIn;
   $('entry-form').hidden = !d.signedIn || !open || entered;
   registration(Boolean(c?.canReturn));
   $('entry-email').textContent = d.verifiedEmail ? 'Verified email: '+d.verifiedEmail : '';
   if(d.profile){$('entry-state').value=d.profile.state;$('entry-directory').checked=d.profile.anonymousDirectory;$('entry-email-notices').checked=d.profile.emailNotices;$('pref-directory').checked=d.profile.anonymousDirectory;$('pref-email').checked=d.profile.emailNotices;}
   stateStatus();
   $('wait-section').hidden = $('wait-form').hidden = !d.signedIn || !!campaign || d.waitlisted;
   $('wait-count').textContent = campaign ? '' : d.waitlisted ? 'You’re on the waitlist. This records interest only.' :
      (whole(d.waitlist) ? format(d.waitlist)+' expressions of interest.' : 'Waitlist count unavailable.')+
      ' Joining the waitlist does not enter a drawing.';
   $('profile-summary').textContent=d.signedIn?(d.profile?'Registered · '+d.profile.state+', United States':'No sweepstakes profile yet.'):'Sign in to view your own participation.';$('preferences-form').hidden=!d.profile;
   const entries=$('my-entry-list');entries.replaceChildren();for(const item of d.myEntries||[])line(entries,item.title+' · '+date(item.enteredAt)+' · '+(item.eligible?'Eligible entry':'Excluded')+' · Confirmation '+item.confirmationId);if(!entries.children.length)line(entries,'No entries to display.');
   const history=$('history'),winners=$('winner-history');history.replaceChildren();winners.replaceChildren();for(const item of d.history||[]){const card=document.createElement('article');card.id='history-'+item.campaignId;line(card,item.title+' · '+money(item.prizeCents)+' · '+item.status);line(card,'Campaign '+item.campaignId+' · Opened '+date(item.startsAt)+' · Closed '+date(item.closedAt)+' · Drawn '+date(item.drawnAt));line(card,item.participants+' eligible participants · '+item.validEntries+' entries · Rules '+item.rulesVersion);const detail=document.createElement('details'),summary=document.createElement('summary'),rules=document.createElement('pre');summary.textContent='Official Rules '+item.rulesVersion;rules.textContent=item.rulesText;detail.append(summary,rules);card.append(detail);history.append(card);if(item.winner)line(winners,item.winner+' · '+money(item.prizeCents)+' · '+date(item.drawnAt)+' · '+item.claimStatus+' · '+item.fulfillmentStatus);}
   if(!history.children.length)line(history,'No published drawings.');if(!winners.children.length)line(winners,'No published winners.');
   const notices=$('notifications');notices.replaceChildren();for(const n of d.notices||[]){const p=line(notices,(n.readAt?'Read':'Unread')+' · '+({entry:'Entry confirmed',winner:'Winner alert',claim:'Claim submitted',deadline:'Claim deadline approaching',fulfilled:'Fulfillment updated'}[n.kind]||n.kind)+' · '+date(n.createdAt));if(!n.readAt)button(p,'Mark read',()=>submit({action:'read_notice',noticeId:n.id}));}
   $('wins').replaceChildren();for(const w of d.wins||[]){const p=line($('wins'),w.prizeTitle+' · '+w.claimStatus+' · Claim deadline '+date(w.claimDeadline));if(w.tracking)line(p,w.carrier+' · '+w.tracking+' · Shipped '+date(w.shippedAt));if(w.claimStatus==='pending'){button(p,'Claim prize',()=>showWinner(w));if(!opened.has(w.campaignId)){opened.add(w.campaignId);showWinner(w);}}}
   void directory();
  } catch { unavailable(); }
 }
 window.addEventListener('pageshow',event => { if (event.persisted) void load(); });
 window.addEventListener('pagehide',unavailable);
 async function submit(data,output=$('form-result')){if(busy)return;busy=true;output.textContent='Submitting…';try{const r=await fetch(api,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const d=await r.json();output.textContent=d.ok?(d.confirmationId?'Entry confirmed · '+d.confirmationId:'Saved.'):d.error||'Not available';await load();return d.ok;}catch{output.textContent='Connection unavailable. Please retry.';}finally{busy=false;}}
 $('edit-registration').onclick=()=>registration(false);
 $('entry-form').addEventListener('submit',e=>{e.preventDefault();if(!campaign)return;requestId??=crypto.randomUUID();void submit({action:'enter',campaignId:campaign.id,requestId,fingerprint:campaign.fingerprint,mode:returning?'returning':'register',networkDisclosureAccepted:$('network-disclosure').checked,...(!returning?{country:'US',state:$('entry-state').value,ageConfirmed:$('entry-age').checked,rulesAccepted:$('entry-rules').checked,privacyAccepted:$('entry-privacy').checked,anonymousDirectory:$('entry-directory').checked,emailNotices:$('entry-email-notices').checked}:{})});});
 $('wait-form').addEventListener('submit',e=>{e.preventDefault();void submit({action:'wait',state:$('wait-state').value,ageConfirmed:$('wait-age').checked,consent:$('wait-consent').checked});});
 $('preferences-form').addEventListener('submit',e=>{e.preventDefault();void submit({action:'preferences',anonymousDirectory:$('pref-directory').checked,emailNotices:$('pref-email').checked,smsOptOut:true});});
 $('claim-form').addEventListener('submit',async e=>{e.preventDefault();if(!selected)return;const values=Object.fromEntries(new FormData(e.currentTarget));const data={action:'claim',campaignId:selected.campaignId};if(selected.shippingRequired)data.shipping={...values,confirmed:values.confirmed==='on',state:'VA',country:'US'};if(await submit(data,$('claim-result'))){$('claim-form').reset();$('winner-dialog').close();}});
 $('winner-rules').onclick=()=>{ $('winner-dialog').close();openDialog('drawings');const card=$('history-'+selected?.campaignId);card?.querySelector('details')?.setAttribute('open','');card?.scrollIntoView({block:'nearest'});};$('directory-prev').onclick=()=>{page=Math.max(0,page-1);void directory();};$('directory-next').onclick=()=>{page++;void directory();};
 void load();
}else if(broker&&$('ecosystem-winner-alert')){
 async function winnerAlert(){try{const d=await read('community/giveaway');const show=d?.available===true&&d.signedIn===true&&d.wins?.some(x=>x.claimStatus==='pending');for(const id of ['account-winner-alert','ecosystem-winner-alert'])$(id).hidden=!show;}catch{for(const id of ['account-winner-alert','ecosystem-winner-alert'])$(id).hidden=true;}}
 void winnerAlert();window.addEventListener('focus',winnerAlert);$('login-open')?.addEventListener('click',winnerAlert);
}

// Move the existing account read into the shared shell. No new account fields.
const login = $('login-dialog');
const opener = $('login-open');
if (login && opener && (!opener.href || opener.origin === location.origin)) {
  const hub = $('universe');
  let pending, generation = 0;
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
    const note = hub?.querySelector('.progress-note');
    if (note) note.textContent = signedIn ? 'You’re logged in. Launch to continue with your account.' :
      'Play as a guest. Log in to save your ship.';
    for (const link of document.querySelectorAll('[data-play],.abyss .launch,#preview-action [data-abyss],.faction-pledge')) {
      link.dataset.guestHref ||= link.href;
      link.href = signedIn ? new URL('/api/sheet/login',link.dataset.guestHref).href : link.dataset.guestHref;
    }
  }
  // Opening the dialog always asks, also from the entrance while the hub is still hidden.
  function refreshAccount(asked) {
    if ((hub?.hidden && asked !== true) || document.hidden || pending) return;
    const version = ++generation;
    pending = read('auth/sheet/status').then(data => {
      if (version !== generation) return;
      if (typeof data?.signedIn !== 'boolean' ||
          (data.displayName != null && (typeof data.displayName !== 'string' || data.displayName.length > 100)) ||
          (data.pointsBalance != null && !whole(data.pointsBalance))) throw Error();
      renderAccount(data);
    }).catch(() => {
      if (version === generation) renderAccount(null,true);
    }).finally(() => { if (version === generation) pending = null; });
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
  window.addEventListener('pagehide',() => {
    generation++;
    pending = null;
    renderAccount(null);
    $('account-status').textContent = 'Checking your account…';
  });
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

// SITE_CONTRACT §7. Scores and attendance are independent. Never rank on the client.
function validBoard(data) {
  if (!data || !Array.isArray(data.awards) || data.awards.length !== 3) return false;
  const {me, awards} = data;
  if (me !== null && (!me || !whole(me.days) || !whole(me.score) ||
      !(me.days ? positive(me.dayRank) : me.dayRank === null) ||
      !(me.score ? positive(me.scoreRank) : me.scoreRank === null))) return false;
  if (!awards.every((a,i) => a?.days === [1,3,7][i] && typeof a.name === 'string' && a.name.trim() &&
      a.earned === Boolean(me && me.days >= a.days))) return false;
  return [data.days, data.scores].every(rows => Array.isArray(rows) && rows.length <= 10 &&
    rows.every((r,i) => positive(r?.value) && typeof r.pilot === 'string' && r.pilot.trim().length > 0 &&
      r.pilot.length <= 96 && !/[@<>]|google\s*:|^\d+$/iu.test(r.pilot) &&
      typeof r.mine === 'boolean' && (!r.mine || me) && (!i || r.value <= rows[i-1].value) &&
      r.rank === (i ? rows[i-1].rank + Number(r.value !== rows[i-1].value) : 1)));
}
function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}
// A pilot's initial in a small disc: a face for the row without asking for a picture.
function avatar(name) {
  const node = element('span', (Array.from(name.trim())[0] || '?').toUpperCase());
  node.className = 'avatar';
  node.setAttribute('aria-hidden','true');
  return node;
}
function place(rows, row) {
  const tie = rows.some(other => row !== other && row.rank === other.rank);
  return (tie ? 'Tie ' : '') + row.rank;
}
// One board: the visitor's own line, a podium for the first three, then the rest with bars.
// Ranks are the server's; nothing is sorted, ranked or filled in here.
function renderRanks(key, rows, me, rank, value) {
  const root = $(key+'-board');
  const unit = key === 'days' ? 'Days' : 'Score';
  if (me) {
    const summary = line(root,rank ? 'Your rank #'+format(rank)+' · '+unit+' '+format(value) : 'You’re unranked');
    summary.className = 'mine';
  }
  if (!rows.length) return line(root, key === 'days' ? 'No activity days yet.' : 'No finished scores yet.');
  const top = rows[0].value;
  const podium = element('ol');
  podium.className = 'podium';
  podium.setAttribute('aria-label','Top three');
  const rest = element('ol');
  rest.className = 'rank-list';
  rest.setAttribute('aria-label','Places four to ten');
  rows.forEach((row,i) => {
    const item = element('li');
    if (row.mine) item.classList.add('mine');
    const label = place(rows,row);
    const medal = element('span',label);
    medal.className = 'rank';
    const name = element('span');
    name.className = 'who';
    name.append(element('bdi',row.pilot));
    // Its own line: a long name keeps its width and the marker is never clipped.
    if (row.mine) name.append(element('em','(you)'));
    const score = element('b',format(row.value));
    score.setAttribute('aria-label',unit+' '+format(row.value));
    if (i < 3) {
      item.dataset.medal = String(Math.min(row.rank,4));
      item.append(medal,avatar(row.pilot),name,score);
      podium.append(item);
    } else {
      const bar = element('i');
      bar.className = 'bar';
      bar.setAttribute('aria-hidden','true');
      bar.style.setProperty('--fill',Math.max(4,Math.round(100*row.value/top))+'%');
      item.append(medal,avatar(row.pilot),name,score,bar);
      rest.append(item);
    }
  });
  root.append(podium);
  if (rest.children.length) root.append(rest);
}

function typeLabel(n) {
  if (n > 39) return 'Type ' + n;
  return 'Type ' + 'X'.repeat(Math.floor(n/10)) +
    ['','I','II','III','IV','V','VI','VII','VIII','IX'][n%10];
}
const sides = ['concord','dominion'];
function validPilots(rows) {
  return rows === undefined || (Array.isArray(rows) && rows.length <= 10 &&
    rows.every((r,i) => positive(r?.value) && sides.includes(r.faction) &&
      typeof r.pilot === 'string' && r.pilot.trim().length > 0 && r.pilot.length <= 96 &&
      !/[@<>]|google\s*:|^\d+$/iu.test(r.pilot) && (!i || r.value <= rows[i-1].value) &&
      r.rank === (i && r.value === rows[i-1].value ? rows[i-1].rank : i+1)));
}
function renderFactions(data) {
  const rows = data?.standings;
  if (data?.rules !== 1 || !Array.isArray(rows) || rows.length !== 2 ||
      !Array.isArray(data.factions) || data.factions.length !== 2 ||
      !rows.every(r => r?.rules === 1 && whole(r.total) && positive(r.level) &&
        whole(r.levelInto) && positive(r.levelNeed) && r.levelInto < r.levelNeed &&
        r.nextTypeLevel === 5*(1+Math.floor(r.level/5)) &&
        sides.includes(r.id) && typeof r.name === 'string' && r.name.trim() &&
        data.factions.some(f => f.id === r.id && f.name === r.name)) ||
      rows[0].id === rows[1].id || rows[0].total < rows[1].total || rows[0].rank !== 1 ||
      rows[1].rank !== (rows[0].total === rows[1].total ? 1 : 2) || !validPilots(data.pilots)) throw Error();
  const tie = rows[1].rank === 1;
  const sum = rows[0].total + rows[1].total;
  $('faction-state').textContent = !sum ? 'No boss crystals deposited yet. The first deposit takes the lead.' :
    tie ? 'Level at '+format(rows[0].total)+' FXP each · Lifetime faction XP from deposited boss crystals' :
    rows[0].name+' leads by '+format(rows[0].total-rows[1].total)+' FXP · Lifetime faction XP from deposited boss crystals';
  // The Concord is always on the left, whoever leads: the bar is a front line, not a ranking.
  const left = rows.find(r => r.id === 'concord'), right = rows.find(r => r.id === 'dominion');
  const share = sum ? Math.round(100*left.total/sum) : 50;
  const war = $('faction-war');
  const front = element('i');
  front.style.setProperty('--share',Math.min(94,Math.max(6,share))+'%');
  war.replaceChildren(front,element('span',left.name+' '+share+'%'),element('span',(100-share)+'% '+right.name));
  war.hidden = false;
  war.setAttribute('role','img');
  war.setAttribute('aria-label',left.name+' '+share+' percent, '+right.name+' '+(100-share)+' percent of all faction XP');
  for (const row of rows) {
    const card = element('article');
    card.dataset.faction = row.id;
    const type = Math.floor(row.level/5);
    const head = element('div');
    head.className = 'faction-head';
    const crest = element('span');
    crest.className = 'crest';
    crest.setAttribute('aria-hidden','true');
    head.append(crest,element('h4',(tie ? '' : '#'+row.rank+' · ') + row.name));
    card.append(head,element('strong',format(row.total)+' FXP'));
    const creed = data.factions.find(f => f.id === row.id)?.creed;
    if (typeof creed === 'string' && creed.trim()) line(card,creed).className = 'creed';
    line(card,'Level '+row.level+(type ? ' · '+typeLabel(type) : '')+' · '+typeLabel(type+1)+' at level '+row.nextTypeLevel);
    const bar = element('progress');
    bar.max = row.levelNeed;
    bar.value = row.levelInto;
    bar.setAttribute('aria-label',row.name+' progress to level '+(row.level+1));
    card.append(bar,element('small',format(row.levelInto)+' / '+format(row.levelNeed)+' FXP this level'));
    $('faction-rows').append(card);
  }
  const pilots = data.pilots || [];
  $('faction-pilots-title').hidden = !pilots.length;
  if (pilots.length) {
    const list = element('ol');
    list.className = 'rank-list';
    list.setAttribute('aria-label','Top faction contributors');
    const top = pilots[0].value;
    for (const row of pilots) {
      const item = element('li');
      item.dataset.faction = row.faction;
      const medal = element('span',place(pilots,row));
      medal.className = 'rank';
      const name = element('span');
      name.className = 'who';
      name.append(element('bdi',row.pilot),element('small',data.factions.find(f => f.id === row.faction).name));
      const bar = element('i');
      bar.className = 'bar';
      bar.setAttribute('aria-hidden','true');
      bar.style.setProperty('--fill',Math.max(4,Math.round(100*row.value/top))+'%');
      item.append(medal,avatar(row.pilot),name,element('b',format(row.value)+' FXP'),bar);
      list.append(item);
    }
    $('faction-pilots').append(list);
  }
}

// One board at a time on a phone; all of them side by side where there is room.
const boardTabs = [...document.querySelectorAll('.board-tabs button')];
function showBoard(key) {
  const boards = document.querySelector('.leaderboards[data-show]');
  if (!boards || !boardTabs.some(tab => tab.dataset.board === key && !tab.hidden)) return;
  boards.dataset.show = key;
  for (const tab of boardTabs) tab.setAttribute('aria-pressed',String(tab.dataset.board === key));
}
for (const tab of boardTabs) tab.addEventListener('click',() => showBoard(tab.dataset.board));
function factionTab(open) {
  const tab = boardTabs.find(item => item.dataset.board === 'factions');
  if (!tab) return;
  tab.hidden = !open;
  if (!open && tab.getAttribute('aria-pressed') === 'true') showBoard('scores');
}

// Refresh on return without letting a previous session's delayed result win.
function watchPanel(panel, reset, load) {
  if (!panel) return;
  let version = 0, active = false;
  function clear() {
    version++;
    active = false;
    reset();
  }
  function refresh() {
    if (panel.hidden || document.hidden) return clear();
    if (active) return;
    active = true;
    const request = ++version;
    load(() => request === version);
  }
  new MutationObserver(refresh).observe(panel,{attributes:true, attributeFilter:['hidden']});
  window.addEventListener('pagehide',clear);
  window.addEventListener('pageshow',refresh);
  document.addEventListener('visibilitychange',refresh);
  refresh();
}
watchPanel($('universe'), () => {
  $('board-state').textContent = 'Loading standings…';
  $('days-board').replaceChildren();
  $('scores-board').replaceChildren();
  $('factions').hidden = true;
  $('faction-rows').replaceChildren();
  $('faction-pilots').replaceChildren();
  $('faction-pilots-title').hidden = true;
  $('faction-war').hidden = true;
  factionTab(false);
}, current => {
  read('community/leaderboard').then(data => {
    if (!current()) return;
    if (!validBoard(data)) throw Error();
    const {days,scores,me} = data;
    $('board-state').textContent = days.length || scores.length ? 'Top 10 players per board · Ties share a rank.' : 'No standings yet';
    renderRanks('days',days,me,me?.dayRank,me?.days);
    renderRanks('scores',scores,me,me?.scoreRank,me?.score);
  }).catch(() => {
    if (current()) $('board-state').textContent = 'Standings unavailable. Try again later.';
  });
  read('auth/sheet/abyss-factions','omit').then(data => {
    if (!current()) return;
    renderFactions(data);
    $('factions').hidden = false;
    factionTab(true);
  }).catch(error => {
    // Off is a 404 the browser cannot read across origins, so any failure looks the same:
    // show nothing about factions unless the feed answered.
    if (current()) {
      $('factions').hidden = true;
      $('faction-rows').replaceChildren();
      $('faction-pilots').replaceChildren();
      factionTab(false);
    }
  });
});

watchPanel($('exchange'), () => {
  $('badge-state').textContent = 'Loading badges…';
  document.querySelector('.award-grid').replaceChildren();
}, async current => {
  const status = $('badge-state');
  try {
    const data = await read('community/leaderboard');
    if (!current()) return;
    if (!validBoard(data)) throw Error();
    const {me, awards} = data;
    const next = awards.find(award => !award.earned);
    status.textContent = !me ? 'Log in to see your progress.' : !next ? 'All three badges unlocked.' :
      'Next badge · '+next.name+' · '+format(me.days)+' of '+next.days+' activity '+(next.days === 1 ? 'day' : 'days');
    for (const award of awards) {
      const card = element('article');
      const medal = element('span',award.days);
      medal.setAttribute('aria-hidden','true');
      card.append(medal,element('h3',award.name));
      if (award.earned) card.className = 'earned';
      const goal = award.days + (award.days === 1 ? ' day' : ' days');
      line(card,award.earned ? 'Unlocked · '+goal : me ? me.days+' / '+goal : goal);
      if (me) {
        const bar = element('progress');
        bar.max = award.days;
        bar.value = Math.min(me.days,award.days);
        bar.setAttribute('aria-label',award.name+' activity days');
        card.append(bar);
      }
      document.querySelector('.award-grid').append(card);
    }
  } catch {
    if (current()) status.textContent = 'Badges and progress unavailable. Try again later.';
  }
});

function validEntry(item) {
  return typeof item?.title === 'string' && item.title.trim() &&
    typeof item.confirmationId === 'string' && item.confirmationId.trim() &&
    typeof item.enteredAt === 'string' && Number.isFinite(Date.parse(item.enteredAt)) &&
    typeof item.eligible === 'boolean';
}
watchPanel($('entries-status')?.closest('[role=tabpanel]'), () => {
  $('entry-history').replaceChildren();
  $('entries-status').textContent = 'Loading your entries…';
}, async current => {
  const status = $('entries-status');
  try {
    const data = await read('community/giveaway');
    if (!current()) return;
    if (data?.available !== true || typeof data.signedIn !== 'boolean') throw Error();
    if (!data.signedIn) {
      status.textContent = 'Log in to see your entries. Signing in alone does not enter you.';
      const link = element('a','Log in with Google');
      link.href = broker+'api/auth/google?return=rewards';
      link.className = 'badge-link';
      $('entry-history').append(link);
      return;
    }
    if (!Array.isArray(data.myEntries) || !data.myEntries.every(validEntry)) throw Error();
    status.textContent = data.myEntries.length ? 'Only you can see these confirmations.' : 'No giveaway entries yet.';
    for (const entry of data.myEntries) {
      const card = element('article');
      card.append(element('h3',entry.title));
      line(card,(entry.eligible ? 'Eligible entry' : 'Excluded') + ' · ' + date(entry.enteredAt));
      line(card,'Confirmation '+entry.confirmationId);
      $('entry-history').append(card);
    }
  } catch {
    if (current()) status.textContent = 'Entry history unavailable. Try again later.';
  }
});
