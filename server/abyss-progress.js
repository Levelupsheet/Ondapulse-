import {rewardPoints,MODULES} from './abyss-simulation.js';

const key=ship=>ship.shipNum+'-'+ship.color;
// Relative hull mass by frame and armor class. Repair history belongs to a single hull.
import {shipLoadout} from './abyss-loadout.js';
const armorWeight={red:1,green:1.4,blue:2.2,orange:3.1,purple:4};
function condition(ship,level,gear,record){
 const armor=shipLoadout(ship.color).armor+level-1+(gear>=2?5:0);
 const damage=record.disabled?armor:Math.min(armor-1,record.damage||0);
 const repairs=record.repairs||0;
 const mass=armorWeight[ship.color]*(1+.1*(ship.shipNum-1));
 const cost=damage?Math.ceil((3+damage*1.4)*mass*(1+.06*(level-1))*(1+.12*repairs)):0;
 return {damage,armor,repairs,cost};
}
// Instant extraction warps bought in the hangar. Owned warps ride along on the next
// flight; any bought warp left unused comes back when the pilot survives.
export const WARP_PRICE=30,WARP_CAP=3;
export const ownedWarps=progress=>Math.max(0,Math.min(WARP_CAP,Math.floor(progress?.warps||0)));
export function hull(progress,ship){
 progress??={hulls:{}};
 const {xp=0,stage=1,disabled=false,gear=0,destroyed=false,chrono=false}=progress.hulls[key(ship)]||{};
 const level=1+Math.floor((Math.sqrt(1+8*xp/250)-1)/2);
 return {xp,stage,disabled,gear,level,...(destroyed?{destroyed:true}:{}),...(chrono&&!destroyed?{chrono:true}:{}),saved:progress.hulls[key(ship)]?.saved??(stage>1),next:125*level*(level+1),...condition(ship,level,gear,progress.hulls[key(ship)]||{})};
}
export function launch(progress,ship,fresh=false){
 const h=hull(progress,ship),warp=ownedWarps(progress);
 if(h.destroyed)return null;
 if(warp)progress.warps=0;
 if(fresh&&!h.disabled&&h.saved){
  const record=progress.hulls[key(ship)];
  record.stage=1;
  record.saved=false;
 }
 return h.disabled?{ship:{shipNum:1,color:'red'},loaner:true,stage:1,level:1,gear:0,warp}
                  :{ship,...(h.chrono?{chrono:true}:{}),damage:h.damage,loaner:false,gear:h.gear,stage:fresh?1:h.stage,level:h.level,warp};
}
export function settle(progress,{ship,loaner,boughtWarps=0,simulation:s}){
 if(s.status!=='death')progress.shards+=s.loot;
 if(s.status!=='death'&&boughtWarps)progress.warps=Math.min(WARP_CAP,ownedWarps(progress)+Math.min(boughtWarps,s.warp||0));
 if(loaner)return;
 const h=hull(progress,ship);
 progress.hulls[key(ship)]={
  ...(s.encounter&&!s.encounter.repairable&&s.status==='death'?{destroyed:true}:{}),
  ...(s.chrono&&s.status!=='death'?{chrono:true}:{}),
  xp:h.xp+rewardPoints(s),
  repairs:h.repairs,
  damage:s.player?Math.max(0,s.player.maxHP-s.player.hp):h.damage,
  gear:s.status==='extracted'?Math.min(MODULES.length,h.gear+(s.bossesDown||0)):h.gear,
  disabled:s.status==='death',
  saved:s.status==='extracted'||h.saved,
  stage:s.status==='extracted'?s.stage:h.stage
 };
}
export function repair(progress,ship){
 const h=progress?.hulls[key(ship)];
 if(!h||h.destroyed)return false;
 const {cost:price,repairs}=hull(progress,ship);
 if(!price||!(progress.shards>=price))return false;
 h.repairs=repairs+1;h.damage=0;
 progress.shards-=price;
 h.disabled=false;
 return true;
}
export function buyWarp(progress){
 if(!progress||ownedWarps(progress)>=WARP_CAP||!(progress.shards>=WARP_PRICE))return false;
 progress.shards-=WARP_PRICE;
 progress.warps=ownedWarps(progress)+1;
 return true;
}
// Load the warps launch() took from the hangar into a fresh flight.
export function loadWarps(run,flight){
 const p=run.simulation.player;
 if(flight.chrono)run.chronoSaved=run.simulation.chrono=true;
 if(flight.damage)p.hp=Math.max(1,p.maxHP-flight.damage);
 if(!flight.warp)return;
 run.simulation.warp=(run.simulation.warp||0)+flight.warp;
 run.boughtWarps=flight.warp;
}
// A victory survives an abandoned connection before extraction. Only the
// server's boss transition can award it. This runs under the flight transaction.
export async function storeChrono(db,subject,run){
 if(!run.simulation.chrono||run.chronoSaved||run.loaner||!run.ship)return;
 const row=(await db.query('SELECT progression FROM sheet_abyss_profiles WHERE subject=$1 FOR UPDATE',[subject])).rows[0];
 const progress=row.progression??{shards:0,hulls:{}};
 const h=progress.hulls[key(run.ship)]??={};
 if(h.destroyed)return;
 h.chrono=true;
 await saveProgress(db,subject,progress);
 run.chronoSaved=true;
}
export async function saveProgress(db,subject,progress){
 await db.query('UPDATE sheet_abyss_profiles SET progression=$2::jsonb WHERE subject=$1',[subject,JSON.stringify(progress)]);
}
export async function repairSelected(pool,subject,ship){
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  const row=(await db.query("SELECT progression FROM sheet_abyss_profiles WHERE subject=$1 AND ship_number=$2 AND color=$3 AND NOT EXISTS (SELECT 1 FROM sheet_abyss_authoritative_runs WHERE subject=$1 AND status='active') FOR UPDATE",[subject,ship.shipNum,ship.color])).rows[0];
  const ok=row&&repair(row.progression,ship);
  if(ok)await saveProgress(db,subject,row.progression);
  await db.query('COMMIT');
  return Boolean(ok);
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}
export async function buyWarpSelected(pool,subject){
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  const row=(await db.query('SELECT progression FROM sheet_abyss_profiles WHERE subject=$1 FOR UPDATE',[subject])).rows[0];
  const ok=Boolean(row?.progression)&&buyWarp(row.progression);
  if(ok)await saveProgress(db,subject,row.progression);
  await db.query('COMMIT');
  return ok?{shards:row.progression.shards,warps:ownedWarps(row.progression)}:null;
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}
