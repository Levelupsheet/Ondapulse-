// The planet's side of the effect kit (docs/abyss/EFFECT_KIT.md, integration step 1).
//
// It reads the frame the authority sent and starts effects; it decides nothing. Shape, size and
// release tick of every attack come from `enemy.warn` and `events` exactly as the simulation wrote
// them. A telegraph is spawned to end on `warn.at`; if the warn disappears before that tick the
// attack was cancelled and the telegraph is stopped. Releases, hits and deaths wait for the
// simulation's own event (or for the body to leave the list).
//
// Clock. The simulation runs at 30 Hz and reaches the page at about 12 Hz online; the kit counts
// 60 ticks a second. One simulation tick is two kit ticks, and the kit's clock runs smoothly on
// frame time, held to within a few ticks of the newest simulation tick.
//
// Nothing here allocates on the GPU: every call writes into the kit's pools.
import {map} from './destination.js'
import {KEEPER,ROSTER} from '../../server/expedition-sim.js'
import {GROUND_EFFECTS,K} from './ground-effects.js'
import {PILOT_COLOURS} from './ground-kit.js'
import {ROSTER_ACCENT} from './roster'
import type {Fx} from './fx/kit'
import type {Frame} from './outpost'

/** The planet's effect table (ground-effects.js): the shared effects with its telegraphs on the
 *  simulation's clock, and the looks only the ground fight needs. */
export {GROUND_EFFECTS}
const AMBER=0xffa53c,RED=0xff2a44,CYAN=0x58f0ff,GOLD=0xffd25a,VIOLET=0xbb6aff,MEND=0x6fffa0

type Vec={x:number,y:number,z:number}
type Warn=NonNullable<Frame['enemies'][number]['warn']>
type Lead={at:number,kind:string,handles:number[],seen:number,start:number,ax:number,az:number,width:number,
 from:{x:number,z:number}|null,to:{x:number,z:number}|null,length:number}
const impactTint=map.id==='rime-3'?0x60baff:map.id==='cinder-7'?0xff5023:0xff8747
const impactEdge=map.id==='rime-3'?0x2a6cff:0xff7a2a
// Colour by who made an event: the hostiles' own tint, mending green, the Keeper's violet, and for
// everything a pilot does that pilot's colour family (ground-kit.js).
const HOSTILE=new Set(['impact','sweep','spark','pool','vent','blast','panel','panelfire','spin','grab','arrival'])
const FAMILY=PILOT_COLOURS as Record<string,readonly number[]>
// Attacks that end with the attacker landing on the mark, and ones that throw something at it.
const LANDS=new Set(['leap','pounce']),LOBS=new Set(['mortar','lob'])
const SMALL=new Set(['sentry','swarmling','sapper'])
// How each roster type goes down: the effect, its size, and how high off the floor it starts.
const FALLS:Record<string,[string,number,number]>={shieldbearer:['roster.death',1.5,1.2],lobber:['roster.splat',1.3,1],stalker:['roster.death',1.1,.8],
 swarmling:['roster.splat',.7,.3],sapper:['roster.death',.9,1.4],warder:['roster.shatter',1.4,2.6]}
const SPIN_WIDTH:number=(KEEPER as any).spin?.width??.9

