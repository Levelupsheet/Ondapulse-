import {expireAuthoritativeRuns} from './abyss-lifecycle.js';
import {randomInt} from 'node:crypto';
// Weights apply to rarity first. Owning two of the three frames in a tier
// should not silently reduce its odds. Redistribute only exhausted tiers.
export const FREE_WEIGHTS=Object.freeze({red:10,green:6,blue:3,orange:1,purple:1});
export const BOOST_WEIGHTS=Object.freeze({red:4,green:4,blue:6,orange:4,purple:3});
export const RESPIN_PRICE=50;
export const SHIP_LIMIT=3;
export const validReplacement=s=>s&&Object.keys(s).length===2&&Number.isInteger(s.shipNum)&&s.shipNum>=1&&s.shipNum<=3&&Object.hasOwn(FREE_WEIGHTS,s.color);
export function chooseUnowned(owned,draw=randomInt,weights=BOOST_WEIGHTS){
 const frames=new Map();
 const choices=[];
 for(const [color,weight] of Object.entries(weights)){
  const open=[1,2,3].filter(id=>!owned.some(ship=>ship.ship_number===id&&ship.color===color));
  if(!open.length)continue;
  frames.set(color,open);
  for(let i=0;i<weight;i++)choices.push(color);
 }
 if(!choices.length)return null;
 const color=choices[draw(choices.length)],available=frames.get(color);
 return {shipNum:available[draw(available.length)],color};
}
export function respinsEnabled(env,earn){return earn&&env.ABYSS_RESPINS_ENABLED==='1';}
// A short, secret-free name for why the SP ledger refused a roll. It is shown to the pilot
// beside the retry text so a stuck order can be diagnosed from the hangar, without the log.
const LEDGER_SAYS={'Invalid respin':'invalid-order','Conflicting respin':'conflicting-order','Insufficient SP':'insufficient-sp','Invalid receipt':'bad-receipt','Invalid identity':'not-a-google-account'};
export function ledgerReason(e){
 const code=String(e?.code||''),text=String(e?.message||'');
 if(code==='42883'||code==='3F000')return 'ledger-function-missing';
 if(code==='42501')return 'ledger-permission-denied';
 if(/^(08|57P|53)/.test(code)||/^(ECONN|ETIMEDOUT|ENOTFOUND|EPIPE)/.test(code)||/timeout|terminat/i.test(text))return 'ledger-unreachable';
 for(const [said,name] of Object.entries(LEDGER_SAYS))if(text.includes(said))return name;
 if(code==='P0001')return 'ledger-rejected';
 return /^[0-9A-Z]{5}$/.test(code)?'ledger-error-'+code:'ledger-error';
}
// Boosted rolls are sold only when the SP ledger can settle them: the function the server
// calls must exist and be open to the game's role. A ledger activated before migration 012
// has neither, and every order placed against it stays pending (W-26). A yes is kept for
// the life of the process; a no is asked again after a minute.
const probes=new WeakMap();
export async function respinsReady(ledger,now=Date.now()){
 if(!ledger)return {ready:false,why:'sp-ledger-off'};
 const seen=probes.get(ledger);
 if(seen&&(seen.ready||now-seen.at<60000))return seen;
 let next;
 try{
  const row=(await ledger.query("SELECT has_function_privilege(p.oid,'EXECUTE') AS ok FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='universe' AND p.proname='abyss_respin_v2' ORDER BY 1 DESC LIMIT 1")).rows[0];
  next={ready:row?.ok===true,why:!row?'ledger-function-missing':row.ok===true?'':'ledger-permission-denied',at:now};
 }catch(e){next={ready:false,why:ledgerReason(e),at:now};}
 if(!next.ready)console.error('Abyss boosted rolls closed:',next.why);
 probes.set(ledger,next);
 return next;
}
// The saved order, described without asking the ledger anything.
export async function waitingRespin(pool,subject,reason=''){
 const row=await pending(pool,subject);
 if(!row)return null;
 return {requestId:row.request_id,...(reason?{reason}:{}),...(row.remove_ship_number!=null?{removeShip:{shipNum:row.remove_ship_number,color:row.remove_color}}:{})};
}
const reply=(status,data)=>({status,data});
async function transaction(pool,work){
 const db=await pool.connect();
 try{await db.query('BEGIN');const result=await work(db);await db.query('COMMIT');return result;}
 catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}
