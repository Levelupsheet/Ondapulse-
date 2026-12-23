const $=id=>document.getElementById(id);
const broker=document.body.dataset.broker;
const api=broker+'api/auth/sheet/rewards';
let catalog=null,busy=false,pending=null,lastAction=null;
try{pending=JSON.parse(sessionStorage.getItem('sheet-pending-reward')||'null');if(['ticket','free_ticket'].includes(pending?.action))pending=null;}catch{}
function showShip(preview,ship,label){
 const img=document.createElement('img');img.alt='';img.src=document.body.dataset.abyss+'Sprites/playerShip'+ship.shipNum+'_'+ship.color+(ship.shipNum===1&&ship.color==='green'?'.jpg':'.png');
 const text=document.createElement('span');text.textContent=label;preview.replaceChildren(img,text);
}
function rememberPending(value){pending=value;try{if(value)sessionStorage.setItem('sheet-pending-reward',JSON.stringify(value));else sessionStorage.removeItem('sheet-pending-reward');}catch{}}
const fmt=n=>Number.isSafeInteger(n)&&n>=0?n.toLocaleString()+' SP':'— SP';
function render(){
 const balance=catalog?.balance;
 $('recover-reward').hidden=!pending;$('recover-reward').disabled=busy||!catalog;
 $('wallet-balance').textContent=fmt(balance);
 $('earned-balance').textContent=Number.isSafeInteger(catalog?.earned)?'Earned: '+fmt(catalog.earned):'';
 $('ship-status').textContent=catalog?catalog.ownedShipCount+' / 3 ships in hangar':'';
 $('buy-respin').disabled=busy||!catalog?.respinEnabled||catalog.respinPrice!==50||balance<50;
 const pass=catalog?.alphaExpiresAt;
 $('alpha-price').textContent=fmt(catalog?.alphaCost??30);
 $('buy-alpha').disabled=busy||!catalog?.alphaEnabled||!!pass||balance<catalog?.alphaCost;
 $('buy-alpha').textContent=pass?'Unlocked':catalog?.alphaEnabled?'Redeem pass':'Unavailable';
 $('open-research').hidden=!pass;
 $('alpha-status').textContent=pass?'Expires '+new Date(pass).toLocaleString():catalog?.alphaEnabled?'Available':'Research launch pending';

}
async function refresh(){
 try{const r=await fetch(api,{credentials:'include',cache:'no-store'});if(r.status===401){catalog=null;$('reward-signin').hidden=false;$('reward-status').textContent='Sign in to redeem points.';render();return;}if(!r.ok)throw Error('Rewards service unavailable');catalog=await r.json();$('reward-signin').hidden=true;$('reward-status').textContent='Your shared wallet is connected.';render();}
 catch(e){catalog=null;$('reward-signin').hidden=!broker;$('reward-status').textContent='Rewards service unavailable. Please retry later.';render();}
}
function ask(action,selection,title,cost){
 if(busy)return;
 $('confirm-purchase').hidden=false;$('confirm-reward').querySelector('form button').textContent='Cancel';
 if(pending&&(pending.action!==action||pending.selection!==selection)){$('reward-status').textContent='A previous redemption may still be pending. Retry that same reward before beginning another.';return;}
 lastAction={action,selection,title,cost};$('confirm-title').textContent=title;$('confirm-description').textContent=cost===0?'Submit a free entry?':'Spend '+fmt(cost)+' from your shared balance?';
 const needs=action==='respin'&&catalog?.ownedShipCount===3&&!pending; const select=$('replacement-ship');select.replaceChildren(new Option('Select ship',''));(catalog?.ownedShips||[]).forEach((s,i)=>select.append(new Option('#'+s.shipNum+' · '+s.color,String(i))));$('replacement-label').hidden=!needs;$('confirm-purchase').disabled=needs;$('roll-preview').hidden=true;if(needs)$('confirm-description').textContent='Hangar full. Select a ship to permanently replace. Spend 50 SP only on a successful roll.';
 $('confirm-reward').showModal();
}
$('replacement-ship').addEventListener('change',()=>{$('confirm-purchase').disabled=$('replacement-ship').value==='';});
$('confirm-reward').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
$('buy-respin').addEventListener('click',()=>ask('respin','','Boosted ship roll',50));
$('buy-alpha').addEventListener('click',()=>ask('alpha','','24-hour research pass',catalog.alphaCost));
$('confirm-purchase').addEventListener('click',async()=>{
 if(busy||!lastAction)return;
 const {action,selection,title}=lastAction;
 if(!pending)rememberPending({action,selection,requestId:crypto.randomUUID(),...(!$('replacement-label').hidden?{removeShip:catalog.ownedShips[Number($('replacement-ship').value)]}:{}),...(['ticket','free_ticket'].includes(action)?{acceptedRules:true}:{})});
 busy=true;$('confirm-purchase').disabled=true;$('confirm-reward').querySelector('form button').disabled=true;render();
 const rolling=action==='respin';const preview=$('roll-preview');let rollTimer;const began=performance.now();if(rolling){preview.hidden=false;preview.className='rolling';preview.textContent='◈ Rolling ship…';let i=0;if(!matchMedia('(prefers-reduced-motion: reduce)').matches)rollTimer=setInterval(()=>{const color=['red','green','blue','orange','purple'][i%5];showShip(preview,{shipNum:1+i%3,color},'Rolling…');i++;},130);}
 try{
  const response=await fetch(api,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify(pending)});
  const result=await response.json();
  if(!response.ok){if(response.status<500)rememberPending(null);throw Error(result.error||'Redemption failed');}
  if(rolling){await new Promise(r=>setTimeout(r,Math.max(0,1100-(performance.now()-began))));clearInterval(rollTimer);preview.className='';showShip(preview,result.ship,'Ship #'+result.ship.shipNum+' · '+({red:'Common',green:'Uncommon',blue:'Rare',orange:'Epic',purple:'SHEET'}[result.ship.color]));}
  $('receipt').closest('details').open=true;$('receipt').textContent=title+' applied.'+(result.ship?' Ship #'+result.ship.shipNum+' · '+result.ship.color+'.':'')+(result.ticket?' Ticket '+result.ticket+'.':'')+' Balance: '+fmt(result.balance);
  rememberPending(null);if(rolling){$('confirm-title').textContent='Ship unlocked';$('confirm-description').textContent='Your new ship is saved to your hangar.';$('replacement-label').hidden=true;$('confirm-purchase').hidden=true;$('confirm-reward').querySelector('form button').textContent='Done';}else $('confirm-reward').close();await refresh();
 }catch(e){$('confirm-reward').close();$('reward-status').textContent=e.message||'Connection interrupted. Retry the same reward.';}
 finally{clearInterval(rollTimer);busy=false;$('confirm-reward').querySelector('form button').disabled=false;$('confirm-purchase').disabled=false;render();}
});
$('recover-reward').addEventListener('click',()=>{if(!pending)return;$('replacement-label').hidden=true;$('confirm-purchase').hidden=false;$('roll-preview').hidden=true;lastAction={action:pending.action,selection:pending.selection,title:'Recover pending redemption',cost:0};$('confirm-title').textContent=lastAction.title;$('confirm-description').textContent='Retry the original request using its existing receipt ID. This does not initiate a second purchase.';$('confirm-reward').showModal();});
$('open-research').addEventListener('click',async()=>{
 const r=await fetch(api+'/research',{credentials:'include',cache:'no-store'});if(!r.ok){$('reward-status').textContent='Research pass unavailable.';return;}
 const data=await r.json(),out=$('research-content');out.replaceChildren();
 for(const item of data.briefs){const card=document.createElement('article'),h=document.createElement('h3'),p=document.createElement('pre');h.textContent=item.asset_id+' · '+new Date(item.generated_at).toLocaleString();p.textContent=JSON.stringify(item.brief,null,2);card.append(h,p);out.append(card);}
 $('research-results').hidden=false;$('research-results').scrollIntoView({behavior:'smooth'});
});
render();refresh();window.addEventListener('pageshow',refresh);


