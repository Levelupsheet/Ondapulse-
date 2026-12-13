import {rewardPoints,MODULES} from './abyss-simulation.js';

const key=ship=>ship.shipNum+'-'+ship.color;
const price=25;
export function hull(progress,ship){
 progress??={hulls:{}};
 const {xp=0,stage=1,disabled=false,gear=0}=progress.hulls[key(ship)]||{};
 const level=1+Math.floor((Math.sqrt(1+8*xp/250)-1)/2);
 return {xp,stage,disabled,gear,level,saved:progress.hulls[key(ship)]?.saved??(stage>1),next:125*level*(level+1),cost:price};
}
export function launch(progress,ship,fresh=false){
 const h=hull(progress,ship);
 if(fresh&&!h.disabled&&h.saved){
  const record=progress.hulls[key(ship)];
  record.stage=1;
  record.saved=false;
 }
 return h.disabled?{ship:{shipNum:1,color:'red'},loaner:true,stage:1,level:1,gear:0}
                  :{ship,loaner:false,gear:h.gear,stage:fresh?1:h.stage,level:h.level};
}
export function settle(progress,{ship,loaner,simulation:s}){
 if(s.status!=='death')progress.shards+=s.loot;
 if(loaner)return;
 const h=hull(progress,ship);
 progress.hulls[key(ship)]={
  xp:h.xp+rewardPoints(s),
  gear:s.status==='extracted'?Math.min(MODULES.length,h.gear+(s.bossesDown||0)):h.gear,
  disabled:s.status==='death',
  saved:s.status==='extracted'||h.saved,
  stage:s.status==='extracted'?s.stage:h.stage
 };
}
export function repair(progress,ship){
 const h=progress?.hulls[key(ship)];
 if(!h?.disabled||progress.shards<price)return false;
 progress.shards-=price;
 h.disabled=false;
 return true;
}
export async function saveProgress(db,subject,progress){
 await db.query('UPDATE sheet_abyss_profiles SET progression=$2::jsonb WHERE subject=$1',[subject,JSON.stringify(progress)]);
}
export async function repairSelected(pool,subject,ship){
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  const row=(await db.query('SELECT progression FROM sheet_abyss_profiles WHERE subject=$1 AND ship_number=$2 AND color=$3 FOR UPDATE',[subject,ship.shipNum,ship.color])).rows[0];
  const ok=row&&repair(row.progression,ship);
  if(ok)await saveProgress(db,subject,row.progression);
  await db.query('COMMIT');
  return Boolean(ok);
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}
