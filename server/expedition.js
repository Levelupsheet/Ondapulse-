import {raceOperation} from './wormhole.js'
import {worldFor,HZ,expedition,controls,REST,stepExpedition,PILOT_IDS} from './expedition-sim.js'
import {inspectAuthority,MAX_INPUT_GAP_MS,logTrail} from './abyss-authority.js'
import {extractionOpen,leaveOrbit,NEUTRAL_INPUT,RULES_VERSION,TICK_HZ} from './abyss-simulation.js'
import {saveProgress} from './abyss-progress.js'
import {factionsEnabled,stowGround} from './abyss-faction-store.js'

export const PLANET_GRACE=90000
const ok=data=>({status:200,data}),reject=(status=409)=>({status,data:{error:'Expedition unavailable'}})
export function parseExpedition(body){
 if(!body||body.action!=='planet'||typeof body.runId!=='string'||!(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(body.runId)))return null
 const {op,stage,seq}=body
 if(!['offer','land','resume','activate','input','pause','abort','space','raceStart','raceExit','raceInput','raceFinish'].includes(op)||!Number.isSafeInteger(stage)||stage<1)return null
 // A landing names its pilot. A page from before the four kits names one of two loadouts instead.
 if(op==='land'&&(body.pilot===undefined?!['warden','scout'].includes(body.loadout):body.loadout!==undefined||!PILOT_IDS.includes(body.pilot)))return null
 if(op==='input'&&(!controls(body.input)||!Number.isSafeInteger(seq)||seq<1))return null
 if(op==='raceInput'&&(!Number.isSafeInteger(seq)||seq<1||typeof body.drive!=='string'||body.drive.length>720||body.drive.length%3||!/^[a-zA-Z0-9_-]*$/.test(body.drive)))return null
 if(body.rules!==undefined&&(!['raceInput','raceFinish','raceExit'].includes(op)||typeof body.rules!=='string'||!/^[a-z0-9-]{1,40}$/.test(body.rules)))return null
 const allowed=['action','runId','op','stage',...(op==='raceInput'?['seq','drive','rules']:['raceFinish','raceExit'].includes(op)?['rules']:op==='input'?['seq','input']:op==='land'?['loadout','pilot']:[])]
 return Object.keys(body).every(k=>allowed.includes(k))?body:null
}
function space(run){
 return ok({space:{...inspectAuthority(run),ship:run.ship,loaner:run.loaner},receipt:run.lastPlanet.receipt})
}
export function operatePlanet(run,body,now,inventory){
 const s=run.simulation,e=s.encounter,{op,stage}=body
 // A lost queue-leave response must not strand a solo flight. Never split a
 // live reservation. The same row lock serializes landing with matchmaking.
 if(run.match&&!run.match.next&&(!run.match.other||now>run.match.until||now-run.match.seen>9000))run.match=null
 if(run.partner||run.match||run.loaner||!e||e.version!==1||s.status!=='active'||run.runId!==body.runId)return reject()
 if(op.startsWith('race'))return raceOperation(run,body,now)
 if(run.visit?.race)return reject()
 if(!run.visit&&run.lastPlanet?.stage===stage){
  // A reload may have lost the successful departure response. Only replay
  // this checkpoint until the first space input arrives. Never rewind a run.
  const pending=run.lastPlanet.pending===run.sequence&&now>=run.lastAt&&now-run.lastAt<=PLANET_GRACE
  return op==='space'||op==='abort'||(op==='resume'&&pending)?space(run):reject()
 }
 // Rejoin one already safe, solo checkpoint. No combat frame, alternate
 // stage, queued extraction or second expedition can be rolled back here.
 if(op==='offer'){
  if(run.visit||e.phase!=='choice'||e.cleared!==stage||!e.nextStage||s.extract!==null||run.input.extract||
    run.input.use||now<run.lastAt||now-run.lastAt>PLANET_GRACE)return reject()
  if(run.rejoined===stage){
   if(run.rejoinSeq!==run.sequence||now-run.lastAt>MAX_INPUT_GAP_MS)return reject()
  }else{
   run.rejoined=stage;run.rejoinSeq=run.sequence
   run.startedAt=now-Math.ceil(s.tick*1000/TICK_HZ);run.lastAt=now;run.input={...NEUTRAL_INPUT}
   e.until=Math.max(e.until,s.tick+10*TICK_HZ)
  }
  return ok({space:{...inspectAuthority(run),ship:run.ship,loaner:false,resumedOffer:true}})
 }
 let visit=run.visit
 if(!visit){
  if(op!=='land'||!extractionOpen(s)||e.phase!=='choice'||stage!==e.cleared||s.extract!==null||
     now<run.lastAt||now-run.lastAt>MAX_INPUT_GAP_MS||s.tick+Math.ceil((now-run.lastAt)*TICK_HZ/1000)>=e.until)return reject()
  // The untouched private simulation is the checkpoint. No client-supplied ship or inventory values.
  visit=run.visit={version:1,stage,ship:{...run.ship},hp:s.player.hp,hullDamage:s.wear??s.player.maxHP-s.player.hp,
   onboard:s.loot,bankedAtEntry:inventory.shards,itemsAtEntry:{...inventory.artifacts},started:now,last:now,
   state:expedition(body.pilot||body.loadout,stage,inventory.upgrades),sequence:0,carry:0,held:{...REST},paused:false}
 }
 const g=visit.state
 if(visit.stage!==stage||g.planet!==worldFor(stage).id||g.version!==worldFor(stage).version||now<visit.last||now-visit.last>PLANET_GRACE)return reject()
 const view=()=>ok({state:g,ship:run.ship,sequence:visit.sequence,paused:visit.paused,receipt:visit.receipt})
 if(op==='input'){
  if(body.seq===visit.sequence)return view()
  if(body.seq!==visit.sequence+1||visit.paused||g.phase==='landing')return reject()
  if(now-visit.last<35)return reject(429)
  // Server time only. A broken connection suspends play, never backfills a long grind.
  const elapsed=now-visit.last
  if(elapsed>1500){visit.paused=true;visit.held={...REST}}
  else{
   visit.carry+=elapsed*HZ
   while(visit.carry>=1000){stepExpedition(g,visit.held);visit.carry-=1000}
   visit.held=controls(body.input)
  }
  visit.sequence=body.seq
  if(g.phase==='extracted'&&!visit.receipt){
   inventory.artifacts??={}
   for(const id of g.loot){
    const key=worldFor(stage).id+'-v'+worldFor(stage).version+'-'+id
    inventory.artifacts[key]=(inventory.artifacts[key]||0)+1
   }
   const shards=g.shardTaken?1:0
   inventory.shards=(inventory.shards??0)+shards
   visit.receipt={shards,id:run.runId+'/'+stage,items:[...g.loot],at:now}
  }
 }
 if(op==='activate'){
  if(g.phase==='landing')g.phase='active'
  if(visit.paused){visit.paused=false;visit.held={...REST}}
 }
 if(op==='pause'){visit.paused=true;visit.held={...REST}}
 if(op==='space'&&!['extracted','failed'].includes(g.phase))return reject()
 if(op==='space'||op==='abort'){
  run.lastPlanet={stage,receipt:visit.receipt??null,...(visit.receipt?{pending:run.sequence}:{})}
  logTrail(run,{kind:'planet',stage,won:g.phase==='extracted',shards:visit.receipt?.shards||0,items:visit.receipt?.items?.length||0})
  delete run.visit
  run.startedAt=now-Math.ceil(s.tick*1000/TICK_HZ);run.lastAt=now;run.input={...NEUTRAL_INPUT}
  leaveOrbit(s)
  return space(run)
 }
 if(op!=='resume'&&op!=='land'||visit.paused)visit.last=now
 return view()
}
// Called under the identity + session locks in the same transaction as space.
export async function planetOperation(db,subject,hash,body,now){
 const row=(await db.query("SELECT private_state FROM sheet_abyss_authoritative_runs WHERE subject=$1 AND session_hash=$2 AND id=$3 AND rules_version=$4 AND status='active' FOR UPDATE",[subject,hash,body.runId,RULES_VERSION])).rows[0]
 if(!row)return reject(404)
 const run=row.private_state
 if(!run.visit&&process.env.ABYSS_PLANET_V1!=='1'&&!run.lastPlanet)return reject(403)
 if(!run.visit&&['land','raceStart'].includes(body.op)&&process.env.ABYSS_PLANET_V1!=='1')return reject(403)
 const prior=run.visit?.receipt
 const profile=(await db.query('SELECT progression FROM sheet_abyss_profiles WHERE subject=$1 FOR UPDATE',[subject])).rows[0]
 if(!profile)return reject(404)
 const inventory=profile.progression??{hulls:{},shards:0}
 const result=operatePlanet(run,body,now,inventory)
 if(result.status!==200)return result
 if(!prior&&run.visit?.receipt){
  // Same transaction as the receipt: the boss crystal is stowed in the pilot's vault with it,
  // or not at all. It becomes faction XP when the pilot deposits it in the hangar.
  if(factionsEnabled()){
   const loot=stowGround(inventory,run.visit.receipt,run.visit.stage)
   if(loot)run.visit.receipt.loot=loot
  }
  await saveProgress(db,subject,inventory)
 }
 await db.query("UPDATE sheet_abyss_authoritative_runs SET private_state=$2::jsonb,updated_at=clock_timestamp() WHERE id=$1 AND status='active'",[body.runId,JSON.stringify(run)])
 return result
}
