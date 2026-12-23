import {rewardPoints,MODULES,TICK_HZ} from './abyss-simulation.js';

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
export const WARP_PRICE=30,WARP_CAP=3,CHARGER_PRICE=15,CHARGER_CAP=3;
export const ownedChargers=p=>Math.max(0,Math.min(CHARGER_CAP,Math.floor(p?.chargers||0)));
export function buyCharger(p){
 if(!p||ownedChargers(p)>=CHARGER_CAP||!(p.shards>=CHARGER_PRICE))return false;
 p.shards-=CHARGER_PRICE;
 p.chargers=ownedChargers(p)+1;
 return true;
}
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
 const count=ownedChargers(progress),supplies=count?{chargers:count}:{};
 if(count)progress.chargers=0;
 // Retain partial combat minutes on this hull across short extractions.
 const wearTicks=progress?.hulls[key(ship)]?.wearTicks||0;
 if(fresh&&!h.disabled&&h.saved){
  const record=progress.hulls[key(ship)];
  record.stage=1;
  record.saved=false;
 }
 return h.disabled?{ship:{shipNum:1,color:'red'},...supplies,loaner:true,stage:1,level:1,gear:0,warp}
                  :{ship,...(progress?.upgrades?{blaster:progress.upgrades.blaster||0}:{}),...(h.chrono?{chrono:true}:{}),...supplies,...(wearTicks?{wearTicks}:{}),damage:h.damage,loaner:false,gear:h.gear,stage:fresh?1:h.stage,level:h.level,warp};
}
// A ship pulled into a singularity is gone for good (owner rule, 23 December 2026):
// the hull and everything held are lost, whatever status the flight then ends with.
// The wreck records the level the ship was on, and the free replacement offers that
// level or a new game at level 1. This is the one case where a loss moves the saved level.
export const shipLost=s=>s.status!=='extracted'&&(!!s.collapse||!!s.encounter&&!s.encounter.repairable&&s.status==='death');
export function settle(progress,{ship,loaner,boughtWarps=0,simulation:s}){
 const lost=shipLost(s);
 if(s.status!=='death'&&!lost)progress.shards+=s.loot;
 if(s.status!=='death'&&boughtWarps)progress.warps=Math.min(WARP_CAP,ownedWarps(progress)+Math.min(boughtWarps,s.warp||0));
 if(s.chargers)progress.chargers=Math.min(CHARGER_CAP,ownedChargers(progress)+s.chargers);
 if(loaner)return;
 const h=hull(progress,ship);
 progress.hulls[key(ship)]={
  ...(lost?{destroyed:true}:{}),
  ...(s.chrono&&s.status!=='death'?{chrono:true}:{}),
  xp:h.xp+rewardPoints(s),
  repairs:h.repairs,
  ...(s.combatTicks?{wearTicks:s.combatTicks%(60*TICK_HZ)}:{}),
  damage:s.wear??(s.player?Math.max(0,s.player.maxHP-s.player.hp):h.damage),
  gear:s.status==='extracted'?Math.min(MODULES.length,h.gear+(s.bossesDown||0)):h.gear,
  disabled:s.status==='death',
  saved:s.status==='extracted'||lost||h.saved,
  stage:s.status==='extracted'||lost?s.stage:h.stage
 };
}
export function repair(progress,ship){
 const h=progress?.hulls[key(ship)];
 if(!h||h.destroyed)return false;
 const {cost:price,repairs}=hull(progress,ship);
 if(!price||!(progress.shards>=price))return false;
 h.repairs=repairs+1;h.damage=0;delete h.wearTicks;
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
 if(flight.blaster)run.simulation.blaster=flight.blaster;
 if(flight.chrono)run.chronoSaved=run.simulation.chrono=true;
 run.simulation.combatTicks=flight.wearTicks||0;
 run.simulation.wear=flight.damage||0;
 run.simulation.chargers=flight.chargers||0;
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
export async function buyWarpSelected(pool,subject,charger=false){
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  const row=(await db.query('SELECT progression FROM sheet_abyss_profiles WHERE subject=$1 FOR UPDATE',[subject])).rows[0];
  if(charger&&(await db.query("SELECT id FROM sheet_abyss_authoritative_runs WHERE subject=$1 AND status='active' LIMIT 1",[subject])).rows.length){
   await db.query('COMMIT');return null;
  }
  const ok=Boolean(row?.progression)&&(charger?buyCharger:buyWarp)(row.progression);
  if(ok)await saveProgress(db,subject,row.progression);
  await db.query('COMMIT');
  return ok?{shards:row.progression.shards,warps:ownedWarps(row.progression),chargers:ownedChargers(row.progression)}:null;
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}

// Parts from any world work with all four systems. Use common drops first
// so the pilot retains cache and boss trophies for as long as possible.
const systems=['blaster','suit','rifle','pulse'];
export function workshop(p){
 const parts=Object.values(p?.artifacts||{}).reduce((a,b)=>a+b,0);
 const offers=systems.map(system=>{
  const rank=p?.upgrades?.[system]||0;
  return {system,rank,price:25*(rank+1),parts:rank+1};
 });
 return {parts,offers,flights:p?.guestFlights||0,best:p?.guestBest||0};
}
export async function upgradeSelected(pool,subject,system,rank){
 if(!systems.includes(system)||!Number.isInteger(rank)||rank<0||rank>=5)return null;
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  const p=(await db.query('SELECT progression FROM sheet_abyss_profiles WHERE subject=$1 FOR UPDATE',[subject])).rows[0]?.progression;
  const menu=workshop(p),offer=menu.offers.find(o=>o.system===system);
  if(!p||offer.rank!==rank||menu.parts<offer.parts||p.shards<offer.price||
    (await db.query("SELECT id FROM sheet_abyss_authoritative_runs WHERE subject=$1 AND status='active' LIMIT 1",[subject])).rows.length){
   await db.query('ROLLBACK');return null;
  }
  let need=offer.parts;
  for(const id of Object.keys(p.artifacts).sort((a,b)=>Number(a.at(-1))-Number(b.at(-1)))){
   const use=Math.min(need,p.artifacts[id]);p.artifacts[id]-=use;need-=use;
   if(!need)break;
  }
  p.shards-=offer.price;p.upgrades??={};p.upgrades[system]=rank+1;
  await saveProgress(db,subject,p);
  await db.query('COMMIT');
  return {shards:p.shards,workshop:workshop(p)};
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}
