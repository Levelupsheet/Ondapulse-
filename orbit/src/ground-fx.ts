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
import {KEEPER} from '../../server/expedition-sim.js'
import {EFFECTS} from './fx/defs.js'
import type {Fx} from './fx/kit'
import type {Frame} from './outpost'

/** Kit ticks in one simulation tick (60 / HZ). */
const K=2
const AMBER=0xffa53c,RED=0xff2a44,CYAN=0x58f0ff,GOLD=0xffd25a,VIOLET=0xbb6aff
/** The planet plays the shared effects, with its telegraphs on the simulation's clock: red for the
 *  last nine simulation ticks, as before the kit. Two effects are the planet's own. */
export const GROUND_EFFECTS:Record<string,any>=(()=>{
 const shared=EFFECTS as Record<string,any>,table:Record<string,any>={...shared}
 for(const shape of ['circle','lane','cone']){
  const name='ground.telegraph.'+shape,def=shared[name]
  table[name]={...def,layers:def.layers.map((l:any)=>l.kind==='decal'?{...l,hot:9*K}:l.id==='hot'?{...l,at:-9*K}:l)}
 }
 // A sentry's aim follows the pilot until it fires. The lane is laid again when the aim moves;
 // this copy has no cues, so a re-aim is silent.
 const lane=table['ground.telegraph.lane']
 table['ground.telegraph.aim']={...lane,layers:lane.layers.filter((l:any)=>l.kind!=='cue')}
 // A bolt whose flight the simulation owns: it can be stopped by a column or by a suit at any
 // tick, so it has no ribbon (a ribbon keeps flying for a moment after it is stopped).
 table['ground.bolt.flight']={runtime:['planet'],meaning:'head',peak:6,motion:{type:'travel'},
  defaults:{color:0xffb060,color2:0xff7a2a,ticks:32,length:12,radius:.8},
  layers:[
   {id:'head',kind:'sprite',role:'meaning',anchor:'follow',at:0,life:0,fill:'span',rate:1,tex:'dot',age:[2,3],size:[.8,.45],color:'param',white:1,max:3,overdraw:.004},
   {id:'tail',kind:'sprite',role:'primary',anchor:'follow',at:0,life:0,fill:'span',rate:1,tex:'streak',dir:'back',spread:.02,speed:[.03,.05],age:[4,6],size:[1.1,.4],stretch:3,
    color:'param',colorEnd:'param2',white:.5,max:6,overdraw:.006}
  ]}
 // Ground that stays marked for as long as the simulation says (a pool, a wall, a painted line,
 // a health orb): the telegraph's outline, held, with a fill that drains as the time runs out.
 for(const shape of ['circle','lane','cone']){
  const def=table['ground.telegraph.'+shape]
  table['ground.zone.'+shape]={...def,layers:def.layers.filter((l:any)=>l.kind!=='cue').map((l:any)=>({...l,mode:'drain',hot:0}))}
 }
 // An event the planet has no picture for yet still shows where and how wide it is.
 table['ground.mark']={runtime:['planet'],meaning:'ring',peak:6,
  defaults:{color:0x58f0ff,color2:0xffffff,radius:2,ticks:16},
  layers:[
   {id:'ring',kind:'shockwave',role:'meaning',at:0,life:0,fill:'span',byRadius:true,radius:[.12,1],thickness:.06,color:'param',max:1,overdraw:.02},
   {id:'core',kind:'sprite',role:'secondary',at:0,life:0,burst:1,tex:'dot',height:.3,age:[6,8],size:[1.4,.3],color:'param',white:.7,max:1,overdraw:.01}
  ]}
 return table
})()

type Vec={x:number,y:number,z:number}
type Warn=NonNullable<Frame['enemies'][number]['warn']>
type Lead={at:number,kind:string,handles:number[],seen:number,start:number,ax:number,az:number,
 from:{x:number,z:number}|null,to:{x:number,z:number}|null,length:number}