export function groundFx(fx:Fx){
 const a:Vec={x:0,y:0,z:0},b:Vec={x:0,y:0,z:0}
 const at=(v:Vec,x:number,y:number,z:number)=>{v.x=x;v.y=y;v.z=z;return v}
 const leads=new Map<number,Lead>()
 const bodies=new Map<number,{x:number,z:number,type:string,hit:number,seen:number}>()
 const flights=new Map<number,{handle:number,seen:number}>()
 // The Keeper's turning arm: the simulation gives where it starts, which way and how fast it turns.
 type Turn={x:number,z:number,reach:number,yaw:number,rate:number,start:number,end:number,handle:number}
 const turns=new Map<number,Turn>()
 // Where each announced attack will land, so an impact event can be told apart (a leap from a shell).
 const landings:{x:number,z:number,kind:string,at:number}[]=Array.from({length:32},()=>({x:0,z:0,kind:'',at:-1e9}))
 let landing=0
 let clock=-1,lastTick=-1,frame=0,seenEvent=0,hurt=0,defeat='',breaking=false,reduced:boolean|null=null,primed=false
 function forget(){
  fx.reset();leads.clear();bodies.clear();flights.clear();turns.clear()
  for(const l of landings)l.at=-1e9
  seenEvent=0;hurt=0;defeat='';breaking=false;primed=false
 }
 function mark(x:number,z:number,kind:string,tick:number){
  const l=landings[landing];landing=(landing+1)%landings.length
  l.x=x;l.z=z;l.kind=kind;l.at=tick
 }
 const landed=(x:number,z:number,tick:number)=>{
  for(const l of landings)if(l.x===x&&l.z===z&&Math.abs(tick-l.at)<=2)return l.kind
  return null
 }
 function announce(e:Frame['enemies'][number],w:Warn,g:Frame):Lead{
  const tick=g.tick,start=tick*K,ticks=Math.max(1,(w.at-tick)*K),p=g.player
  const lead:Lead={at:w.at,kind:w.kind||'',handles:[],seen:frame,start,ax:0,az:0,width:.55,from:w.from||null,to:w.to||null,length:0}
  // The shape comes from what the warning carries, so a hostile this file has never heard of
  // still shows its attack: a lane for a run, a tracking lane for an aimed shot, an arc, or circles.
  const shape=(w as {shape?:string}).shape
  if(shape&&shape!=='circles'){
   // ---------- bosses: a warning that says its shape is drawn as that shape ----------
   // Lines (a rail, a fan, a lash, the lane of a rush) and a cone are the kit's telegraphs; the
   // ring, the flood and what a boss does to itself are ground-bosses.ts.
   const lines=(w as {lines?:{x:number,z:number,x2:number,z2:number}[]}).lines,width=(w as {width?:number}).width||.6
   if(shape==='lines'&&lines){
    lead.kind='lines';lead.width=width;lead.ax=lines[0].x2;lead.az=lines[0].z2
    for(const l of lines)lead.handles.push(fx.spawn('ground.telegraph.lane',{position:at(a,l.x,0,l.z),to:at(b,l.x2,0,l.z2),radius:width,ticks,tick:start}))
   }else if(shape==='cone'&&w.from&&w.reach&&w.yaw!==undefined)
    lead.handles.push(fx.spawn('ground.telegraph.cone',{position:at(a,w.from.x,0,w.from.z),direction:w.yaw,radius:w.reach,half:w.half||.95,ticks,tick:start}))
   return lead
  }
  if(w.kind==='charge'&&w.from&&w.to){
   lead.length=Math.hypot(w.to.x-w.from.x,w.to.z-w.from.z)
   lead.handles.push(fx.spawn('ground.telegraph.lane',{position:at(a,w.from.x,0,w.from.z),to:at(b,w.to.x,0,w.to.z),radius:w.areas[0]?.r??1.05,ticks,tick:start}))
  }else if(!w.areas.length&&w.kind){
   // A warder's orb is wider than a sentry's bolt: the lane is as wide as what will fly down it.
   lead.kind='aim';lead.ax=p.x;lead.az=p.z;lead.width=w.kind==='orb'?ROSTER.warder.orb.r:.55
   lead.handles.push(fx.spawn('ground.telegraph.lane',{position:at(a,e.x,0,e.z),to:at(b,p.x,0,p.z),radius:lead.width,ticks,tick:start}))
  }else if(w.reach&&w.yaw!==undefined&&e.type!=='keeper'){
   // The arc's centre is where the simulation measured it from, not the smoothed body.
   const reach=w.reach,yaw=w.yaw,mid=w.areas.length===3?w.areas[1]:null
   const cx=mid?mid.x-Math.sin(yaw)*reach*.62:e.x,cz=mid?mid.z-Math.cos(yaw)*reach*.62:e.z
   lead.handles.push(fx.spawn('ground.telegraph.cone',{position:at(a,cx,0,cz),direction:yaw,radius:reach,half:w.half||.95,ticks,tick:start}))
  }else for(const area of w.areas){
   lead.handles.push(fx.spawn('ground.telegraph.circle',{position:at(a,area.x,0,area.z),radius:area.r,ticks,tick:start}))
   mark(area.x,area.z,w.kind||'',w.at)
   // The shell is in the air for the whole lead; its landing waits for the simulation's impact.
   if(LOBS.has(w.kind||'')||w.kind==='barrage'&&w.from)lead.handles.push(fx.spawn('ground.mortar#shell',{position:at(a,e.x,1.7,e.z),to:at(b,area.x,.1,area.z),radius:area.r,ticks,tick:start,color:impactTint,color2:impactEdge}))
  }
  return lead
 }
 function cancel(lead:Lead){for(const h of lead.handles)fx.stop(h)}
 const nearest=(g:Frame,x:number,z:number)=>g.ally&&Math.hypot(g.ally.x-x,g.ally.z-z)<Math.hypot(g.player.x-x,g.player.z-z)?g.ally:g.player
 function event(e:Frame['events'][number],g:Frame){
  const tick=e.start*K,life=e.end-e.start
  // The pilot an event belongs to is the one standing where it started.
  const who=e.from?nearest(g,e.from[0],e.from[1]):nearest(g,e.x,e.z),mine=FAMILY[who.kit||'']||FAMILY.vanguard
  const c=HOSTILE.has(e.kind)?impactTint:e.kind==='heal'||e.kind==='orb'?MEND:e.kind==='shift'||e.kind==='surge'?VIOLET:e.kind==='salvage'?0xffb553:mine[0]
  // ---------- bosses: a known kind with a `look` of its own (ground-bosses.ts draws the rest) ----------
  const look=(e as {look?:string}).look
  if(look){
   if(look==='rush'&&e.from)fx.spawn('ground.charge.streak',{position:at(a,e.from[0],0,e.from[1]),to:at(b,e.x,0,e.z),ticks:Math.max(4,life*K),tick})
   else if(look==='lash'&&e.from){
    fx.spawn('ground.zone.lane',{position:at(a,e.from[0],0,e.from[1]),to:at(b,e.x,0,e.z),radius:e.radius,ticks:Math.max(8,life*K),tick,color:AMBER,color2:RED})
    fx.spawn('ground.bolt',{position:at(a,e.from[0],2.2,e.from[1]),to:at(b,e.x,.6,e.z),ticks:4,radius:.8,scale:1.3,tick,color:0xff6a1e,color2:0xffe08a})
   }else if(look==='crash'){
    fx.spawn('hit.spark',{position:at(a,e.x,1.2,e.z),scale:2.4,tick,variant:'rock'})
    fx.spawn('ground.leap.land',{position:at(a,e.x,0,e.z),radius:e.radius,tick,color:GOLD,color2:0xffffff})
   }else if(look==='brood')fx.spawn('shield.up',{position:at(a,e.x,1.2,e.z),radius:e.radius,tick,color:0xff6a1e})
   else if(look==='ring')fx.spawn('ground.leap.land',{position:at(a,e.x,0,e.z),radius:3,tick,color:AMBER,color2:RED})
   else if(look==='flood')fx.spawn('shield.up',{position:at(a,e.x,.3,e.z),radius:6,tick,color:0xbfe9ff})
   return
  }
  switch(e.kind){
   case 'dodge':{
    if(e.radius>2){fx.spawn('shield.up',{position:at(a,e.x,.1,e.z),radius:e.radius,tick,color:CYAN});return}
    // The simulation moves the suit in the tick it writes the event: the streak ends where the suit is.
    if(Math.hypot(who.x-e.x,who.z-e.z)<7){
     // Each kit's dodge in its own colours: the roll's pale streak, the charge's broad one, the
     // shadow step that leaves the air closing behind it (the flame dash is `trail`).
     const kit=who.kit||''
     fx.spawn('pilot.dodge',{position:at(a,e.x,0,e.z),to:at(b,who.x,0,who.z),ticks:8,tick,color:mine[0],color2:mine[1],scale:kit==='bulwark'?1.6:1})
     if(kit==='wraith')fx.spawn('pilot.vanish',{position:at(a,e.x,.1,e.z),tick,color:mine[0],color2:mine[1]})
    }
    return
   }
   case 'dashstrike':
    if(e.from)fx.spawn('pilot.dodge',{position:at(a,e.from[0],.15,e.from[1]),to:at(b,e.x,.15,e.z),ticks:6,tick,color:GOLD,color2:0xffffff,scale:1.25})
    return
   case 'cut':case 'blink':
    // A dash of Thousand cuts, or a blink strike: gone from one spot, a streak with after-images, a cut at the other.
    if(e.from){
     fx.spawn('pilot.vanish',{position:at(a,e.from[0],.1,e.from[1]),tick,color:mine[0],color2:mine[1]})
     fx.spawn('pilot.cut',{position:at(a,e.from[0],.15,e.from[1]),to:at(b,e.x,.15,e.z),ticks:e.kind==='cut'?5:7,tick,color:mine[0],color2:mine[1]})
     fx.spawn('ground.melee.slash',{position:at(a,e.x,.7,e.z),direction:Math.atan2(e.x-e.from[0],e.z-e.from[1])+Math.PI,radius:e.kind==='cut'?2.2:2.6,half:1.1,flip:(e.id||0)%2===1,tick:tick+(e.kind==='cut'?4:6),
      color:mine[0],color2:0xffffff})
    }
    return
   case 'flurry':
    fx.spawn('pilot.flurry',{position:at(a,e.x,.1,e.z),radius:e.radius,ticks:16,tick,color:mine[0],color2:mine[1]})
    return
   case 'arc':
    // A carbine round (or one of Siege mode's, heavier).
    if(e.from)fx.spawn('pilot.carbine',{position:at(a,e.from[0],1.4,e.from[1]),to:at(b,e.x,1.2,e.z),ticks:3,tick,color:mine[0],color2:0xffffff,scale:who.kit==='bulwark'?1.5:1})
    return
   case 'knife':
    if(e.from)fx.spawn('pilot.knife',{position:at(a,e.from[0],1.3,e.from[1]),to:at(b,e.x,1.2,e.z),ticks:7,tick,color:mine[0],color2:mine[1]})
    return
   case 'cinder':
    if(e.from)fx.spawn('pilot.cinder',{position:at(a,e.from[0],1.4,e.from[1]),to:at(b,e.x,1.1,e.z),ticks:7,tick,color:mine[0],color2:mine[1]})
    return
   case 'drone':
    // The craft and its tracer are ground-looks.ts; this is the round landing on the mark.
    fx.spawn('pilot.drone.mark',{position:at(a,e.x,1.1,e.z),tick:tick+2,color:FAMILY.vanguard[0],color2:FAMILY.vanguard[1]})
    return
   case 'slamwind':
    fx.spawn('pilot.slam.wind',{position:at(a,e.x,0,e.z),direction:e.yaw||0,radius:e.radius,half:e.half||.7,ticks:Math.max(2,life*K),tick,color:mine[0],color2:mine[1]})
    return
   case 'trail':
    // The flame dash itself; the burning wake it leaves is state.zones (groundwork.ts).
    if(e.from)fx.spawn('pilot.dodge',{position:at(a,e.from[0],.15,e.from[1]),to:at(b,e.x,.15,e.z),ticks:8,tick,color:mine[0],color2:mine[1],scale:1.3})
    return
   case 'bash':
    fx.spawn('ground.melee.slash',{position:at(a,e.x,.7,e.z),direction:e.yaw||0,radius:e.radius*1.1,half:.8,tick,color:mine[0],color2:0xffffff})
    fx.spawn('hit.spark',{position:at(a,e.x+Math.sin(e.yaw||0)*1.5,1.2,e.z+Math.cos(e.yaw||0)*1.5),direction:e.yaw||0,scale:1.4,tick,variant:'metal'})
    return
   case 'slam':
    // The seismic slam lands: the arc the rules tested, and the floor answering.
    fx.spawn('ground.melee.slash',{position:at(a,e.x,.3,e.z),direction:e.yaw||0,radius:e.radius*1.1,half:e.half||.7,tick,color:mine[0],color2:0xffffff})
    fx.spawn('ground.leap.land',{position:at(a,e.x+Math.sin(e.yaw||0)*e.radius*.5,0,e.z+Math.cos(e.yaw||0)*e.radius*.5),radius:e.radius*.6,tick,color:mine[0],color2:mine[1]})
    return
   case 'flame':
    fx.spawn('ground.flame.cone',{position:at(a,e.x+Math.sin(e.yaw||0)*.6,0,e.z+Math.cos(e.yaw||0)*.6),direction:e.yaw||0,radius:e.radius,tick,color:0xffa53c,color2:0xff3a10})
    return
   case 'slug':
    if(e.from){
     fx.spawn('ground.bolt',{position:at(a,e.from[0],1.4,e.from[1]),to:at(b,e.x,1.2,e.z),ticks:4,radius:Math.max(1,e.radius),scale:1.8,tick,color:mine[0],color2:0xffffff})
     fx.spawn('ground.mark',{position:at(a,e.x,0,e.z),radius:Math.max(1,e.radius)*1.3,ticks:12,tick:tick+4,color:mine[0]})
    }
    return
   case 'arrival':
    // A door, a pod or a burrow: the spot is marked for the whole warning the rules give.
    fx.spawn('ground.arrival',{position:at(a,e.x,0,e.z),radius:e.radius,ticks:Math.max(2,life*K),tick,color:RED,color2:AMBER})
    return
   case 'grab':
    fx.spawn('ground.mark',{position:at(a,e.x,0,e.z),radius:e.radius,ticks:14,tick,color:RED})
    if(e.hit)fx.spawn('hit.spark',{position:at(a,e.x,1.2,e.z),scale:1.5,tick,color:0xff6a5a,color2:RED})
    return
   // These leave something in the state (a pool, an orb, a wall, a painted line): groundwork.ts
   // draws that for as long as it lasts, so the event is only the moment it appears.
   case 'pool':fx.spawn('ground.mark',{position:at(a,e.x,0,e.z),radius:e.radius,ticks:16,tick,color:AMBER});return
   case 'orb':fx.spawn('pickup.collect',{position:at(a,e.x,.8,e.z),radius:.8,tick,color:MEND});return
   case 'bastion':case 'firewall':fx.spawn('ground.mark',{position:at(a,e.x,0,e.z),radius:e.radius,ticks:14,tick,color:mine[0]});return
   case 'lancepaint':
    fx.spawn('shield.up',{position:at(a,who.x,.9,who.z),radius:1.2,tick,color:mine[0]})
    return
   case 'lancefire':
    if(e.from)fx.spawn('ground.lance.fire',{position:at(a,e.from[0],1.1,e.from[1]),to:at(b,e.x,1.1,e.z),radius:Math.max(1,e.radius),ticks:Math.max(8,life*K-8),tick,color:mine[0],color2:0xffffff})
    return
   case 'slash':{
    const finisher=e.step===3
    fx.spawn('ground.melee.slash',{position:at(a,e.x,.6,e.z),direction:e.yaw||0,radius:e.radius,half:finisher?1.2:1.05,flip:e.step===2,tick,
     color:finisher?GOLD:CYAN,color2:0xffffff})
    return
   }
   case 'sweep':
    // The blade's outer edge runs along the reach the simulation tested.
    fx.spawn('ground.melee.slash',{position:at(a,e.x,.2,e.z),direction:e.yaw||0,radius:e.radius*1.14,half:e.half||.95,tick,color:RED,color2:AMBER})
    return
   case 'impact':case 'blast':case 'meteor':{
    if(e.radius>=5){
     // The Keeper's last blast: part of boss.death when that is playing.
     if(!breaking)fx.spawn('death.large',{position:at(a,e.x,1,e.z),radius:2.6,tick,color:impactTint,color2:impactEdge})
     return
    }
    const kind=landed(e.x,e.z,e.start)
    // A pilot's grenade or meteor landing where its zone said, in that pilot's colours.
    if(kind==='frag'||kind==='meteor'||e.kind==='meteor'){
     fx.spawn('ground.mortar#impact',{position:at(a,e.x,0,e.z),radius:e.radius,tick,color:mine[0],color2:mine[1]})
     if(e.kind==='meteor')fx.spawn('death.large',{position:at(a,e.x,.8,e.z),radius:e.radius,tick,color:mine[1],color2:mine[0]})
     return
    }
    if(kind===null&&e.radius<1){fx.spawn('hit.spark',{position:at(a,e.x,1.2,e.z),tick,variant:e.hit?'metal':'rock'});return}
    if(kind!==null&&LANDS.has(kind))fx.spawn('ground.leap.land',{position:at(a,e.x,0,e.z),radius:e.radius,tick,color:AMBER,color2:RED})
    else fx.spawn('ground.mortar#impact',{position:at(a,e.x,0,e.z),radius:e.radius,tick,color:c,color2:e.kind==='impact'?impactEdge:0xff7a2a})
    return
   }
   case 'spark':fx.spawn('hit.spark',{position:at(a,e.x,1.25,e.z),tick,variant:'rock'});return
   case 'block':fx.spawn('hit.spark',{position:at(a,e.x,1.3,e.z),direction:(e.yaw||0)+Math.PI,tick,variant:'shield'});return
   case 'shieldbreak':
    fx.spawn('hit.spark',{position:at(a,e.x,1.3,e.z),scale:2,tick,variant:'shield'})
    fx.spawn('ground.mark',{position:at(a,e.x,0,e.z),radius:e.radius,ticks:14,tick,color:0x9fe0ff})
    return
   case 'rail':
    if(e.from)fx.spawn('ground.bolt',{position:at(a,e.from[0],1.4,e.from[1]),to:at(b,e.x,1.4,e.z),ticks:5,radius:1.3,scale:1.7,tick,color:0xc58cff,color2:0xffffff})
    return
   case 'pulse':case 'surge':case 'nova':
    fx.spawn('pilot.pulse',{position:at(a,e.x,0,e.z),radius:e.radius,ticks:Math.max(16,Math.min(60,life*K)),tick,color:c});return
   case 'salvage':case 'heal':fx.spawn('pickup.collect',{position:at(a,e.x,.7,e.z),radius:e.radius,tick,color:c});return
   case 'shift':
    // The Keeper's change of phase. Its defeat writes the same event; boss.death covers that one.
    if(!(g.defeat&&g.defeat.tick===e.start))fx.spawn('shield.up',{position:at(a,e.x,.2,e.z),radius:e.radius,tick,color:VIOLET})
    return
   case 'vent':fx.spawn('ground.leap.land',{position:at(a,e.x,0,e.z),radius:e.radius,tick,color:CYAN,color2:GOLD});return
   // Something a suit switches on: it goes with the pilot, so it is a flourish, not marked ground.
   case 'siege':case 'veil':case 'overheat':case 'dronecall':
    fx.spawn('shield.up',{position:at(a,e.x,.9,e.z),radius:Math.max(1.2,e.radius),tick,color:c});return
   case 'panel':
    // A strip of floor about to fire: a hostile lane with the lead the simulation gave it.
    if(e.from)fx.spawn('ground.telegraph.aim',{position:at(a,e.from[0],0,e.from[1]),to:at(b,e.x,0,e.z),radius:e.radius,ticks:Math.max(1,life*K),tick})
    return
   case 'panelfire':
    // The strip fires along its whole length at once: the lane itself, lit and draining.
    if(e.from)fx.spawn('ground.zone.lane',{position:at(a,e.from[0],0,e.from[1]),to:at(b,e.x,0,e.z),radius:e.radius,ticks:Math.max(8,life*K),tick,color:AMBER,color2:RED})
    return
   case 'spin':{
    const turn=e as typeof e&{dir?:number,rate?:number}
    if(e.id)turns.set(e.id,{x:e.x,z:e.z,reach:e.radius,yaw:e.yaw||0,rate:(turn.dir||1)*(turn.rate||0),start:e.start,end:e.end,handle:0})
    return
   }
   case 'frag':
    // The grenade in the air. Where it lands is state.zones (groundwork.ts); its burst is `blast`.
    if(e.from)fx.spawn('ground.mortar#shell',{position:at(a,e.from[0],1.5,e.from[1]),to:at(b,e.x,.1,e.z),radius:e.radius,ticks:life*K,tick,color:c,color2:0xffffff})
    return
   case 'meteormark':
    // Called down: the mark and the falling body are state.zones; this is the call.
    fx.spawn('shield.up',{position:at(a,who.x,.9,who.z),radius:1.1,tick,color:mine[0]})
    return
  }
  // Every other kind is drawn from its data alone, so a new ability or hostile is never invisible.
  if(e.from){
   if(life>12)fx.spawn('ground.zone.lane',{position:at(a,e.from[0],0,e.from[1]),to:at(b,e.x,0,e.z),radius:Math.max(.3,e.radius),ticks:life*K,tick,color:c,color2:c})
   else fx.spawn('ground.bolt',{position:at(a,e.from[0],1.4,e.from[1]),to:at(b,e.x,1.2,e.z),ticks:4,radius:Math.max(.7,e.radius),scale:e.radius>.6?1.4:1,tick,color:c,color2:c===CYAN?0x2a8cff:0xffffff})
  }else if(e.yaw!==undefined){
   if(life>14&&e.half!==undefined)fx.spawn('ground.zone.cone',{position:at(a,e.x,0,e.z),direction:e.yaw,radius:e.radius,half:e.half,ticks:life*K,tick,color:c,color2:c})
   else if(life>14){
    // A wall across the heading: the event's radius is half its length.
    const sx=Math.cos(e.yaw)*e.radius,sz=-Math.sin(e.yaw)*e.radius
    fx.spawn('ground.zone.lane',{position:at(a,e.x+sx,0,e.z+sz),to:at(b,e.x-sx,0,e.z-sz),radius:.45,ticks:life*K,tick,color:c,color2:c})
   }else fx.spawn('ground.melee.slash',{position:at(a,e.x,.5,e.z),direction:e.yaw,radius:e.radius*1.14,half:e.half||1.05,tick,color:c,color2:0xffffff})
  }else if(life>24)fx.spawn('ground.zone.circle',{position:at(a,e.x,0,e.z),radius:e.radius,ticks:life*K,tick,color:c,color2:c})
  else fx.spawn('ground.mark',{position:at(a,e.x,0,e.z),radius:e.radius,ticks:Math.max(10,Math.min(40,life*K)),tick,color:c})
 }
 /** Read one frame. Call before the camera is posed (it sets `fx.camera`) and before the render. */
 function update(g:Frame,dt:number,motion:boolean){
  const tick=g.tick
  if(lastTick<0||tick<lastTick||tick-lastTick>100){forget();clock=tick*K}
  lastTick=tick;frame++
  if(reduced!==!motion){reduced=!motion;fx.setReducedMotion(reduced)}
  // Run on frame time, never more than three kit ticks ahead of the newest simulation tick.
  clock=Math.min(tick*K+3,Math.max(clock+Math.min(.1,Math.max(0,dt))*60,tick*K-6))
  const p=g.player,fight=g.phase==='active'||g.phase==='return'
  // ---------- telegraphs ----------
  for(const e of g.enemies){
   const w=e.warn
   if(!w||w.at<=tick)continue
   let lead=leads.get(e.id)
   if(!lead||lead.at!==w.at){
    if(lead)cancel(lead)
    lead=announce(e,w,g);leads.set(e.id,lead)
   }else if(lead.kind==='aim'&&Math.hypot(p.x-lead.ax,p.z-lead.az)>.3){
    // Follow the pilot: lay the lane again on its original clock.
    cancel(lead);lead.handles.length=0;lead.ax=p.x;lead.az=p.z
    lead.handles.push(fx.spawn('ground.telegraph.aim',{position:at(a,e.x,0,e.z),to:at(b,p.x,0,p.z),radius:lead.width,ticks:Math.max(1,lead.at*K-lead.start),tick:lead.start}))
   }
   else if(lead.kind==='lines'){
    // The Matriarch's lane follows the pilot until it locks: lay it again on its original clock.
    const l=(w as {lines?:{x:number,z:number,x2:number,z2:number}[]}).lines?.[0]
    if(l&&Math.hypot(l.x2-lead.ax,l.z2-lead.az)>.25){
     cancel(lead);lead.handles.length=0;lead.ax=l.x2;lead.az=l.z2
     lead.handles.push(fx.spawn('ground.telegraph.lane',{position:at(a,l.x,0,l.z),to:at(b,l.x2,0,l.z2),radius:lead.width,ticks:Math.max(1,lead.at*K-lead.start),tick:lead.start}))
    }
   }
   lead.seen=frame
  }
  for(const [id,lead] of leads){
   if(lead.seen===frame)continue
   leads.delete(id)
   // Gone before its tick: staggered, killed or a change of phase. Nothing is released.
   if(tick<lead.at){cancel(lead);continue}
   if(lead.kind==='charge'&&lead.from&&lead.to&&tick-lead.at<12)
    fx.spawn('ground.charge.streak',{position:at(a,lead.from.x,0,lead.from.z),to:at(b,lead.to.x,0,lead.to.z),ticks:Math.max(4,Math.round(lead.length/1.3)*K),tick:lead.at*K})
  }
  // A grenade or a meteor on its way: remember the spot, so its burst is known for the pilot's own.
  if(g.zones)for(const z of g.zones)if((z.kind==='frag'||z.kind==='meteor')&&z.at!==undefined&&landed(z.x,z.z,z.at)!==z.kind)mark(z.x,z.z,z.kind,z.at)
  // ---------- bolts in flight ----------
  if(g.shots)for(const s of g.shots){
   let flight=flights.get(s.id)
   if(!flight){
    const left=Math.max(1,Math.min(150,(s.end??tick+16)-tick)),size=Math.max(1,(s.r||.55)/.55)
    fx.spawn('ground.bolt#muzzle',{position:at(a,s.x,1.25,s.z),tick:tick*K,color:impactTint,scale:size})
    flight={seen:frame,handle:fx.spawn('ground.bolt.flight',{position:at(a,s.x,1.25,s.z),to:at(b,s.x+s.vx*left,1.25,s.z+s.vz*left),ticks:left*K,tick:tick*K,color:impactTint,color2:impactEdge,scale:size})}
    flights.set(s.id,flight)
   }
   flight.seen=frame
  }
  for(const [id,flight] of flights)if(flight.seen!==frame){fx.stop(flight.handle);flights.delete(id)}
  // ---------- the Keeper's fall ----------
  const d=g.defeat
  if(d){
   const key=d.id+'/'+d.tick
   if(defeat!==key){
    defeat=key
    // The simulation's blast comes 35 ticks after the fall; the break-up is timed to end on it.
    breaking=tick-d.tick<35
    if(breaking)fx.spawn('boss.death',{position:at(a,d.x,1.2,d.z),radius:3.2,tick:(d.tick+35)*K-110,color:impactTint,color2:impactEdge})
   }
  }else{defeat='';breaking=false}
  // ---------- events, each once ----------
  let newest=seenEvent
  for(let i=0;i<g.events.length;i++){
   const e=g.events[i],id=e.id??e.start*32+i+1
   if(id<=seenEvent)continue
   if(id>newest)newest=id
   // A frame that resumes a visit carries events that are already half over.
   if(fight&&tick-e.start<=12)event(e,g)
  }
  seenEvent=newest
  // ---------- hits and deaths ----------
  for(const e of g.enemies){
   let body=bodies.get(e.id)
   if(!body){body={x:e.x,z:e.z,type:e.type,hit:e.hit,seen:frame};bodies.set(e.id,body)}
   else if(e.hit>body.hit&&e.hit>tick){
    const boss=e.type==='keeper'
    fx.spawn('hit.spark',{position:at(a,e.x,boss?1.9:1.25,e.z),direction:Math.atan2(e.x-p.x,e.z-p.z),scale:boss?1.5:1,variant:'metal',tick:(e.hit-4)*K})
   }
   body.x=e.x;body.z=e.z;body.hit=e.hit;body.seen=frame
  }
  for(const [id,body] of bodies){
   if(body.seen===frame)continue
   bodies.delete(id)
   if(!primed||!fight||body.type==='keeper')continue
   // The roster goes down in its own colour and its own way; its parts are ground-looks.ts.
   const fall=FALLS[body.type]
   if(fall){fx.spawn(fall[0],{position:at(a,body.x,fall[2],body.z),radius:fall[1],tick:tick*K,color:ROSTER_ACCENT[body.type],color2:0xffffff});continue}
   const name=body.type==='elite'?'death.large':SMALL.has(body.type)?'death.small':'death.medium'
   fx.spawn(name,{position:at(a,body.x,body.type==='elite'?1.3:1,body.z),tick:tick*K,color:impactTint,color2:impactEdge})
  }
  if(p.hurt>hurt&&p.hurt>tick&&primed)fx.spawn('hit.spark',{position:at(a,p.x,1.2,p.z),direction:p.yaw+Math.PI,scale:1.2,tick:(p.hurt-8)*K,color:0xff6a5a,color2:RED})
  hurt=p.hurt;primed=true
  for(const [id,turn] of turns){
   // Laid again each frame at the angle the simulation's formula gives for this moment.
   if(turn.handle)fx.stop(turn.handle)
   const now=clock/K
   if(now>=turn.end||g.defeat||!g.enemies.some(e=>e.type==='keeper')){turns.delete(id);continue}
   const angle=turn.yaw+turn.rate*Math.max(0,now-turn.start)
   turn.handle=fx.spawn('ground.zone.lane',{position:at(a,turn.x,0,turn.z),to:at(b,turn.x+Math.sin(angle)*turn.reach,0,turn.z+Math.cos(angle)*turn.reach),
    radius:SPIN_WIDTH,ticks:(turn.end-turn.start)*K,tick:turn.start*K,color:RED,color2:AMBER})
  }
  fx.update(Math.floor(clock),clock-Math.floor(clock))
  // Sound and haptics are data for the audio layer (integration step 4); nothing plays them yet.
  fx.cues()
 }
 return {update,
  /** Ticks of hit-stop left. It holds poses only: the simulation and the camera keep running. */
  get hitStop(){return fx.camera.hitStop}}
}
