// Storage for shared faction progress (web directive V1.6, sections 0.7 and 0.8).
// Rules are in abyss-faction.js. Membership is `progression.faction` on the pilot's
// profile row; lifetime totals and the contribution ledger have their own tables.
// Off unless ABYSS_FACTIONS_V1=1: the tables must exist before it is turned on.
import {FACTIONS,factionById,factionGain,factionStanding,contribution,board} from './abyss-faction.js'

export const factionsEnabled=(env=process.env)=>env.ABYSS_FACTIONS_V1==='1'
const reply=(status,data)=>({status,data})
const card=f=>({id:f.id,name:f.name,creed:f.creed})

async function totals(db){
 const out={}
 for(const row of (await db.query('SELECT faction,fxp FROM sheet_abyss_faction_totals')).rows)out[row.faction]=Number(row.fxp)
 return out
}
// What the hub and the public site show. No account data.
export async function factionBoard(db){
 return {rules:factionStanding(0).rules,factions:FACTIONS.map(card),standings:board(await totals(db))}
}
// The pilot's own view: their faction (or null) and what they have contributed.
export function membership(progress){
 const f=factionById(progress?.faction?.id)
 return f?{...card(f),joinedAt:progress.faction.at,contributed:progress.faction.fxp||0}:null
}
// A pilot picks once. The choice is permanent until the owner approves a switching
// rule, so a contribution can never be moved to the other side afterwards.
export async function joinFaction(pool,subject,id){
 const faction=factionById(id)
 if(!faction)return reply(400,{error:'Choose The Concord or The Dominion.'})
 const db=await pool.connect()
 try{
  await db.query('BEGIN')
  const row=(await db.query('SELECT progression FROM sheet_abyss_profiles WHERE subject=$1 FOR UPDATE',[subject])).rows[0]
  if(!row){await db.query('COMMIT');return reply(409,{error:'Claim your first ship before choosing a faction.'})}
  const progress=row.progression??{shards:0,hulls:{}}
  const mine=membership(progress)
  if(mine){
   await db.query('COMMIT')
   return mine.id===faction.id?reply(200,{faction:mine}):reply(409,{error:'You already fly for '+mine.name+'.',faction:mine})
  }
  progress.faction={id:faction.id,at:Date.now(),fxp:0}
  await db.query('UPDATE sheet_abyss_profiles SET progression=$2::jsonb WHERE subject=$1',[subject,JSON.stringify(progress)])
  await db.query('COMMIT')
  return reply(200,{faction:membership(progress)})
 }catch(e){await db.query('ROLLBACK');throw e}finally{db.release()}
}
// Credit one extracted ground visit. Runs inside the caller's transaction, with the
// pilot's profile row already locked; the caller saves `progress` afterwards.
// Returns what the client may show as confirmed, or null when nothing was credited
// (no faction, no crystal, or this receipt was settled before).
export async function settleContribution(db,subject,progress,receipt,stage){
 const line=contribution(subject,membership(progress)?.id,receipt,stage)
 if(!line)return null
 const written=await db.query(`INSERT INTO sheet_abyss_faction_ledger(settlement_key,subject,faction,kind,stage,crystals,fxp,rules_version,earned_at)
  VALUES($1,$2,$3,$4,$5,$6,$7,$8,to_timestamp($9::double precision/1000)) ON CONFLICT (settlement_key) DO NOTHING`,
  [line.key,line.subject,line.faction,line.kind,line.stage,line.crystals,line.fxp,line.rules,line.at])
 if(written.rowCount!==1)return null
 const total=Number((await db.query(`INSERT INTO sheet_abyss_faction_totals(faction,fxp) VALUES($1,$2)
  ON CONFLICT (faction) DO UPDATE SET fxp=sheet_abyss_faction_totals.fxp+EXCLUDED.fxp,updated_at=now() RETURNING fxp`,
  [line.faction,line.fxp])).rows[0].fxp)
 progress.faction.fxp=(progress.faction.fxp||0)+line.fxp
 const gain=factionGain(total-line.fxp,line.fxp)
 return {id:line.faction,fxp:line.fxp,contributed:progress.faction.fxp,level:gain.to,levels:gain.levels,types:gain.types}
}