// Keep this independent from the wallet. A ledger outage must not hide the board.
if ($('leaderboard')) {
  const origin = document.body.dataset.broker;
  const filters = [...document.querySelectorAll('[data-mode]')];
  const descriptions = {
    days: 'Top 10 by signed-in days in the Universe and Abyss. Tied pilots share a rank.',
    scores: 'Top 10 by best server score in each pilot’s retained Abyss runs. Guest and practice scores are excluded.',
    factions: 'Faction levels and total verified experience from extracted boss crystals.'
  };
  let mode = 'days', pilots = null, factions = null, serial = 0;
  const loading = () => {
    $('board-table').hidden = true;
    $('board-retry').hidden = true;
    $('board-status').textContent = 'Loading standings…';
  };
  function medals(data) {
    const list = $('medals');
    list.replaceChildren();
    for (const [i,award] of data.awards.entries()) {
      const item = document.createElement('div');
      item.className = 'su-medal' + (award.earned ? ' is-earned' : '');
      const emblem = document.createElement('i');
      emblem.setAttribute('aria-hidden','true');
      emblem.textContent = ['✦','✧','✵'][i] || '✦';
      const title = document.createElement('strong');
      title.textContent = award.name;
      const state = document.createElement('small');
      state.textContent = (award.earned ? 'Earned · ' : '') + award.days + (award.days === 1 ? ' day' : ' days');
      item.append(emblem,title,state);
      list.append(item);
    }
    const next = data.awards.find(a => !a.earned);
    $('badge-status').textContent = !data.me ? 'Sign in with Google to start tracking your badges.' :
      next ? data.me.days + (data.me.days===1?' active day · ':' active days · ') + (next.days-data.me.days) + ' to go for ' + next.name + '.' :
      'All badges earned · ' + data.me.days + ' active days.';
  }
  function renderBoard() {
    const isTeam = mode === 'factions';
    const rows = isTeam ? factions : pilots[mode];
    const body = $('board-rows');
    body.replaceChildren();
    $('board-name').textContent = isTeam ? 'Faction' : 'Pilot';
    $('board-stat').textContent = isTeam ? 'FXP' : mode === 'days' ? 'Days' : 'Score';
    for(const row of rows) {
      const tr = document.createElement('tr');
      const values = [row.rank, isTeam ? row.name + ' · Level ' + row.level : row.pilot + (row.mine ? ' · You' : ''),
        (isTeam ? row.total : row.value).toLocaleString()];
      for(const value of values) {
        const td = document.createElement('td');
        td.textContent = value;
        tr.append(td);
      }
      if(row.mine)tr.className='su-you';
      body.append(tr);
    }
    $('board-table').hidden = !rows.length;
    const rank = isTeam ? null : mode==='days' ? pilots.me?.dayRank : pilots.me?.scoreRank;
    $('board-status').textContent = !rows.length ? 'No results yet.' : isTeam ? '' :
      (rank ? 'Your rank is ' + rank + '. ' : '') + 'Pilot numbers are anonymous and can change.';
  }
  async function read(path) {
    if(!origin)throw Error('Missing service');
    const response = await fetch(origin + path, {
      credentials: path.includes('factions') ? 'omit' : 'include', cache: 'no-store',
      signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(9000) : undefined
    });
    if(response.status === 404 && path.includes('factions'))return null;
    if(!response.ok)throw Error('Unavailable');
    return response.json();
  }
  async function select(next) {
    mode = next;
    const request = ++serial;
    const teams = next === 'factions';
    for (const button of filters)button.setAttribute('aria-pressed',String(button.dataset.mode===mode));
    $('board-description').textContent = descriptions[next];
    loading();
    try {
      if(teams && !factions){
        const data = await read('api/auth/sheet/abyss-factions');
        if(request !== serial)return;
        if(!data){$('board-status').textContent='Faction standings are not open yet.';return;}
        factions=data.standings;
      } else if(!teams && !pilots){
        const data=await read('api/community/leaderboard');
        if(!data || !Array.isArray(data.awards) || !Array.isArray(data.days) || !Array.isArray(data.scores))throw Error('Invalid board');
        medals(data);
        pilots = data;
      }
      if(request === serial)renderBoard();
    } catch {
      if(!teams && !pilots)$('badge-status').textContent='Pilot progress is temporarily unavailable.';
      if(request !== serial)return;
      $('board-status').textContent='Standings are temporarily unavailable.';
      $('board-retry').hidden=false;
    }
  }
  for(const button of filters)button.addEventListener('click',()=>select(button.dataset.mode));
  $('board-retry').addEventListener('click',()=>select(mode));
  window.addEventListener('pageshow',event=>{
    if(event.persisted){
      pilots=null;factions=null;$('medals').replaceChildren();
      $('badge-status').textContent='Checking pilot progress…';
      void select('days');
    }
  });
  void select('days');
}
