// Storage for shared faction progress (web directive V1.6, sections 0.7 and 0.8).
// Rules are in abyss-faction.js. Membership is `progression.faction` on the pilot's
// profile row; lifetime totals and the contribution ledger have their own tables.
// Owner, 24 December 2026: factions are part of the game. They are on unless
// ABYSS_FACTIONS_V1=0, and only once both tables answer (see factionsReady).
import {FACTIONS,factionById,factionGain,factionStanding,contribution,board,vaultLine,stow,vaultLines,vaultWorth,FACTION_RULES} from './abyss-faction.js'
import {playerName} from './pilot-board.js'

export const factionsEnabled=(env=process.env)=>env.ABYSS_FACTIONS_V1!=='0'
const reply=(status,data)=>({status,data})
const card=f=>({id:f.id,name:f.name,creed:f.creed})

// The tables come with the release that carries this file. Never let a host that
// has not applied its schema yet fail a pilot's request: ask once, remember a yes
// for good and a no for a minute.
const ready=new WeakMap()
export async function factionsReady(pool,env=process.env,now=Date.now()){
 if(!factionsEnabled(env))return false
 const known=ready.get(pool)
 if(known?.ok||known&&now-known.at<60000)return Boolean(known.ok)
 let ok=false
 try{
  const row=(await pool.query("SELECT to_regclass('sheet_abyss_faction_totals') IS NOT NULL AND to_regclass('sheet_abyss_faction_ledger') IS NOT NULL AS ok")).rows[0]
  ok=row?.ok===true
 }catch{}
 ready.set(pool,{ok,at:now})
 return ok
}

