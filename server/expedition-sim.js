// Shared fixed steps for local practice and server authority. Never accept a
// position, damage, a drop, elapsed time or a completion flag from a client.
export const OUTPOST=Object.freeze({
 id:'kestrel-9',version:1,seed:2186619,biome:'Derelict refinery',difficulty:'Standard',
 chunks:[-20,-10,0,10,20],terrain:'Basalt and alloy',faction:'The Hollow',
 hazards:[[-5,3],[5,-8]],boss:'The Relay Keeper',extraction:{x:0,z:17,radius:3,hold:90},
 groups:[[['guard',-3,8],['guard',4,9],['sentry',1,6]],
         [['elite',-3,-2],['sentry',4,-3],['guard',1,-5]],[['keeper',0,-15]]],
 loot:[['Flux mesh','Uncommon',3],['Prism coil','Rare',6],['Keeper core','Epic',10],['Sealed cache','Rare',7]],
 obstacles:[[-8,12,1.7],[7,11,1.6],[-8,2,1.4],[8,3,1.9],[-4,-7,1.4],[8,-10,1.8],[-10,-15,1.4],[11,-17,1.6]],
 assets:['hull','refinery','rig'],cache:[-11,5],capacity:4
})
const worlds=[OUTPOST,{
 ...OUTPOST,id:'rime-3',seed:9031,biome:'Iceworks',boss:'Frost Marshal',
 hazards:[[-10,-4],[8,6],[3,-15]],cache:[16,-10],
 obstacles:[[-11,13,2],[10,9,2],[1,3,2.2],[-6,-4,2],[11,-6,2.8],[-12,-14,2],[6,-11,1.7]],
 groups:[[['sentry',5,6],['sentry',-5,6],['guard',0,8]],[['elite',-10,0],['guard',7,-6],['sentry',-4,-9],['sentry',4,-8]],[['keeper',-6,-16]]],
 loot:[['Cryo lens','Uncommon',4],['Glacier prism','Rare',7],['Marshal seal','Epic',12],['Ice vault','Rare',8]]
},{
 ...OUTPOST,id:'cinder-7',seed:317,biome:'Smelter',boss:'Pyre Matriarch',
 hazards:[[-8,8],[0,-8],[14,0],[-11,-11]],cache:[-16,-6],
 obstacles:[[5,7,2.4],[-6,3,2.6],[11,13,2],[-12,0,1.7],[3,-4,2],[9,-13,2],[-6,-14,2.5]],
 groups:[[['guard',-9,11],['elite',1,6],['guard',10,5]],[['elite',10,-4],['elite',-9,-4],['sentry',0,-11]],[['keeper',3,-16]]],
 loot:[['Ember glass','Uncommon',4],['Furnace coil','Rare',8],['Pyre heart','Epic',13],['Alloy vault','Rare',9]]
}]
export function worldFor(stage=1){return worlds[(stage-1)%worlds.length]||OUTPOST}
// What each piece of cargo is, in a player's words. Presentation only: names are data the vault
// already holds, so the meaning sits beside the name and no name changes. Every part from any
// world is spent the same way (abyss-progress.js workshop); bosses' and caches' parts go last.
const PART='Spend it on ship and suit upgrades at the Inventory station.'
export const LOOT_NOTES=Object.freeze({
 'Flux mesh':['Upgrade part','Woven conductor from the refinery floor. '+PART],
 'Prism coil':['Upgrade part','A tuned focusing coil. '+PART],
 'Keeper core':['Boss trophy','The Relay Keeper\'s power core. Counts as an upgrade part and is the last to be spent.'],
 'Sealed cache':['Hidden cache','A locked crate from off the main route. Counts as an upgrade part.'],
 'Cryo lens':['Upgrade part','A lens ground from pressure ice. '+PART],
 'Glacier prism':['Upgrade part','A flawless shard from the deep ice. '+PART],
 'Marshal seal':['Boss trophy','The Frost Marshal\'s command seal. Counts as an upgrade part and is the last to be spent.'],
 'Ice vault':['Hidden cache','A frozen strongbox from off the main route. Counts as an upgrade part.'],
 'Ember glass':['Upgrade part','Glass fused in the smelter\'s heat. '+PART],
 'Furnace coil':['Upgrade part','A heating coil that survived the furnace. '+PART],
 'Pyre heart':['Boss trophy','The Pyre Matriarch\'s burning core. Counts as an upgrade part and is the last to be spent.'],
 'Alloy vault':['Hidden cache','A sealed alloy strongbox from off the main route. Counts as an upgrade part.']
})
export const lootNote=name=>LOOT_NOTES[name]||['Cargo','Counts as an upgrade part at the Inventory station.']
export const WORLDS=worlds
export const HZ=30
export function validateManifest(m){
 if(!m||!worlds.some(w=>w.id===m.id)||m.version!==1||!Number.isSafeInteger(m.seed)||!m.chunks?.every(Number.isFinite)||
   !m.groups?.length||!m.groups.every(g=>g.length&&g.every(([type,x,z])=>Object.hasOwn(stats,type)&&Number.isFinite(x)&&Number.isFinite(z)))||
   !m.loot?.length||!m.extraction?.hold||!m.assets?.includes('hull'))throw Error('Unknown expedition content')
 return m
}
const stats={guard:[58,2.35,1.9,9],sentry:[46,1.33,8,8],elite:[146,2.2,2.9,15],keeper:[550,2.45,6.4,24]}
// The Relay Keeper of Kestrel IX (web directive V1.8, section 3). A fixed, learnable
// cycle: two slams on the pilot's position, then a lance down the line from the
// Keeper through the pilot, then it vents. Backing straight away from a lance is
// caught; a side step clears it. While it vents it neither moves nor attacks and
// takes more damage. All times are simulation ticks at HZ; all sizes are metres.
export const KEEPER=Object.freeze({
 hp:1.8,                      // health against the shared keeper row
 cycle:Object.freeze(['slam','slam','lance']),
 lead:31,                     // warning to release, every attack
 lance:Object.freeze({r:1.8,step:3.2,reach:[-1,0,1,2]}), // circle centres from the pilot along the line
 vent:Object.freeze([54,42]), // phase 1, phase 2
 exposed:1.5                  // damage multiplier while venting
})
// Regular hostiles. Every attack is announced for `lead` ticks, resolves at a fixed
// tick and leaves the attacker unable to act for `rest` ticks. A guard or an elite
// that has just committed also takes KEEPER.exposed damage until it recovers.
//  guard  charge: runs down a marked lane; step out of the lane.
//  sentry burst:  three aimed bolts that columns stop, and a mortar every third attack.
//  elite  leap:   jumps onto a marked circle; up close it sweeps a marked arc instead.
export const HOSTILE=Object.freeze({
 charge:Object.freeze({lead:26,from:6.5,over:2.5,reach:9,step:1.3,width:1.45,lane:1.05,rest:30}),
 burst:Object.freeze({lead:24,bolts:3,gap:7,speed:.5,r:.55,life:32,damage:5,rest:38}),
 mortar:Object.freeze({lead:24,r:1.52,rest:42}),
 leap:Object.freeze({lead:28,air:8,from:9.5,r:2.3,short:1.2,rest:32}),
 sweep:Object.freeze({lead:24,inside:3.6,reach:4.4,half:.95,rest:30})
})
// Pilot strikes on the one strike button. Up close it is a three-step blade chain
// whose third step cleaves an arc and staggers; at range every fifth round in a
// run is a rail shot through everything on the line. Dodge with strike held cuts
// through whatever the dash crosses.
export const PILOT=Object.freeze({
 blade:Object.freeze({reach:1.7,step:1,finisher:2,arc:1.2,cleave:2.6,keep:26,stagger:24,recover:18}),
 rail:Object.freeze({every:5,damage:2,reach:13,width:.9,keep:30,recover:18}),
 dash:Object.freeze({damage:12,width:.9,stagger:20})
})
const bodyRadius=e=>e.type==='keeper'?3.47:e.type==='elite'?1.52:1.09
const turn=a=>Math.atan2(Math.sin(a),Math.cos(a))
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
export const REST={x:0,z:0,buttons:0}
export function controls(value){
 if(!value||Object.keys(value).length!==3||!Number.isFinite(value.x)||!Number.isFinite(value.z)||
  Math.abs(value.x)>1||Math.abs(value.z)>1||!Number.isInteger(value.buttons)||value.buttons<0||value.buttons>15)return null
 return {x:value.x,z:value.z,buttons:value.buttons}
}
export function expedition(loadout='scout',stage=1,upgrades={}){
 const map=worldFor(stage),hp=(loadout==='warden'?155:120)+12*(upgrades.suit||0)
 const heavy=loadout==='warden'
 return {stage,upgrades,version:validateManifest(map).version,planet:map.id,phase:'landing',tick:0,wave:0,spawnAt:1,progress:0,
  player:{stage,x:0,z:12.7,yaw:Math.PI,hp,max:hp,heavy,ready:[0,0,0,0],inv:0,hurt:0,move:0},
  enemies:[],events:[],loot:[],cache:false,serial:0}
}
function event(s,kind,x,z,radius=1,duration=10,from=null){
 if(s.events.length>=28)return null
 const e={id:++s.serial,kind,x,z,radius,start:s.tick,end:s.tick+duration,from}
 s.events.push(e)
 return e
}
function move(o,dx,dz,r=.49){
 const before=[o.x,o.z]
 o.x=clamp(o.x+dx,-18,18);o.z=clamp(o.z+dz,-20,20)
 for(const [x,z,size] of worldFor(o.stage).obstacles){
  const d=Math.hypot(o.x-x,o.z-z)
  if(d<size+r){
   if(d<.00001){[o.x,o.z]=before;continue}
   o.x=x+(o.x-x)*(size+r)/d;o.z=z+(o.z-z)*(size+r)/d
  }
 }
}
function hurt(s,n,source){
 const p=s.player
 if(p.inv>s.tick)return
 p.regenAt=s.tick+5*HZ;p.hp=Math.max(0,p.hp-n);p.inv=s.tick+13;p.hurt=s.tick+8
 if(!p.hp){s.fatalHit={source,damage:n};s.phase='failed';s.loot=[];s.progress=0}
}
function pickup(s,i){
 if(s.loot.length>=OUTPOST.capacity||s.loot.includes(i))return
 s.loot.push(i);event(s,'salvage',s.player.x,s.player.z,1.4,24)
}
function attack(s,e,n){
 if(e.open>s.tick)n=Math.round(n*KEEPER.exposed)
 e.hp=Math.max(0,e.hp-n);e.hit=s.tick+4
 if(e.type==='keeper'&&e.hp<=e.max*.5&&e.phase===1&&e.hp){
  e.phase=2;e.warn=null;e.next=s.tick+23;e.open=0
  event(s,'shift',e.x,e.z,5,24)
  for(const dx of [-3,3])spawn(s,'guard',clamp(e.x+dx,-12,12),e.z)
 }
}
function spawn(s,type,x,z){
 const zone=worldFor(s.stage),variant=worlds.indexOf(zone)
 const hp=Math.round(stats[type][0]*(type==='keeper'?(variant===0?KEEPER.hp:1)*(1+Math.min(.8,((s.stage||1)-1)*.09)):1))

 const unit={stage:s.stage,variant,id:++s.serial,type,x,z,hp,max:hp,phase:1,next:s.tick+24,hit:0,warn:null}
 // A second-phase reinforcement can be called beside any column.
 if(!walkable(unit,unit)){
  for(let i=0;i<16;i++){
   const a=i*Math.PI/8
   unit.x=clamp(x+3*Math.cos(a),-13,13);unit.z=clamp(z+3*Math.sin(a),-20,20)
   if(walkable(unit,unit))break
  }
 }
 s.enemies.push(unit)
}
// Damage the pilot the turn was aimed at and the wingmate, as the ground impacts do.
function strikeBoth(s,damage,source,inside){
 const p=s.player,before=p.hp+(s.ally?.hp||0)
 if(inside(p))hurt(s,damage,source)
 if(s.ally&&inside(s.ally)){
  const primary=s.player;s.player=s.ally;hurt(s,damage,source);s.player=primary
 }
 return p.hp+(s.ally?.hp||0)<before
}
// A pilot's finisher or dash strike breaks a regular hostile's wind-up. A leap that
// has left the ground and a charge already running cannot be stopped.
function stagger(s,e,ticks){
 if(e.type==='keeper'||e.dash||(e.warn?.kind==='leap'&&s.tick>=e.warn.at-HOSTILE.leap.air))return
 if(e.warn?.kind||!e.warn){e.warn=null;e.volley=null}
 e.stun=s.tick+ticks;e.next=Math.max(e.next,s.tick+ticks)
}
function hostileTurn(s,e){
 const p=s.player,t=s.tick,d=dist(p,e),[,base,reach,dmg]=stats[e.type]
 const speed=base+(e.variant===2?.85:0),slow=e.variant===1?5:0
 if(e.open>t||e.stun>t)return
 if(e.dash){
  const C=HOSTILE.charge,q=e.dash,step=Math.min(C.step,q.left),old={x:e.x,z:e.z}
  move(e,q.ux*step,q.uz*step);q.left-=step
  if(!q.hit&&strikeBoth(s,dmg,e.type,o=>dist(o,e)<C.width))q.hit=true
  if(q.left<=.001||dist(old,e)<step*.4){
   const mark=event(s,'impact',e.x,e.z,1.2,10);if(mark&&q.hit)mark.hit=true
   e.dash=null;e.open=t+C.rest;e.next=t+C.rest+12
  }
  return
 }
 if(e.volley){
  const B=HOSTILE.burst,v=e.volley
  if(t>=v.at){
   const ux=(p.x-e.x)/(d||1),uz=(p.z-e.z)/(d||1)
   s.shots??=[]
   if(s.shots.length<18)s.shots.push({id:++s.serial,x:e.x+ux*.8,z:e.z+uz*.8,vx:ux*B.speed,vz:uz*B.speed,end:t+B.life,source:e.type})
   v.at=t+B.gap
   if(!--v.left){e.volley=null;e.next=t+B.rest}
  }
  return
 }
 const w=e.warn
 if(w){
  if(w.kind==='leap'){
   const L=HOSTILE.leap,k=clamp((t-(w.at-L.air))/L.air,0,1)
   if(k>0){e.x=w.from.x+(w.to.x-w.from.x)*k;e.z=w.from.z+(w.to.z-w.from.z)*k}
  }
  if(t<w.at)return
  e.warn=null
  if(w.kind==='charge'){e.dash={ux:w.ux,uz:w.uz,left:w.length,hit:false};return}
  if(w.kind==='burst'){e.volley={left:HOSTILE.burst.bolts,at:t};return}
  let struck
  if(w.kind==='sweep'){
   struck=strikeBoth(s,dmg,e.type,o=>dist(o,e)<=w.reach&&Math.abs(turn(Math.atan2(o.x-e.x,o.z-e.z)-w.yaw))<=w.half)
   const mark=event(s,'sweep',e.x,e.z,w.reach,10);if(mark){mark.yaw=w.yaw;mark.half=w.half;if(struck)mark.hit=true}
   e.next=t+HOSTILE.sweep.rest
   return
  }
  if(w.kind==='leap')move(e,0,0)
  struck=strikeBoth(s,dmg,e.type,o=>w.areas.some(a=>dist(a,o)<=a.r))
  for(const a of w.areas){const mark=event(s,'impact',a.x,a.z,a.r,12);if(mark&&struck)mark.hit=true}
  if(w.kind==='leap'){e.open=t+HOSTILE.leap.rest;e.next=t+HOSTILE.leap.rest+10}
  else e.next=t+HOSTILE.mortar.rest
  return
 }
 const sight=walkable(e,p,0)
 const ux=(p.x-e.x)/(d||1),uz=(p.z-e.z)/(d||1)
 let ready=false
 if(e.type==='guard')ready=d<=HOSTILE.charge.from&&walkable(e,p)
 else if(e.type==='sentry')ready=d<=(reach+(e.variant===1?2:0))*.83&&sight
 else ready=d<=HOSTILE.sweep.inside||d<=HOSTILE.leap.from&&sight
 if(!ready){
  const goal=walkingRoute(e,p).next
  const f=Math.min(1,speed/HZ/Math.max(.01,dist(e,goal)))
  let x=(goal.x-e.x)*f,z=(goal.z-e.z)*f
  for(const o of s.enemies)if(o!==e&&dist(e,o)<1.35){x+=(e.x-o.x)*.031;z+=(e.z-o.z)*.031}
  const old={x:e.x,z:e.z}
  move(e,x,z)
  if(dist(old,e)<.016)move(e,z,-x)
  return
 }
 if(t<e.next)return
 e.n=(e.n||0)+1
 if(e.type==='guard'){
  const C=HOSTILE.charge,length=Math.min(C.reach,d+C.over),areas=[]
  for(let k=1;k<length+.01;k+=1.4)areas.push({x:e.x+ux*k,z:e.z+uz*k,r:C.lane})
  e.warn={kind:'charge',at:t+C.lead+slow,areas,ux,uz,length,from:{x:e.x,z:e.z},to:{x:e.x+ux*length,z:e.z+uz*length}}
 }else if(e.type==='sentry'){
  if(e.n%3===0){
   const r=HOSTILE.mortar.r,areas=[{x:p.x,z:p.z,r}]
   if(e.variant===1)for(const side of [-1,1])areas.push({x:p.x+side*2.4*Math.cos(p.yaw),z:p.z-side*2.4*Math.sin(p.yaw),r:r*.87})
   e.warn={kind:'mortar',at:t+HOSTILE.mortar.lead+slow,areas}
  }else e.warn={kind:'burst',at:t+HOSTILE.burst.lead+slow,areas:[],from:{x:e.x,z:e.z},to:{x:p.x,z:p.z}}
 }else if(d<=HOSTILE.sweep.inside){
  const S=HOSTILE.sweep,yaw=Math.atan2(ux,uz),areas=[]
  for(const a of [-.62,0,.62])areas.push({x:e.x+Math.sin(yaw+a)*S.reach*.62,z:e.z+Math.cos(yaw+a)*S.reach*.62,r:1.55})
  e.warn={kind:'sweep',at:t+S.lead+slow,areas,yaw,half:S.half,reach:S.reach}
 }else{
  const L=HOSTILE.leap,stop=Math.max(0,d-L.short)
  e.warn={kind:'leap',at:t+L.lead+slow,areas:[{x:p.x,z:p.z,r:L.r}],from:{x:e.x,z:e.z},to:{x:e.x+ux*stop,z:e.z+uz*stop}}
 }
}
// Bolts in flight. A column stops them; so does the edge of the deck.
function flyShots(s){
 if(!s.shots?.length)return
 const B=HOSTILE.burst,map=worldFor(s.stage),keep=[]
 for(const b of s.shots){
  b.x+=b.vx;b.z+=b.vz
  const blocked=s.tick>=b.end||Math.abs(b.x)>18||Math.abs(b.z)>20||map.obstacles.some(([x,z,r])=>Math.hypot(b.x-x,b.z-z)<r)
  if(blocked){if(s.tick<b.end)event(s,'spark',b.x,b.z,.7,6);continue}
  if(strikeBoth(s,B.damage,b.source,o=>dist(o,b)<B.r+.45)){const mark=event(s,'impact',b.x,b.z,.8,8);if(mark)mark.hit=true;continue}
  if(dist(s.player,b)<B.r+.45||s.ally&&dist(s.ally,b)<B.r+.45)continue
  keep.push(b)
 }
 s.shots=keep
}
function enemyTurn(s,e){
 // Regular hostiles own their attacks. A wind-up saved by an older build (no kind) still
 // resolves below exactly as it was announced.
 if(e.type!=='keeper'&&!(e.warn&&!e.warn.kind))return hostileTurn(s,e)
 const p=s.player,d=dist(p,e),boss=e.type==='keeper'
 const [,base,reach,dmg]=stats[e.type]
 const speed=base+(e.variant===2?.85:0),range=reach+(e.variant===1?2:0)
 if(e.open>s.tick)return
 if(e.warn){
  const w=e.warn
  if(s.tick>=w.at){
   if(e.variant===2&&e.type!=='sentry'){
    for(let i=0;i<10;i++)move(e,(w.areas[0].x-e.x)*.16,(w.areas[0].z-e.z)*.16,boss?1:.49)
   }
   // `hit` on the impact events tells a release that hurt someone from one that missed.
   const before=p.hp+(s.ally?.hp||0)
   if(w.areas.some(a=>dist(a,p)<=a.r))hurt(s,dmg,e.type)
   if(s.ally&&w.areas.some(a=>dist(a,s.ally)<=a.r)){
    const primary=s.player;s.player=s.ally;hurt(s,dmg,e.type);s.player=primary
   }
   const struck=p.hp+(s.ally?.hp||0)<before
   for(const a of w.areas){event(s,'impact',a.x,a.z,a.r,12);if(struck&&s.events.at(-1)?.kind==='impact')s.events.at(-1).hit=true}
   e.next=s.tick+(boss?(e.phase===2?14:27):42);e.warn=null
   if(boss&&e.variant===0){
    e.n=(e.n||0)+1
    if(e.n%KEEPER.cycle.length===0&&s.phase!=='failed'){
     const rest=KEEPER.vent[e.phase===2?1:0]
     e.open=s.tick+rest;e.next=s.tick+rest
     event(s,'vent',e.x,e.z,2,rest)
    }
   }
  }
 }else if(d>range*.83||!walkable(e,p,0)){
  // Move around the column before winding up. Once telegraphed, the ground
  // impact stays where it was marked even if the pilot dodges behind cover.
  const goal=walkingRoute(e,p).next
  const f=Math.min(1,(speed+(e.phase===2?1:0))/HZ/Math.max(.01,dist(e,goal)))
  let x=(goal.x-e.x)*f,z=(goal.z-e.z)*f
  for(const o of s.enemies)if(o!==e&&dist(e,o)<1.35){x+=(e.x-o.x)*.031;z+=(e.z-o.z)*.031}
  const old={x:e.x,z:e.z}
  move(e,x,z,boss?1:.49)
  if(dist(old,e)<.016)move(e,z,-x,boss?1:.49)
 }else if(s.tick>=e.next){
  const r=boss?2.6:e.type==='elite'?2.1:1.52
  let areas=[{x:p.x,z:p.z,r}]
  const kind=boss&&e.variant===0?KEEPER.cycle[(e.n||0)%KEEPER.cycle.length]:null
  if(kind==='lance'){
   const ux=(p.x-e.x)/(d||1),uz=(p.z-e.z)/(d||1),L=KEEPER.lance
   areas=L.reach.map(k=>({x:p.x+ux*k*L.step,z:p.z+uz*k*L.step,r:L.r}))
  }else if(e.variant===1){
   // Frost barrages cut across the current heading.
   const a=p.yaw,span=boss?3.6:2.4
   for(const side of [-1,1])areas.push({x:p.x+side*span*Math.cos(a),z:p.z-side*span*Math.sin(a),r:r*.87})
   if(boss&&e.phase===2)areas.push({x:p.x+4*Math.sin(a),z:p.z+4*Math.cos(a),r})
  }else if(e.variant===2){
   for(const f of (boss?[.25,.5,.75]:[.5]))areas.push({x:e.x+f*(p.x-e.x),z:e.z+f*(p.z-e.z),r})
  }else{
  if(boss&&e.phase===2&&Math.hypot(p.x-e.x,p.z-e.z)>3.5)areas.push({x:e.x,z:e.z,r:3.2})
  if(e.phase===2)for(const offset of [-3.7,3.7])areas.push({x:p.x+offset,z:p.z-1,r:2.25})
  }
  e.warn={at:s.tick+(e.variant===1?29:boss?KEEPER.lead:24),areas,...(kind?{kind}:{})}
 }
}
// The floor is convex except for the authored circular obstacles. Test the
// swept suit radius along each segment, including both endpoints.
function walkable(a,b,radius=.4899,map=worldFor(a.stage||b.stage)){
 const dx=b.x-a.x,dz=b.z-a.z
 return map.obstacles.every(([x,z,r])=>{
  const k=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1)
  return Math.hypot(a.x+k*dx-x,a.z+k*dz-z)>=r+radius
 })
}
// The authored central lanes go around the refinery columns. Use the shortest
// certified walk via these waypoints only if the direct swept segment is blocked.
// The graph is built lazily, once per runtime. Never persist it in a save.
const lanes=[[0,-18],[0,-12],[0,-4],[0,1],[0,8],[0,14],[0,19],
 [-6,-18],[-7,-11],[-9,-6],[-6,-2],[-5,6],[-5,15],
 [13,-19.85],[8,-19.85],[13,-14],[5,-17],[5,-12],[4,-6],[5,0],[4,7],[4,14],
 [-12.7,-18],[-12.7,-11],[-12,-2],[-12,7],[-12,16],
 [12.7,-13],[12,-5],[12,0],[12,8],[12,16]].map(([x,z])=>({x,z}))
