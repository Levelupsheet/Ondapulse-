// Called under the same ordered pair lock as wing combat. One world per pair,
// one session-bound input channel per pilot. Space time stops during a visit.
import {expedition,stepExpedition,REST,HZ,worldFor} from './expedition-sim.js'
import {RACE_RULES} from '../quantum/src/sim.mjs'
import {raceRulesMatch,staleRace,layoutFor} from './wormhole.js'
import {leaveOrbit,endRace,touchingGate,NEUTRAL_INPUT,TICK_HZ} from './abyss-simulation.js'
import {saveProgress} from './abyss-progress.js'
import {logTrail} from './abyss-authority.js'
import {race,tick,order} from '../quantum/src/sim.mjs'
import {rollingGrid,circuitFor,unpackDrive} from '../quantum/src/wormhole.mjs'
import {factionsEnabled,stowGround} from './abyss-faction-store.js'

// One built route for each (circuit, layout) in recent use; a missing one is rebuilt from its key.
const tracks=new Map(),TRACKS=48
const keep=(key,c)=>{tracks.delete(key);tracks.set(key,c);if(tracks.size>TRACKS)tracks.delete(tracks.keys().next().value);return c}
const ok=data=>({status:200,data})
const denied={status:409,data:{error:'Wing checkpoint unavailable'}}
const idle=[0,0,0,0,0,0]
export function openTour(a,b,now){
 const first=a.simulation,second=b.simulation
 if(!first.touring||!second.touring||first.stage!==second.stage||[first,second].some(s=>s.status!=='active'||s.extract!==null))return false
 const e=first.encounter
 const land=e.phase==='choice'&&second.encounter.phase==='choice'&&first.tick>=e.finishUntil+8*TICK_HZ
 if(!land&&!(touchingGate(first)&&touchingGate(second)))return false
 for(const run of [a,b]){
  run.visit={duo:true,kind:land?'ground':'race',last:now,sequence:0,stage:first.stage}
  run.input={...NEUTRAL_INPUT}
 }
 return true
}
async function inventory(db,subject){
 const row=(await db.query('SELECT progression FROM sheet_abyss_profiles WHERE subject=$1 FOR UPDATE',[subject])).rows[0]
 return row.progression??{shards:0,hulls:{}}
}
export async function tourAction(db,row,other,action,now,view){
 const run=row.private_state,peer=other.private_state
 const {stage,op,seq}=action
 const v=run.visit,u=peer.visit
 if(!v){
  const prev=run.closedTour
  if(prev?.stage===stage&&prev.sequence===run.sequence&&['space','abort','raceFinish','raceExit','resume','input','activate','pause','land','raceStart','raceInput'].includes(op))
   return ok({space:view(run,peer),teamRank:prev.teamRank,rank:prev.rank,finished:!!prev.rank})
  return denied
 }
 if(!v.duo||!u?.duo||stage!==v.stage||u.stage!==stage||v.kind!==u.kind||now<v.last)return denied
 const ground=v.kind==='ground'
 if(ground===op.startsWith('race'))return denied
 const rows=row.id<other.id?[row,other]:[other,row]
 const pilots=rows.map(r=>r.private_state),visits=pilots.map(p=>p.visit)
 const host=visits[0],seat=visits.indexOf(v)
 const ships=pilots.map(p=>[p.ship.shipNum,p.ship.color])
 const exit=ground?op==='space'||op==='abort':op==='raceFinish'||op==='raceExit'
 if(!v.joined&&!exit){
  if(ground?op!=='land':op!=='raceStart')return denied
  v.joined=true
  if(ground){
   const profile=await inventory(db,row.subject)
   const suit=expedition(action.pilot||action.loadout,stage,profile.upgrades)
   v.suit=suit.player;v.suit.x=seat?1:-1;v.gear=suit.upgrades
   if(!host.world)host.world=suit
  }else if(!host.world){
   const id=circuitFor(stage)
   // The wing races one layout, chosen here once and sent to both pages.
   const layout=layoutFor(run,stage,now)
   const {c,...game}=rollingGrid(race(id,1,'Quick Race',1,ships),stage,layout)
   keep(id+':'+layout,c);host.world=game
  }
 }
 const g=host.world
 if(ground&&g&&visits.every(x=>x.suit)&&!g.ally){
  g.player=host.suit;g.ally=visits[1].suit;g.upgrades=host.gear;g.allyUpgrades=visits[1].gear
  for(const x of visits)delete x.suit
 }
 if(!ground&&op==='raceStart'){v.last=now;return ok({seat,ships,rules:RACE_RULES,layout:g.layout})}
 if(!ground&&op==='raceInput'&&!raceRulesMatch(action.rules))return staleRace
 if(ground&&op==='activate'){v.ready=true;v.paused=false;v.held=REST}
 if(ground&&op==='pause'){v.paused=true;v.held=REST}
 if(op==='input'||op==='raceInput'){
  if(!Number.isSafeInteger(seq)||seq<v.sequence||seq>v.sequence+1||v.done)return denied
  if(seq!==v.sequence){
   if(now-v.last<30&&v.sequence)return {status:429,data:{error:'Retry input'}}
   if(ground&&!v.ready)return denied
   if(!ground){
    try{
     if(action.drive.length)v.held=unpackDrive(action.drive.slice(-3))
    }catch{return denied}
    v.ready=true
   }
   v.sequence=seq
   if(visits.every(x=>x.ready)){
    const rate=ground?HZ:60
    const ticks=Math.min(15,Math.floor((now-(host.time??now))*rate/1000))
    host.time=ticks===15||!host.time?now:host.time+ticks*1000/rate
    const inputs=visits.map(x=>x.paused||x.done||now-x.last>400?ground?REST:idle:x.held??(ground?REST:idle))
    if(ground){
     if(g.phase==='landing')g.phase='active'
     for(let i=0;i<ticks;i++)stepExpedition(g,...inputs)
     if(g.phase==='extracted'&&!host.banked){
      for(const r of rows){
       const bag=await inventory(db,r.subject)
       bag.artifacts??={}
       for(const id of g.loot){
        const key=g.planet+'-v'+g.version+'-'+id
        bag.artifacts[key]=(bag.artifacts[key]||0)+1
       }
       const shards=Number(!!g.shardTaken)
       bag.shards=(bag.shards||0)+shards
       r.private_state.visit.receipt={shards,items:[...g.loot],id:r.id+'/'+stage,at:now}
       // Both pilots carry the Keeper's crystal home: one vault line each, keyed by their own run.
       if(factionsEnabled()){
        const loot=stowGround(bag,r.private_state.visit.receipt,stage)
        if(loot)r.private_state.visit.receipt.loot=loot
       }
       await saveProgress(db,r.subject,bag)
      }
      host.banked=true
     }
    }else{
     const id=circuitFor(stage)
     const key=id+':'+g.layout
     const live={...g,c:tracks.get(key)||keep(key,rollingGrid(race(id,1,'Quick Race',1,ships),stage,g.layout).c)}
     for(let i=0;i<ticks;i++)tick(live,inputs)
     // Clock, shots, mines and events all carry to the next batch.
     const {c:_course,...after}=live;Object.assign(g,after)
    }
   }
   if(ground)v.held=action.input
  }
 }
 v.last=now
 if(exit||now-u.last>60000){
  if(op==='space'&&!['failed','extracted'].includes(g?.phase))return denied
  if(op==='raceFinish'&&!g?.cars[seat].done)return denied
  v.done=op
  v.wait??=now
  if(!u.done&&now-u.last<=60000&&now-v.wait<35000&&!['abort','raceExit'].includes(op))return ok({waiting:true})
  const results=visits.map((x,i)=>!ground&&g?.cars[i].done?order(g).indexOf(g.cars[i])+1:0)
  const best=Math.min(...results.filter(Boolean))
  for(const [i,p] of pilots.entries()){
   const s=p.simulation
   if(ground)leaveOrbit(s)
   else {
    endRace(s,Number.isFinite(best),best)
    s.teamProgress=s.score-s.stageStart
   }
   p.lastAt=now;p.startedAt=now-Math.ceil(s.tick*1000/TICK_HZ)
   p.closedTour={stage,sequence:p.sequence,rank:results[i],teamRank:Number.isFinite(best)?best:0}
   logTrail(p,ground?{kind:'planet',stage,won:g?.phase==='extracted',shards:p.visit?.receipt?.shards||0,items:p.visit?.receipt?.items?.length||0,wing:true}:{kind:'race',stage,rank:results[i],wing:true})
   delete p.visit
  }
  return ok({space:view(run,peer),teamRank:run.closedTour.teamRank,rank:results[seat],finished:!!results[seat]})
 }
 if(!ground)return ok({sequence:v.sequence,cars:g.cars,t:g.t})
 const state={...g,player:g.ally&&seat?g.ally:v.suit||g.player,ally:seat?g.ally&&g.player:g.ally}
 return ok({state,sequence:v.sequence,ship:run.ship,receipt:v.receipt,paused:!!v.paused})
}