async function totals(db){
 const out={}
 for(const row of (await db.query('SELECT faction,fxp FROM sheet_abyss_faction_totals')).rows)out[row.faction]=Number(row.fxp)
 return out
}
// The ten pilots who have deposited the most, by lifetime faction XP. Display names
// only, cleaned the same way as the community standings; excluded members never appear.
async function topPilots(db){
 const {rows}=await db.query(`SELECT l.faction,sum(l.fxp)::bigint AS fxp,sum(l.crystals)::bigint AS crystals,p.display_name
  FROM sheet_abyss_faction_ledger l JOIN sheet_identity_profiles p ON p.subject=l.subject
  WHERE NOT EXISTS (SELECT 1 FROM sheet_community_exclusions e WHERE e.subject=l.subject)
  GROUP BY l.subject,l.faction,p.display_name ORDER BY fxp DESC,l.subject LIMIT 10`)
 let rank=0,last=null
 return rows.filter(r=>factionById(r.faction)&&Number(r.fxp)>0).map((r,i)=>{
  const value=Number(r.fxp)
  if(value!==last){rank=i+1;last=value}
  return {rank,pilot:playerName({display_name:r.display_name,pilot:i+1}),faction:r.faction,value,crystals:Number(r.crystals)}
 })
}
// What the hub and the public site show. Faction totals and public display names only.
export async function factionBoard(db){
 return {rules:factionStanding(0).rules,factions:FACTIONS.map(card),standings:board(await totals(db)),pilots:await topPilots(db)}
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
   return mine.id===faction.id?reply(200,{faction:mine,vault:vaultWorth(progress)}):reply(409,{error:'You already fly for '+mine.name+'.',faction:mine})
  }
  progress.faction={id:faction.id,at:Date.now(),fxp:0}
  await db.query('UPDATE sheet_abyss_profiles SET progression=$2::jsonb WHERE subject=$1',[subject,JSON.stringify(progress)])
  await db.query('COMMIT')
  return reply(200,{faction:membership(progress),vault:vaultWorth(progress)})
 }catch(e){await db.query('ROLLBACK');throw e}finally{db.release()}
}
// Boss loot goes into the pilot's vault the moment it is secured: a ground boss's
// crystal when the pilot boards, a flight's boss shards when the flight extracts.
// This only edits `progress`; the caller saves it in the transaction that secured the loot.
export function stowGround(progress,receipt,stage){
 if(!receipt?.id||!receipt.shards)return null
 const line=vaultLine('ground',receipt.id,stage,receipt.shards,receipt.at)
 return stow(progress,line)?{crystals:line.crystals,fxp:line.fxp}:null
}
// `bossCargo` counts every boss shard the pilot picked up and still held at extraction.
// Each fallen boss drops one; a major's shard is priced before a guardian's.
export function stowFlight(progress,run,now){
 const s=run?.simulation
 if(!s||s.status!=='extracted'||run.loaner||!run.runId)return null
 const held=Math.max(0,Math.floor(s.bossCargo||0)),major=Math.min(held,Math.max(0,Math.floor(s.bossesDown||0))),mini=held-major
 let crystals=0,fxp=0
 for(const [kind,count] of [['spaceMajor',major],['spaceMini',mini]]){
  const line=count?vaultLine(kind,run.runId,Math.max(1,s.stage),count,now):null
  if(stow(progress,line)){crystals+=line.crystals;fxp+=line.fxp}
 }
 return crystals?{crystals,fxp}:null
}
// Credit one extracted ground visit. Runs inside the caller's transaction, with the
// pilot's profile row already locked; the caller saves `progress` afterwards.
// Returns what the client may show as confirmed, or null when nothing was credited
// (no faction, no crystal, or this receipt was settled before).
export async function settleContribution(db,subject,progress,receipt,stage){
 const line=contribution(subject,membership(progress)?.id,receipt,stage)
 if(!line)return null
 const total=await writeLine(db,line,progress)
 if(total===null)return null
 progress.faction.fxp=(progress.faction.fxp||0)+line.fxp
 const gain=factionGain(total-line.fxp,line.fxp)
 return {id:line.faction,fxp:line.fxp,contributed:progress.faction.fxp,level:gain.to,levels:gain.levels,types:gain.types}
}
// Owner rule, 24 December 2026: guests never add to faction XP. This is the only place faction
// XP is written, and it refuses any line that is not a signed-in pilot's own, for the faction
// that pilot has pledged to. A guest has no subject and no pledge; a guest record is never a
// profile. A future route cannot credit a faction without passing here.
export function memberLine(line,progress){
 return typeof line?.subject==='string'&&line.subject.length>0&&progress?.guest!==true&&
  !!factionById(line.faction)&&membership(progress)?.id===line.faction&&Number.isSafeInteger(line.fxp)&&line.fxp>0
}
// One ledger line and its share of the faction total, or null when the key was settled before
// or the line is not a pledged member's.
async function writeLine(db,line,progress){
 if(!memberLine(line,progress))return null
 const written=await db.query(`INSERT INTO sheet_abyss_faction_ledger(settlement_key,subject,faction,kind,stage,crystals,fxp,rules_version,earned_at)
  VALUES($1,$2,$3,$4,$5,$6,$7,$8,to_timestamp($9::double precision/1000)) ON CONFLICT (settlement_key) DO NOTHING`,
  [line.key,line.subject,line.faction,line.kind,line.stage,line.crystals,line.fxp,line.rules,line.at])
 if(written.rowCount!==1)return null
 return Number((await db.query(`INSERT INTO sheet_abyss_faction_totals(faction,fxp) VALUES($1,$2)
  ON CONFLICT (faction) DO UPDATE SET fxp=sheet_abyss_faction_totals.fxp+EXCLUDED.fxp,updated_at=now() RETURNING fxp`,
  [line.faction,line.fxp])).rows[0].fxp)
}
// Deposit everything in the vault with the pilot's faction. One transaction: every line
// is written to the ledger under its own key, the faction total moves once per line and
// the vault empties with them. A lost reply can be repeated; nothing is credited twice.
export async function depositLoot(pool,subject,now=Date.now()){
 const db=await pool.connect()
 try{
  await db.query('BEGIN')
  const row=(await db.query('SELECT progression FROM sheet_abyss_profiles WHERE subject=$1 FOR UPDATE',[subject])).rows[0]
  if(!row?.progression){await db.query('COMMIT');return reply(409,{error:'Claim your first ship before depositing.'})}
  const progress=row.progression,mine=membership(progress)
  if(!mine){await db.query('COMMIT');return reply(409,{error:'Choose a faction before depositing boss loot.'})}
  const lines=vaultLines(progress)
  let crystals=0,fxp=0,total=null
  for(const v of lines){
   const at=Number.isFinite(v.at)&&v.at>0?v.at:now
   const written=await writeLine(db,{key:v.key+':'+subject,subject,faction:mine.id,kind:String(v.kind).slice(0,24),stage:v.stage,crystals:v.crystals,fxp:v.fxp,rules:FACTION_RULES.version,at},progress)
   if(written===null)continue
   total=written;crystals+=v.crystals;fxp+=v.fxp
  }
  if(lines.length||progress.vault){
   progress.vault=[]
   if(fxp)progress.faction.fxp=(progress.faction.fxp||0)+fxp
   await db.query('UPDATE sheet_abyss_profiles SET progression=$2::jsonb WHERE subject=$1',[subject,JSON.stringify(progress)])
  }
  const all=await totals(db)
  await db.query('COMMIT')
  const standing=factionStanding(all[mine.id]||0)
  const gain=fxp&&total!==null?factionGain(total-fxp,fxp):{levels:0,types:[]}
  return reply(200,{deposited:{crystals,fxp,levels:gain.levels,types:gain.types},faction:membership(progress),vault:vaultWorth(progress),
   standing:{...standing,id:mine.id,name:mine.name},shards:progress.shards??0})
 }catch(e){await db.query('ROLLBACK');throw e}finally{db.release()}
}
export {vaultWorth}