const graphs=new WeakMap()
export function walkingRoute(a,b,map=worldFor(a.stage||b.stage)){
 let paths=graphs.get(map)
 const clear=(u,v)=>walkable(u,v,.4899,map)
 if(clear(a,b))return {next:b,length:dist(a,b)}
 if(!paths){
  paths=lanes.map(u=>lanes.map(v=>clear(u,v)?dist(u,v):Infinity))
  graphs.set(map,paths)
  for(let k=0;k<lanes.length;k++)for(const row of paths)for(let j=0;j<row.length;j++)
   row[j]=Math.min(row[j],row[k]+paths[k][j])
 }
 let length=Infinity,next=b
 const tails=lanes.map(v=>clear(v,b)?dist(v,b):Infinity)
 for(let i=0;i<lanes.length;i++){
  if(dist(a,lanes[i])<.12||!clear(a,lanes[i]))continue
  const first=dist(a,lanes[i])
  for(let j=0;j<lanes.length;j++){
   const total=first+paths[i][j]+tails[j]
   if(total<length){length=total;next=lanes[i]}
  }
 }
 return {length,next}
}
export function recoverySite(boss,player){
 const map=worldFor(player.stage)
 const visible=(a,b)=>walkable(a,b,.4899,map)
 const clear=(p,r)=>Math.abs(p.x)<=13-r&&Math.abs(p.z)<=20-r&&
  map.obstacles.every(([x,z,w])=>Math.hypot(x-p.x,z-p.z)>r+w)&&
  map.hazards.every(([x,z])=>Math.hypot(x-p.x,z-p.z)>r+1.6)
 const sample=(c,d,i,n)=>({x:c.x+d*Math.cos(i*2*Math.PI/n),z:c.z+d*Math.sin(i*2*Math.PI/n)})
 let shard
 for(const d of [0,1.3,2.6,3.9,5.2,6.5,8,9.5]){
  for(let i=0;i<24;i++){
   const q=sample(boss,d,i,24)
   if(clear(q,.6)&&visible(player,q)){shard=q;break}
  }
  if(shard)break
 }
 shard??={x:player.x,z:player.z}
 // Target about three seconds to the centre at the equipped suit's
 // walking speed. Only the visible shard and a reachable deck may be used.
 const speed=player.heavy?5.35:6.4,desired=speed*3
 let pad,best=Infinity
 const alternatives=[]
 function candidate(q){
  if(dist(q,boss)>20.001||!clear(q,3.1)||dist(q,player)<4.2||dist(q,shard)<5||dist(q,map.extraction)<6||
     Math.hypot(q.x-map.cache[0],q.z-map.cache[1])<4.1)return
  if(!visible(shard,q)){alternatives.push(q);return}
  const run=dist(shard,q)
  const score=Math.abs(run-desired)+(visible(player,q)?0:2)+.08*dist(q,player)
  if(score<best){pad=q;best=score}
 }
 for(const [x,z] of [[0,-15],[2,-3],[-1,8],[-6,-13],[5,5]])candidate({x,z})
 for(const d of [desired,14,12,10,8,6,16,18,20])for(let i=0;i<32;i++)candidate(sample(boss,d,i,32))
 // Prefer direct pickup-to-boarding routes. In a pocket behind an obstacle,
 // keep the nearest reachable alternative by actual navigable path length.
 if(!pad)for(const q of alternatives){
  const run=walkingRoute(shard,q,map).length
  if(run<best){pad=q;best=run}
 }
 return {shard,pad}
}
function defeat(s,boss){
 const {pad,shard}=recoverySite(boss,s.player)
 s.defeat={tick:s.tick,x:boss.x,z:boss.z,id:boss.id}
 s.pad=pad;s.shard=shard;s.shardTaken=false
 s.enemies=[];s.shots=[];s.spawnAt=0;s.phase='return';s.player.move=0
 pickup(s,s.wave);s.wave++
 event(s,'shift',boss.x,boss.z,4,36)
}
// With no steering input, auto-aim points the pilot straight into the boss.
// Pick a clear landing spot outside the marked attack. A steered dodge always
// follows the pilot's input, including on touch and gamepad.
function dodgeHeading(s,p){
 const boss=s.enemies.find(e=>e.type==='keeper'&&e.warn)
 if(!boss)return p.yaw
 let best=-Infinity,heading=p.yaw+Math.PI
 const areas=s.enemies.flatMap(e=>e.warn?.areas||[])
 for(let i=0;i<16;i++){
  const a=p.yaw+i*Math.PI/8
  const end={x:p.x+3.44*Math.sin(a),z:p.z+3.44*Math.cos(a)}
  if(Math.abs(end.x)>18||Math.abs(end.z)>20||dist(end,boss)<3.47||!walkable(p,end))continue
  let clearance=Math.min(...areas.map(zone=>dist(zone,end)-zone.r))
  for(const [x,z] of worldFor(s.stage).hazards)clearance=Math.min(clearance,Math.hypot(x-end.x,z-end.z)-1.6)
  if(clearance>best){best=clearance;heading=a}
 }
 return heading
}