async function lock(db,subject){
 return (await db.query('SELECT subject FROM sheet_identity_profiles WHERE subject=$1 FOR UPDATE',[subject])).rows[0];
}
async function owned(db,subject){
 return (await db.query('SELECT ship_number,color FROM sheet_abyss_owned_ships WHERE subject=$1 UNION SELECT ship_number,color FROM sheet_abyss_profiles WHERE subject=$1 ORDER BY ship_number,color',[subject])).rows;
}
async function pending(db,subject){
 return (await db.query("SELECT * FROM sheet_abyss_respin_orders WHERE subject=$1 AND status='pending'",[subject])).rows[0];
}
export async function settleRespin(pool,ledger,subject,order){
 if(!order)return null;
 return transaction(pool,async db=>{
  await lock(db,subject);
  const row=(await db.query('SELECT * FROM sheet_abyss_respin_orders WHERE subject=$1 AND request_id=$2 FOR UPDATE',[subject,order.request_id])).rows[0];
  if(!row)return reply(404,{error:'Respin unavailable'});
  const ship={shipNum:row.ship_number,color:row.color};
  if(row.status==='insufficient')return reply(402,{error:'Not enough SP'});
  if(row.status==='complete')return reply(200,{ship,ownedShips:(await owned(db,subject)).map(s=>({shipNum:s.ship_number,color:s.color}))});
  if(await inFlight(db,subject))return reply(409,{error:'Return to the hangar to complete your pending roll.'});
  let data;
  try{
   if(!subject.startsWith('google:'))throw Error('Invalid identity');
   const result=await ledger.query('SELECT universe.abyss_respin_v2($1,$2,$3,$4) AS data',[subject.slice(7),row.request_id,row.ship_number,row.color]);
   data=result.rows[0].data;
   if(!data||typeof data.charged!=='boolean'||!Number.isSafeInteger(data.balance)||data.balance<0)throw Error('Invalid receipt');
  }catch(e){
   // The pilot only ever sees the retry text. Keep the ledger's own reason where the
   // owner can read it: an order that fails the same way every time needs a person.
   console.error('Abyss respin ledger:',row.request_id,e?.code||e?.name||'error',String(e?.message||'').slice(0,160));
   return reply(503,{error:'Respin pending. Retry to recover your ship without another charge.',reason:ledgerReason(e)});
  }
  if(!data.charged){await db.query("UPDATE sheet_abyss_respin_orders SET status='insufficient' WHERE request_id=$1",[row.request_id]);return reply(402,{error:'Not enough SP',pointsBalance:data.balance});}
  await installShip(db,subject,ship,row.remove_ship_number==null?null:{shipNum:row.remove_ship_number,color:row.remove_color});
  await db.query("UPDATE sheet_abyss_respin_orders SET status='complete' WHERE request_id=$1",[row.request_id]);
  return reply(200,{ship,ownedShips:(await owned(db,subject)).map(s=>({shipNum:s.ship_number,color:s.color})),pointsBalance:data.balance});
 });
}
export async function recoverRespin(pool,ledger,subject){
 const row=await pending(pool,subject);
 if(!row)return null;
 const result=await settleRespin(pool,ledger,subject,row);
 // Recover the original debit even if the remaining balance is below 50 SP.
 // Only the request and the pilot's removal choice are exposed before settlement.
 if(result.status===503||result.status===409){
  result.data.pendingRespin={requestId:row.request_id,...(result.data.reason?{reason:result.data.reason}:{})};
  if(row.remove_ship_number!=null)result.data.pendingRespin.removeShip={shipNum:row.remove_ship_number,color:row.remove_color};
 }
 return result;
}
export async function respinOperation(pool,ledger,subject,requestId,removeShip=null){
 const prepared=await transaction(pool,async db=>{
  if(!await lock(db,subject))return {error:reply(401,{error:'Account unavailable'})};
  const prior=(await db.query('SELECT * FROM sheet_abyss_respin_orders WHERE subject=$1 AND request_id=$2',[subject,requestId])).rows[0];
  if(prior)return {order:prior};
  const unfinished=await pending(db,subject);
  if(unfinished)return {order:unfinished};
  if(await inFlight(db,subject))return {error:reply(409,{error:'Return to the hangar before rolling.'})};
  const ships=await owned(db,subject);
  if(!ships.length)return {error:reply(409,{error:'Claim your first free ship first'})};
  if(ships.length>SHIP_LIMIT)return {error:reply(409,{error:"Legacy collection exceeds the three-ship limit; contact support before replacing."})};
  if(ships.length===SHIP_LIMIT&&(!validReplacement(removeShip)||!ships.some(s=>s.ship_number===removeShip.shipNum&&s.color===removeShip.color)))return {error:reply(409,{error:"Hangar full. Select an owned ship to replace."})};
  if(ships.length<SHIP_LIMIT&&removeShip)return {error:reply(409,{error:"A free slot is available; no removal is required."})};
  const selected=chooseUnowned(ships);
  if(!selected)return {error:reply(409,{error:'All ships already owned'})};
  const {rows:[order]}=await db.query('INSERT INTO sheet_abyss_respin_orders(request_id,subject,ship_number,color,remove_ship_number,remove_color) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',[requestId,subject,selected.shipNum,selected.color,removeShip?.shipNum??null,removeShip?.color??null]);
  return {order};
 });
 return prepared.error||settleRespin(pool,ledger,subject,prepared.order);
}


