import {randomInt} from 'node:crypto'
import {advanceAuthority,inspectAuthority,parseAuthorityAction,startAuthority,holdAuthority,resumeAuthority,holdsEnabled,holdsLeft} from './abyss-authority.js'
import {loadWarps,launch,settle} from './abyss-progress.js'
import {enableEncounters,TERMINAL} from './abyss-simulation.js'
import {operatePlanet,parseExpedition} from './expedition.js'

const ok=data=>({status:200,data})
const denied={status:409,data:{error:'Guest flight unavailable'}}
const fresh=()=>({rolls:0,flights:0,progress:{shards:0,hulls:{}}})
const profile=g=>ok({signedIn:false,guestPilot:true,ship:g.ship||null,rolls:g.rolls,bank:g.progress.shards,stage:g.progress.hulls[g.key]?.stage||1})
const snapshot=run=>ok({...inspectAuthority(run),ship:run.ship,loaner:false})

export function guestStep(g,raw,now,roll){
 if(raw?.action==='profile')return profile(g)
 if(raw?.action==='roll'&&Object.keys(raw).length===1){
  if(g.rolls>=3||(g.run?.visit&&now-g.run.visit.last<90000))return denied
  const next=roll()
  // Keep the drawn rarity. Split a repeat evenly between the other frames.
  g.ship=g.ship?.shipNum===next.shipNum&&g.ship.color===next.color
   ? {...next,shipNum:1+(next.shipNum+randomInt(2))%3} : next
  g.rolls++
  const key=g.ship.shipNum+'-'+g.ship.color
  if(g.key&&key!==g.key&&g.progress.hulls[g.key]){
   g.progress.hulls[key]=g.progress.hulls[g.key];delete g.progress.hulls[g.key]
  }
  g.key=key;delete g.run
  return profile(g)
 }
 const action=raw?.action==='planet'?parseExpedition(raw):parseAuthorityAction(raw)
 if(!action||!g.ship)return denied
 const run=g.run
 if(action.action==='start'){
  if(run?.requestId===action.requestId)return run.visit?denied:snapshot(run)
  if(run?.visit&&now-run.visit.last<90000)return denied
  const f=launch(g.progress,g.ship,action.fresh)
  const next=startAuthority(now,undefined,g.ship.color,f.stage,f.level,f.gear)
  if(!next.simulation.encounter)enableEncounters(next.simulation)
  Object.assign(next,{requestId:action.requestId,ship:g.ship,loaner:false})
  loadWarps(next,f)
  g.run=next
  return ok({...snapshot(next).data,...(holdsEnabled()?{holds:holdsLeft(next)}:{})})
 }
 if(!run||action.runId!==run.runId)return denied
 if(action.action==='planet')return operatePlanet(run,action,now,g.progress)
 if(run.visit)return denied
 if(run.simulation.status!=='active')return snapshot(run)
 if(action.action==='abandon'){run.simulation.status='abandoned';return snapshot(run)}
 // Guests on a phone get the same pause as signed-in pilots: a hidden page or a short stall does not end the flight.
 if(action.action==='hold'||action.action==='resume'){
  const paused=action.action==='hold'?holdAuthority(run,now):resumeAuthority(run,now)
  return paused.status===200?ok({...paused.state,ship:run.ship,loaner:false}):{status:paused.status,data:{error:paused.error}}
 }
 if(action.sequence!==run.sequence&&now-run.lastAt<45)return {status:429,data:{error:'Wait for next frame'}}
 const result=advanceAuthority(run,action,now)
 if(result.status===409&&result.error?.startsWith('Flight paused'))return {status:409,data:{error:result.error}}
 if(result.status!==200)return denied
 const s=run.simulation
 if(TERMINAL.includes(s.status)){
  settle(g.progress,run)
  // A guest must still be able to fly after using the last roll.
  g.progress.hulls[g.key].disabled=false;delete g.progress.hulls[g.key].destroyed
  g.flights++;g.best=Math.max(g.best||0,s.score)
 }
 return snapshot(run)
}

// Transfer once under both row locks. A returning pilot keeps the selected
// hull, repair state and roster. A guest never mints a fourth ship or SP.
export async function transfer(db,subject,g){
 if(!g.ship||!g.flights&&!g.progress.artifacts)return ok({imported:false})
 await db.query('SELECT subject FROM sheet_identity_profiles WHERE subject=$1 FOR UPDATE',[subject])
 const row=(await db.query('SELECT ship_number,color,progression FROM sheet_abyss_profiles WHERE subject=$1 FOR UPDATE',[subject])).rows[0]
 if(!row){
  const args=[subject,g.ship.shipNum,g.ship.color]
  await db.query('INSERT INTO sheet_abyss_profiles(subject,ship_number,color) VALUES($1,$2,$3)',args)
  await db.query('INSERT INTO sheet_abyss_owned_ships(subject,ship_number,color) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',args)
  await db.query('DELETE FROM sheet_abyss_pending_rolls WHERE subject=$1',[subject])
 }
 const p=row?.progression||{shards:0,hulls:{}},q=g.progress
 const key=row?row.ship_number+'-'+row.color:g.key
 const incoming=q.hulls[g.key],saved=p.hulls[key]
 if(incoming){
  if(!saved)p.hulls[key]=incoming
  else{
   saved.stage=Math.max(saved.stage||1,incoming.stage)
   saved.xp=(saved.xp||0)+incoming.xp
   saved.gear=Math.max(saved.gear||0,incoming.gear)
   saved.saved=!!(saved.saved||incoming.saved)
   if(incoming.chrono)saved.chrono=true
  }
 }
 p.shards+=q.shards;p.artifacts??={}
 for(const [id,count] of Object.entries(q.artifacts||{}))p.artifacts[id]=(p.artifacts[id]||0)+count
 p.guestFlights=(p.guestFlights||0)+g.flights
 p.guestBest=Math.max(p.guestBest||0,g.best||0)
 await db.query('UPDATE sheet_abyss_profiles SET progression=$2::jsonb WHERE subject=$1',[subject,JSON.stringify(p)])
 return ok({imported:true})
}
export async function guestOperation(pool,key,raw,roll,subject=null){
 const db=await pool.connect()
 try{
  await db.query('BEGIN')
  const done=async r=>{await db.query('COMMIT');return r}
  if(!subject&&raw?.action==='roll'){
   await db.query("DELETE FROM sheet_abyss_guests WHERE expires_at<now()")
   await db.query("INSERT INTO sheet_abyss_guests VALUES($1,$2::jsonb,now()+interval '30 days') ON CONFLICT DO NOTHING",[key,JSON.stringify(fresh())])
  }
  const g=(await db.query('SELECT state FROM sheet_abyss_guests WHERE token_hash=$1 AND expires_at>now() FOR UPDATE',[key])).rows[0]?.state
  if(subject){
   if(!g)return await done(ok({imported:false}))
   const result=await transfer(db,subject,g)
   await db.query('DELETE FROM sheet_abyss_guests WHERE token_hash=$1',[key])
   return await done(result)
  }
  if(!g)return await done(raw?.action==='profile'?profile(fresh()):denied)
  const result=guestStep(g,raw,Date.now(),roll)
  if(result.status===200&&raw.action!=='profile')await db.query("UPDATE sheet_abyss_guests SET state=$2::jsonb,expires_at=now()+interval '30 days' WHERE token_hash=$1",[key,JSON.stringify(g)])
  return await done(result)
 }catch(e){await db.query('ROLLBACK');throw e}finally{db.release()}
}