export function stepExpedition(s,input,allyInput=REST){
 if(s.phase!=='active'&&s.phase!=='return')return
 const t=++s.tick,p=s.player
 s.events=s.events.filter(e=>e.end>t)
 if(s.defeat&&s.phase==='return'){
  const age=t-s.defeat.tick
  if(age===35)event(s,'impact',s.defeat.x,s.defeat.z,5.7,22)
  if(age===46)event(s,'salvage',s.shard.x,s.shard.z,2.3,28)
  if(age===92)event(s,'dodge',s.pad.x,s.pad.z,3,18)
  if(age<60)return
 }
 if(s.phase==='active'&&s.spawnAt&&s.spawnAt<=t){
  for(const group of worldFor(s.stage).groups[s.wave])spawn(s,...group)
  s.spawnAt=0
 }
 let boarding=false
 function pilot(p,input){
 const mag=Math.max(1,Math.hypot(input.x,input.z)),dx=input.x/mag,dz=input.z/mag
 p.move=Math.hypot(dx,dz)
 const speed=(p.heavy?5.35:6.4)/HZ
 if(p.move>.02)p.yaw=Math.atan2(dx,dz)
 if(input.buttons&2&&t>=p.ready[1]){
  const heading=p.move?p.yaw:dodgeHeading(s,p)
  p.inv=Math.max(p.inv,t+12);p.ready[1]=t+51
  event(s,'dodge',p.x,p.z,1.15)
  const from={x:p.x,z:p.z}
  for(let i=0;i<8;i++)move(p,(p.move?dx:Math.sin(heading))*.43,(p.move?dz:Math.cos(heading))*.43)
  if(input.buttons&1&&s.phase==='active'){
   // Dash strike: everything the dash crossed is cut and staggered.
   const D=PILOT.dash,ax=p.x-from.x,az=p.z-from.z,len=ax*ax+az*az||1
   let cut=false
   for(const e of s.enemies){
    const k=clamp(((e.x-from.x)*ax+(e.z-from.z)*az)/len,0,1)
    if(Math.hypot(from.x+k*ax-e.x,from.z+k*az-e.z)>bodyRadius(e)+D.width)continue
    attack(s,e,D.damage+2*(s.upgrades?.rifle||0));stagger(s,e,D.stagger);cut=true
   }
   if(cut)event(s,'dashstrike',p.x,p.z,.5,10,[from.x,from.z])
  }
 }
 move(p,dx*speed,dz*speed)
 // Do not let the suit disappear inside the Keeper's carapace. Resolve
 // against the terrain too, including after a dodge or a wave transition.
 for(const e of s.enemies){
  const r=e.type==='keeper'?3.47:e.type==='elite'?1.52:1.09
  const d=dist(p,e)
  if(d<r){
   const a=d?Math.atan2(p.x-e.x,p.z-e.z):p.yaw+Math.PI
   move(p,Math.sin(a)*(r-d),Math.cos(a)*(r-d))
  }
 }
 if(!s.cache&&Math.hypot(p.x-worldFor(s.stage).cache[0],p.z-worldFor(s.stage).cache[1])<1.8){s.cache=true;pickup(s,3)}
 if(p.hp>0&&p.hp<p.max&&t>=p.regenAt){p.hp=Math.min(p.max,p.hp+2);p.regenAt=t+12}
 if(!s.defeat)for(const [x,z] of worldFor(s.stage).hazards)if(t%135>=111&&Math.hypot(p.x-x,p.z-z)<1.6)hurt(s,7,'hazard')
 if(!p.hp)return
 if(s.phase==='return'){
  if(s.shard&&dist(p,s.shard)<1.85){
   s.shardTaken=true;event(s,'salvage',s.shard.x,s.shard.z,1.8,18);s.shard=null
  }
  if(s.defeat&&t-s.defeat.tick<96)return
  if(dist(p,s.pad||worldFor(s.stage).extraction)<=worldFor(s.stage).extraction.radius)boarding=true
  return
 }
 let foe=null,near=Infinity
 for(const e of s.enemies)if(dist(p,e)<near&&walkable(p,e,0)){foe=e;near=dist(p,e)}
 if(foe&&near<=9){
  p.yaw=Math.atan2(foe.x-p.x,foe.z-p.z)
  if(input.buttons&1&&t>=p.ready[0]){
   const power=(p.heavy?9:11)+2*(s.upgrades?.rifle||0),K=PILOT.blade,R=PILOT.rail
   if(near-bodyRadius(foe)<=K.reach){
    const step=(t<=(p.chainAt||0)?p.chain||0:0)%3+1
    p.heat=0
    if(step<3){
     p.chain=step;p.chainAt=t+K.keep;p.ready[0]=t+9
     attack(s,foe,Math.round(power*K.step))
     const mark=event(s,'slash',p.x,p.z,2.4,7);if(mark){mark.step=step;mark.yaw=p.yaw}
    }else{
     p.chain=0;p.chainAt=0;p.ready[0]=t+K.recover
     for(const e of s.enemies){
      if(dist(p,e)-bodyRadius(e)>K.cleave||(e!==foe&&Math.abs(turn(Math.atan2(e.x-p.x,e.z-p.z)-p.yaw))>K.arc))continue
      attack(s,e,Math.round(power*K.finisher));stagger(s,e,K.stagger)
     }
     const mark=event(s,'slash',p.x,p.z,K.cleave+1.2,11);if(mark){mark.step=3;mark.yaw=p.yaw}
    }
   }else{
    const heat=(t<=(p.heatAt||0)?p.heat||0:0)+1
    p.chain=0;p.heatAt=t+R.keep
    if(heat>=R.every){
     p.heat=0;p.ready[0]=t+R.recover
     const ux=(foe.x-p.x)/near,uz=(foe.z-p.z)/near,end={x:p.x+ux*R.reach,z:p.z+uz*R.reach}
     for(const e of s.enemies){
      const k=clamp((e.x-p.x)*ux+(e.z-p.z)*uz,0,R.reach)
      if(e!==foe&&(Math.hypot(p.x+ux*k-e.x,p.z+uz*k-e.z)>R.width+bodyRadius(e)*.5||!walkable(p,e,0)))continue
      attack(s,e,Math.round(power*R.damage))
     }
     event(s,'rail',end.x,end.z,.6,10,[p.x,p.z])
    }else{
     p.heat=heat;p.ready[0]=t+9
     attack(s,foe,power);event(s,'arc',foe.x,foe.z,.25,5,[p.x,p.z])
    }
   }
  }
  if(input.buttons&4&&t>=p.ready[2]){
   p.ready[2]=t+102-6*(s.upgrades?.pulse||0);event(s,'pulse',p.x,p.z,5,16)
   for(const e of s.enemies)if(dist(p,e)<5)attack(s,e,41+8*(s.upgrades?.pulse||0))
  }
  if(input.buttons&8&&t>=p.ready[3]){
   p.ready[3]=t+180;event(s,'surge',foe.x,foe.z,3.4,20)
   for(const e of s.enemies)if(dist(foe,e)<3.4)attack(s,e,54)
   p.hp=Math.min(p.max,p.hp+14)
  }
 }
 }
 pilot(p,input)
 if(s.ally&&s.phase==='active'){
  const stats=s.upgrades
  s.player=s.ally;s.upgrades=s.allyUpgrades
  pilot(s.player,allyInput)
  s.upgrades=stats;s.player=p
 }
 if(s.ally&&s.phase==='return'){
  s.player=s.ally;pilot(s.ally,allyInput);s.player=p
 }
 if(s.phase==='return'){
  s.progress=boarding?s.progress+1:0
  if(s.progress>=worldFor(s.stage).extraction.hold)s.phase='extracted'
 }
 if(s.phase!=='active')return
 const keeper=s.enemies.find(e=>e.type==='keeper'&&e.hp===0)
 if(keeper){defeat(s,keeper);return}
 s.enemies=s.enemies.filter(e=>e.hp>0)
 flyShots(s)
 if(s.phase==='failed')return
 for(const e of s.enemies){
  if(s.ally&&dist(s.ally,e)<dist(p,e)){s.player=s.ally;s.ally=p}
  enemyTurn(s,e)
  if(s.player!==p){s.ally=s.player;s.player=p}
  if(s.phase==='failed')return
 }
 if(!s.spawnAt&&!s.enemies.length){
  pickup(s,s.wave);s.wave++
  if(s.wave===worldFor(s.stage).groups.length)s.phase='return'
  else{
   s.spawnAt=t+42
   // Once, on actually clearing the final escort wave. Resuming a visit
   // cannot trigger the refill and the second boss phase grants no reset.
   if(worldFor(s.stage).groups[s.wave].some(([kind])=>kind==='keeper')){
    for(const suit of [s.player,s.ally]){
     if(!suit||suit.hp<=0)continue
     suit.hp=suit.max;suit.inv=Math.max(suit.inv,s.spawnAt+HZ);suit.hurt=0;suit.ready[1]=t
     event(s,'salvage',suit.x,suit.z,1.8,28)
    }
   }
  }
 }
}