async function inFlight(db,subject) {
 const active=()=>db.query("SELECT id FROM sheet_abyss_authoritative_runs WHERE subject=$1 AND status='active' LIMIT 1",[subject]);
 if(!(await active()).rows.length)return false;
 // Apply the same lease rules as the sweeper before denying a hangar action.
 await expireAuthoritativeRuns(db,subject);
 return (await active()).rows.length!==0;
}

// Every new hull starts fresh. Archive the last record under each of the 15
// catalog keys without carrying a retired hull's reward onto a fresh roll.
// `checkpoint` is the level a destroyed hull was on when it was lost: its free
// replacement may continue there or start a new game. A bought respin passes none and starts at stage 1.
async function installShip(db,subject,ship,removed,checkpoint=1) {
 const row=(await db.query('SELECT ship_number,color,progression FROM sheet_abyss_profiles WHERE subject=$1 FOR UPDATE',[subject])).rows[0];
 const progress=row.progression;
 if(removed){
  await db.query('DELETE FROM sheet_abyss_owned_ships WHERE subject=$1 AND ship_number=$2 AND color=$3',[subject,removed.shipNum,removed.color]);
 }
 if(!removed||removed.shipNum!==row.ship_number||removed.color!==row.color){
  await db.query('INSERT INTO sheet_abyss_owned_ships(subject,ship_number,color) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[subject,row.ship_number,row.color]);
 }
 if(progress?.hulls){
  for(const item of [removed,ship]){
   if(!item)continue;
   const key=item.shipNum+'-'+item.color;
   if(!progress.hulls[key])continue;
   progress.retired??={};
   progress.retired[key]={...progress.hulls[key],chrono:false};
   delete progress.hulls[key];
  }
  if(Number.isSafeInteger(checkpoint)&&checkpoint>1)progress.hulls[ship.shipNum+'-'+ship.color]={stage:checkpoint,saved:true};
 }
 await db.query('INSERT INTO sheet_abyss_owned_ships(subject,ship_number,color) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[subject,ship.shipNum,ship.color]);
 await db.query('UPDATE sheet_abyss_profiles SET ship_number=$2,color=$3,progression=$4::jsonb,updated_at=now() WHERE subject=$1',[subject,ship.shipNum,ship.color,progress?JSON.stringify(progress):null]);
}

export async function replaceDestroyed(pool,subject,oldShip){
 if(!validReplacement(oldShip))return reply(400,{error:'Select a destroyed ship.'});
 return transaction(pool,async db=>{
  if(!await lock(db,subject))return reply(401,{error:'Account unavailable'});
  if(await inFlight(db,subject))return reply(409,{error:'Finish or leave the current flight first.'});
  // A paid roll that has not settled yet must never strand a pilot without a ship
  // (owner recording, 23 December 2026: wreck, unsettled roll, no way forward).
  // The free replacement goes ahead; the paid roll keeps its reserved hull and its place.
  const order=await pending(db,subject);
  const row=(await db.query('SELECT ship_number,color,progression FROM sheet_abyss_profiles WHERE subject=$1 FOR UPDATE',[subject])).rows[0];
  const ships=await owned(db,subject);
  if(!row?.progression?.hulls?.[oldShip.shipNum+'-'+oldShip.color]?.destroyed||
     !ships.some(s=>s.ship_number===oldShip.shipNum&&s.color===oldShip.color)){
   return reply(409,{error:'This wreck has already been replaced. Refresh the hangar.'});
  }
  // Never draw the hull the paid roll has already been promised.
  const taken=order?[...ships,{ship_number:order.ship_number,color:order.color}]:ships;
  const ship=chooseUnowned(taken,randomInt,FREE_WEIGHTS);
  if(!ship)return reply(409,{error:'No eligible hulls.'});
  const wreck=row.progression.hulls[oldShip.shipNum+'-'+oldShip.color];
  const stage=(wreck.saved??wreck.stage>1)?Math.max(1,Math.floor(wreck.stage||1)):1;
  await installShip(db,subject,ship,oldShip,stage);
  // If the paid roll was going to take the wreck's berth, it takes the replacement's
  // instead when it settles, so the hangar never grows past its limit.
  const moved=order&&order.remove_ship_number===oldShip.shipNum&&order.remove_color===oldShip.color;
  if(moved)await db.query('UPDATE sheet_abyss_respin_orders SET remove_ship_number=$2,remove_color=$3 WHERE request_id=$1',[order.request_id,ship.shipNum,ship.color]);
  return reply(200,{ship,stage,...(order?{pendingRoll:moved?'replaces':'kept'}:{})});
 });
}