const impactTint=map.id==='rime-3'?0x60baff:map.id==='cinder-7'?0xff5023:0xff8747
const impactEdge=map.id==='rime-3'?0x2a6cff:0xff7a2a
// Colour by what an event is: the hostiles' own, fire, void, mending; a pilot's is cyan.
const HOSTILE=new Set(['impact','sweep','spark','pool','vent','blast','panel','panelfire','spin','grab','arrival']),FIRE=new Set(['trail','flame','meteor','meteormark','firewall','nova','overheat','cinder'])
const VOID=new Set(['surge','shift','veil','blink','flurry','knife','cut','rail']),MEND=new Set(['heal','orb'])
const tint=(kind:string)=>HOSTILE.has(kind)?impactTint:FIRE.has(kind)?0xff7a2a:VOID.has(kind)?VIOLET:MEND.has(kind)?0x6fffa0:kind==='salvage'?0xffb553:CYAN
// Attacks that end with the attacker landing on the mark, and ones that throw something at it.
const LANDS=new Set(['leap','pounce']),LOBS=new Set(['mortar','lob'])
const SMALL=new Set(['sentry','swarmling','sapper'])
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
  const lead:Lead={at:w.at,kind:w.kind||'',handles:[],seen:frame,start,ax:0,az:0,from:w.from||null,to:w.to||null,length:0}
  // The shape comes from what the warning carries, so a hostile this file has never heard of
  // still shows its attack: a lane for a run, a tracking lane for an aimed shot, an arc, or circles.
  if(w.kind==='charge'&&w.from&&w.to){
   lead.length=Math.hypot(w.to.x-w.from.x,w.to.z-w.from.z)
   lead.handles.push(fx.spawn('ground.telegraph.lane',{position:at(a,w.from.x,0,w.from.z),to:at(b,w.to.x,0,w.to.z),radius:w.areas[0]?.r??1.05,ticks,tick:start}))
  }else if(!w.areas.length&&w.kind){
   lead.kind='aim';lead.ax=p.x;lead.az=p.z
   lead.handles.push(fx.spawn('ground.telegraph.lane',{position:at(a,e.x,0,e.z),to:at(b,p.x,0,p.z),radius:.55,ticks,tick:start}))
  }else if(w.reach&&w.yaw!==undefined&&e.type!=='keeper'){
   // The arc's centre is where the simulation measured it from, not the smoothed body.
   const reach=w.reach,yaw=w.yaw,mid=w.areas.length===3?w.areas[1]:null
   const cx=mid?mid.x-Math.sin(yaw)*reach*.62:e.x,cz=mid?mid.z-Math.cos(yaw)*reach*.62:e.z
   lead.handles.push(fx.spawn('ground.telegraph.cone',{position:at(a,cx,0,cz),direction:yaw,radius:reach,half:w.half||.95,ticks,tick:start}))
  }else for(const area of w.areas){
   lead.handles.push(fx.spawn('ground.telegraph.circle',{position:at(a,area.x,0,area.z),radius:area.r,ticks,tick:start}))
   mark(area.x,area.z,w.kind||'',w.at)
   // The shell is in the air for the whole lead; its landing waits for the simulation's impact.
   if(LOBS.has(w.kind||''))lead.handles.push(fx.spawn('ground.mortar#shell',{position:at(a,e.x,1.7,e.z),to:at(b,area.x,.1,area.z),radius:area.r,ticks,tick:start,color:impactTint,color2:impactEdge}))
  }
  return lead
 }
 function cancel(lead:Lead){for(const h of lead.handles)fx.stop(h)}
 const nearest=(g:Frame,x:number,z:number)=>g.ally&&Math.hypot(g.ally.x-x,g.ally.z-z)<Math.hypot(g.player.x-x,g.player.z-z)?g.ally:g.player
 function event(e:Frame['events'][number],g:Frame){
  const tick=e.start*K,life=e.end-e.start,c=tint(e.kind)
  switch(e.kind){
   case 'dodge':{
    if(e.radius>2){fx.spawn('shield.up',{position:at(a,e.x,.1,e.z),radius:e.radius,tick,color:CYAN});return}
    // The simulation moves the suit in the tick it writes the event: the streak ends where the suit is.
    const who=nearest(g,e.x,e.z)
    if(Math.hypot(who.x-e.x,who.z-e.z)<7)fx.spawn('pilot.dodge',{position:at(a,e.x,0,e.z),to:at(b,who.x,0,who.z),ticks:8,tick})
    return
   }
   case 'dashstrike':case 'cut':case 'blink':
    if(e.from)fx.spawn('pilot.dodge',{position:at(a,e.from[0],.15,e.from[1]),to:at(b,e.x,.15,e.z),ticks:6,tick,color:e.kind==='dashstrike'?GOLD:c,color2:0xffffff,scale:1.25})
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
   case 'rail':case 'lancefire':
    if(e.from)fx.spawn('ground.bolt',{position:at(a,e.from[0],1.4,e.from[1]),to:at(b,e.x,1.4,e.z),ticks:5,radius:1.3,scale:e.kind==='rail'?1.7:3,tick,color:e.kind==='rail'?0xc58cff:GOLD,color2:0xffffff})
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
   case 'frag':case 'meteormark':
    // Thrown or called down on a spot: the spot is marked until it lands (its own event follows).
    fx.spawn('ground.zone.circle',{position:at(a,e.x,0,e.z),radius:e.radius,ticks:life*K,tick,color:c,color2:c})
    if(e.from)fx.spawn('ground.mortar#shell',{position:at(a,e.from[0],1.5,e.from[1]),to:at(b,e.x,.1,e.z),radius:e.radius,ticks:life*K,tick,color:c,color2:0xffffff})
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
  }else if(life>24)fx.spawn('ground.zone.circle',{position:at(a,e.x,0,e.z),radius:e.radius,ticks:life*K,tick,color:e.kind==='pool'?AMBER:c,color2:e.kind==='pool'?RED:c})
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
    lead.handles.push(fx.spawn('ground.telegraph.aim',{position:at(a,e.x,0,e.z),to:at(b,p.x,0,p.z),radius:.55,ticks:Math.max(1,lead.at*K-lead.start),tick:lead.start}))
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
