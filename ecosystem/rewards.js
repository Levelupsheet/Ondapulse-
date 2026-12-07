const $=id=>document.getElementById(id);
const broker=document.body.dataset.broker;
const api=broker+'api/auth/sheet/rewards';
let catalog=null,busy=false,pending=null,lastAction=null;
try{pending=JSON.parse(sessionStorage.getItem('sheet-pending-reward')||'null');}catch{}
function showShip(preview,ship,label){
 const img=document.createElement('img');img.alt='';img.src=document.body.dataset.abyss+'Sprites/playerShip'+ship.shipNum+'_'+ship.color+(ship.shipNum===1&&ship.color==='green'?'.jpg':'.png');
 const text=document.createElement('span');text.textContent=label;preview.replaceChildren(img,text);
}
function rememberPending(value){pending=value;try{if(value)sessionStorage.setItem('sheet-pending-reward',JSON.stringify(value));else sessionStorage.removeItem('sheet-pending-reward');}catch{}}
const fmt=n=>Number.isSafeInteger(n)&&n>=0?n.toLocaleString()+' SP':'— SP';
const buttons=['buy-respin','buy-bank','buy-alpha','buy-ticket','free-ticket'];
function render(){
 const balance=catalog?.balance;
 $('recover-reward').hidden=!pending;$('recover-reward').disabled=busy||!catalog;
 $('wallet-balance').textContent=fmt(balance);
 $('earned-balance').textContent=Number.isSafeInteger(catalog?.earned)?'Earned: '+fmt(catalog.earned):'';
 $('ship-status').textContent=catalog?catalog.ownedShipCount+' / 3 ships in hangar':'';
 $('buy-respin').disabled=busy||!catalog?.respinEnabled||balance<500;
 const bank=$('bank'),selected=bank.value;bank.replaceChildren(new Option('Select published bank',''));
 for(const item of catalog?.banks||[]){const unlocked=catalog.unlockedBanks?.includes(item.key);bank.append(new Option(item.label+' · '+item.questionCount+' questions'+(unlocked?' · Unlocked':''),item.key));}
 if([...bank.options].some(o=>o.value===selected))bank.value=selected;
 bank.disabled=busy||!catalog?.banks?.length;
 $('bank-price').textContent=fmt(catalog?.bankCost??3000);
 $('buy-bank').disabled=busy||!catalog?.bankEnabled||!bank.value||catalog.unlockedBanks?.includes(bank.value)||balance<catalog?.bankCost;
 $('buy-bank').textContent=catalog?.unlockedBanks?.includes(bank.value)?'Already unlocked':'Unlock test bank';
 const pass=catalog?.alphaExpiresAt;
 $('alpha-price').textContent=fmt(catalog?.alphaCost??30);
 $('buy-alpha').disabled=busy||!catalog?.alphaEnabled||!!pass||balance<catalog?.alphaCost;
 $('buy-alpha').textContent=pass?'Unlocked':catalog?.alphaEnabled?'Redeem pass':'Unavailable';
 $('open-research').hidden=!pass;
 $('alpha-status').textContent=pass?'Expires '+new Date(pass).toLocaleString():catalog?.alphaEnabled?'Available':'Research launch pending';
 const campaign=catalog?.campaign;
 $('campaign-title').textContent=campaign?campaign.title:'No approved campaign is open. Ticket redemption is unavailable.';
 $('campaign-rules').hidden=!campaign;$('rules-label').hidden=!campaign;
 if(campaign&&/^https:\/\//.test(campaign.rulesUrl))$('campaign-rules').href=campaign.rulesUrl;
 $('ticket-price').textContent=campaign?fmt(campaign.cost):'1,000 SP';
 $('buy-ticket').disabled=busy||!campaign||campaign.entered||!$('accept-rules').checked||catalog.earned<campaign.cost;
 $('free-ticket').disabled=busy||!campaign||campaign.entered||!$('accept-rules').checked;
 $('ticket-status').textContent=campaign?.entered?'Ticket already applied to this campaign.':'';
}
async function refresh(){
 try{const r=await fetch(api,{credentials:'include',cache:'no-store'});if(r.status===401){catalog=null;$('reward-signin').hidden=false;$('reward-status').textContent='Sign in to redeem points.';render();return;}if(!r.ok)throw Error('Rewards service unavailable');catalog=await r.json();$('reward-signin').hidden=true;$('reward-status').textContent='Your shared wallet is connected.';render();}
 catch(e){catalog=null;$('reward-status').textContent='Rewards service unavailable. Please retry later.';render();}
}
function ask(action,selection,title,cost){
 if(busy)return;
 $('confirm-purchase').hidden=false;$('confirm-reward').querySelector('form button').textContent='Cancel';
 if(pending&&(pending.action!==action||pending.selection!==selection)){$('reward-status').textContent='A previous redemption may still be pending. Retry that same reward before beginning another.';return;}
 lastAction={action,selection,title,cost};$('confirm-title').textContent=title;$('confirm-description').textContent=cost===0?'Submit a free entry?':'Spend '+fmt(cost)+' from your shared balance?';
 const needs=action==='respin'&&catalog?.ownedShipCount===3&&!pending; const select=$('replacement-ship');select.replaceChildren(new Option('Select ship',''));(catalog?.ownedShips||[]).forEach((s,i)=>select.append(new Option('#'+s.shipNum+' · '+s.color,String(i))));$('replacement-label').hidden=!needs;$('confirm-purchase').disabled=needs;$('roll-preview').hidden=true;if(needs)$('confirm-description').textContent='Hangar full. Select a ship to permanently replace. Spend 500 SP only on a successful roll.';
 $('confirm-reward').showModal();
}
$('replacement-ship').addEventListener('change',()=>{$('confirm-purchase').disabled=$('replacement-ship').value==='';});
$('confirm-reward').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
$('bank').addEventListener('change',render);$('accept-rules').addEventListener('change',render);
$('buy-respin').addEventListener('click',()=>ask('respin','','Unlock another ship',500));
$('buy-bank').addEventListener('click',()=>ask('cheat',$('bank').value,'Unlock '+($('bank').selectedOptions[0]?.textContent||'test bank'),catalog.bankCost));
$('buy-alpha').addEventListener('click',()=>ask('alpha','','24-hour research pass',catalog.alphaCost));
$('buy-ticket').addEventListener('click',()=>ask('ticket',catalog.campaign.id,'Sweepstakes ticket',catalog.campaign.cost));
$('free-ticket').addEventListener('click',()=>ask('free_ticket',catalog.campaign.id,'Sweepstakes free entry',0));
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
  $('receipt').textContent=title+' applied.'+(result.ship?' Ship #'+result.ship.shipNum+' · '+result.ship.color+'.':'')+(result.ticket?' Ticket '+result.ticket+'.':'')+' Balance: '+fmt(result.balance);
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

