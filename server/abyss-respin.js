import {randomInt} from 'node:crypto';
const weighted=['red','red','red','red','red','red','red','red','red','red','green','green','green','green','green','green','blue','blue','blue','orange','purple'];
export const RESPIN_PRICE=500;
export const SHIP_LIMIT=3;
export const validReplacement=s=>s&&Object.keys(s).length===2&&Number.isInteger(s.shipNum)&&s.shipNum>=1&&s.shipNum<=3&&weighted.includes(s.color);
export function chooseUnowned(owned,draw=randomInt){
 const choices=[];
 for(let shipNum=1;shipNum<=3;shipNum++)for(const color of weighted)
  if(!owned.some(s=>s.ship_number===shipNum&&s.color===color))choices.push({shipNum,color});
 return choices.length?choices[draw(choices.length)]:null;
}
export function respinsEnabled(env,earn){return earn&&env.ABYSS_RESPINS_ENABLED==='1';}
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
  let data;
  try{
   if(!subject.startsWith('google:'))throw Error('Invalid identity');
   const result=await ledger.query('SELECT universe.abyss_respin($1,$2,$3,$4) AS data',[subject.slice(7),row.request_id,row.ship_number,row.color]);
   data=result.rows[0].data;
   if(!data||typeof data.charged!=='boolean'||!Number.isSafeInteger(data.balance)||data.balance<0)throw Error('Invalid receipt');
  }catch{return reply(503,{error:'Respin pending. Retry to recover your ship without another charge.'});}
  if(!data.charged){await db.query("UPDATE sheet_abyss_respin_orders SET status='insufficient' WHERE request_id=$1",[row.request_id]);return reply(402,{error:'Not enough SP',pointsBalance:data.balance});}
  if(row.remove_ship_number!=null)await db.query('DELETE FROM sheet_abyss_owned_ships WHERE subject=$1 AND ship_number=$2 AND color=$3',[subject,row.remove_ship_number,row.remove_color]);
  await db.query('INSERT INTO sheet_abyss_owned_ships(subject,ship_number,color) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[subject,row.ship_number,row.color]);
  await db.query('UPDATE sheet_abyss_profiles SET ship_number=$2,color=$3,updated_at=now() WHERE subject=$1',[subject,row.ship_number,row.color]);
  await db.query("UPDATE sheet_abyss_respin_orders SET status='complete' WHERE request_id=$1",[row.request_id]);
  return reply(200,{ship,ownedShips:(await owned(db,subject)).map(s=>({shipNum:s.ship_number,color:s.color})),pointsBalance:data.balance});
 });
}
export async function recoverRespin(pool,ledger,subject){
 const row=await pending(pool,subject);
 return row?settleRespin(pool,ledger,subject,row):null;
}
export async function respinOperation(pool,ledger,subject,requestId,removeShip=null){
 const prepared=await transaction(pool,async db=>{
  if(!await lock(db,subject))return {error:reply(401,{error:'Account unavailable'})};
  const prior=(await db.query('SELECT * FROM sheet_abyss_respin_orders WHERE subject=$1 AND request_id=$2',[subject,requestId])).rows[0];
  if(prior)return {order:prior};
  const unfinished=await pending(db,subject);
  if(unfinished)return {order:unfinished};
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

