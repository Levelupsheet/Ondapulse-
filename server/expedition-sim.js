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
const stats={guard:[58,2.35,1.9,9],sentry:[46,1.33,8,8],elite:[146,2.2,2.9,15],keeper:[550,2.45,6.4,24],
 shieldbearer:[92,1.9,2.4,11],lobber:[50,1.5,9,8],stalker:[60,3.4,2,13],swarmling:[14,4.2,1.4,4],sapper:[18,3.6,1.6,16],warder:[72,1.6,8,9]}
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
 exposed:1.5,                 // damage multiplier while venting
 // Three phases (directive V2.0 F-5). At 67% it calls two guards and adds a beam that sweeps
 // round it: walk with the beam or dodge through it. At 34% strips of the floor electrify, shown
 // a beat ahead, and its attacks chain with almost no pause.
 phases:Object.freeze([.67,.34]),
 cycle2:Object.freeze(['slam','lance','slam','spin']),
 rest:Object.freeze([27,14,9]),
 spin:Object.freeze({life:135,rate:.035,reach:12,width:.9,start:1.2}),
 panels:Object.freeze({lead:30,every:80,gap:4.6,width:1,damage:12,first:45})
})
const keeperCycle=e=>e.phase>=2?KEEPER.cycle2:KEEPER.cycle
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
// Four pilots, four kits (directive V2.0 package C). Times are ticks at HZ, sizes metres, damage
// on the scale where a guard has 58 health. Buttons: 1 strike, 2 dodge, 4 skill one, 8 skill two,
// 16 ultimate. The ultimate charges from damage dealt and three times the damage taken, to ULT.
// Workshop upgrades keep their worth for every kit: suit is health, rifle is weapon damage,
// pulse is skill one's damage and recovery.
export const ULT=900
const frozen=o=>{for(const v of Object.values(o))if(v&&typeof v==='object')frozen(v);return Object.freeze(o)}
export const KITS=frozen({
 // Marksman. Steady carbine; every fifth round in a run is a rail shot down the line.
 vanguard:{hp:120,speed:6.4,dodge:{reach:4.5,inv:8,cool:45},
  carbine:{damage:9,every:9},
  frag:{damage:38,r:2.2,flight:18,stagger:20,cool:150,range:9},
  drone:{life:240,damage:3,every:10,mark:45,bonus:1.15,cool:420,range:9},
  lance:{paint:30,length:14,width:2.4,damage:110}},
 // Juggernaut. Heavy slugs with a splash; a shield bash up close; the dodge is a shoulder charge
 // that halves damage instead of avoiding it.
 bulwark:{hp:155,speed:5.35,dodge:{reach:3.5,guard:12,damage:12,stagger:14,push:1,cool:60},
  slug:{damage:19,every:14,splash:1,share:.5},
  bash:{reach:1.8,damage:17,stagger:20,every:14},
  bastion:{length:4,ahead:1.6,life:150,cool:360},
  slam:{lead:26,reach:4.5,half:.7,damage:48,stagger:30,cool:210},
  siege:{life:150,damage:12,every:5,taken:.6,speed:.5}},
 // Blade. Three-hit chain with a lunge, the third hit a cleave that staggers; a knife at range.
 wraith:{hp:110,speed:7,dodge:{reach:5,inv:10,cool:36},
  blade:{hits:[10,12,22],lunge:4,reach:1.7,arc:1.2,cleave:2.6,keep:26,stagger:24,recover:18},
  knife:{damage:6,every:9},
  blink:{damage:34,range:8,charges:2,recharge:120,gap:12},
  veil:{life:60,ambush:150,cool:300},
  flurry:{dashes:6,every:7,damage:28,repeat:.6,range:7}},
 // Caster. Cinder bolts at range, a flame cone up close that overheats, and burning ground.
 ember:{hp:120,speed:5.9,dodge:{reach:4.5,inv:6,cool:54,trail:{dps:10,life:60,width:.9}},
  bolt:{damage:9,every:10},
  flame:{reach:5,half:.5,damage:4,every:5,limit:90,cooldown:45,burn:60},
  burn:{damage:1,every:10},
  meteor:{damage:70,r:2.6,fall:24,dps:12,life:90,cool:210,range:9},
  wall:{length:7,ahead:3,life:150,dps:16,slow:.7,width:.8,cool:300},
  nova:{reach:8,spread:30,damage:95}}
})
export const PILOT_IDS=Object.freeze(Object.keys(KITS))
// An older client sends one of two loadouts; they are the first two pilots.
export const kitOf=v=>KITS[v]?v:v==='warden'?'bulwark':'vanguard'
// The wider roster (directive V2.0 F-3). Each type has one job, a warning and an answer.
//  shieldbearer  a front shield soaks direct hits; flank it, stagger it, or break the shield.
//  lobber        keeps away and lobs canisters that leave caustic ground.
//  stalker       cloaked (auto-aim cannot pick it), circles behind, pounces on a short warning;
//                any damage reveals it.
//  swarmling     packs of six with a short lunge; weak alone.
//  sapper        flies in, arms, explodes: it hurts its own side more than the pilot.
//  warder        tethers one other hostile (less damage taken, slow healing) and fires a slow orb.
// Also here: the guard's swipe at contact, the elite's grab, and the health orb every fourth kill.
export const ROSTER=frozen({
 shieldbearer:{shield:60,arc:1.05,turn:.07,broken:45,bash:{lead:22,inside:2.6,reach:3,half:.8,rest:34}},
 lobber:{keep:5.5,lob:{lead:34,r:1.7,rest:60,range:10},pool:{life:120,damage:4,every:15}},
 stalker:{behind:2.4,cloak:75,pounce:{lead:16,r:1.5,from:4.2,rest:28}},
 swarmling:{pack:6,lunge:{lead:10,inside:2.2,r:.95,rest:26}},
 sapper:{pair:2,arm:{lead:24,inside:1.7,r:2.4,friendly:30}},
 warder:{tether:{range:9,guard:.4,heal:2,every:15},orb:{lead:20,speed:.17,life:110,r:.7,rest:80,range:11}},
 grab:{lead:20,r:1.35,hold:24,damage:8,every:4},
 swipe:{lead:14,inside:2,reach:2.5,half:.85,scale:.6,rest:22},
 orb:{every:4,heal:12,life:300,r:1.2}
})
// ---- Ground bosses beyond the Relay Keeper (directive V2.0 F-5, "More bosses") ----
// Bumped whenever the ground rules change what a visit can contain. The server and the planet
// page bundle this file: they deploy together.
export const GROUND_RULES_VERSION='ground-v3'
// Which boss a stage's world holds: the worlds rotate Kestrel IX, Rime III, Cinder VII, so the Keeper
// is the boss of stages 1, 4, 7..., the Frost Marshal of 2, 5, 8... and the Pyre Matriarch of 3, 6, 9...
export const BOSSES=Object.freeze(['keeper','marshal','matriarch'])
export const bossFor=(stage=1)=>BOSSES[worlds.indexOf(worldFor(stage))]||'keeper'
// Two pilots face a boss with this much more health (the Marshal and the Matriarch).
export const PAIR=2
// The Frost Marshal of Rime III: a warden's gun carriage that fights at range and takes the floor
// away. It keeps its aegis toward the pilot (direct hits from the front are soaked until the aegis
// breaks, which stuns it), holds 7 to 11 m, and works through a fixed cycle, then recharges with
// the aegis down. All times are ticks at HZ, sizes metres.
//  rail     a line from the Marshal through the pilot to the first column; a Bastion stops it.
//  fan      phase 2: three rails at once; phase 3: a second volley down the gaps.
//  barrage  shells on the pilot and to both sides (phase 2: behind as well); each leaves rime
//           that hurts to stand in. A Bastion between the Marshal and a landing spot stops that shell.
//  ring     a ring that spreads from the Marshal: dodge through it, or stand behind a column or a
//           Bastion. From phase 2 it has a notch to one side of the pilot that can be walked into;
//           phase 3 sends a whole ring and then a notched one.
//  repulse  only when a pilot is close: a cone, then it jets to the anchor farthest from the pilot
//           and lands on a marked circle.
//  flood    phase 2: the whole floor freezes except two marked circles.
//  storm    phase 3: the arena closes to a ring that shrinks; outside it hurts.
export const MARSHAL=frozen({
 hp:5.4,radius:2.3,speed:2.1,keep:[6.5,10.5],phases:[.66,.33],
 cycle:[['rail','barrage','rail','ring'],['fan','barrage','ring','flood'],['fan','ring','barrage','flood']],
 rest:[32,24,14],recharge:[60,54,45],
 aegis:{hp:90,arc:1.05,turn:.05,broken:75,mend:165},
 rail:{lead:28,reach:18,width:.9,damage:20,start:1.4},
 fan:{lead:32,spread:.36,echo:16},
 barrage:{lead:34,r:1.9,span:3.8,damage:18,pool:{r:1.7,life:105}},
 ring:{lead:26,speed:.4,width:1.1,reach:15,damage:18,again:24,notch:{off:.75,half:.45}},
 repulse:{lead:20,inside:4.2,reach:5.4,half:1,damage:16,every:240},
 relocate:{lead:26,air:10,r:2.8,damage:18},
 flood:{lead:56,safe:2.6,far:4.8,damage:34},
 storm:{warn:60,r0:17,r1:9,over:300,damage:5,every:15},
 summon:{type:'sentry',count:2,lead:42,ring:5},
 enrage:{haste:4}
})
// The Pyre Matriarch of Cinder VII: void fauna that nests in the smelter. Fast and close: she runs
// the pilot down and chains short warnings. Her rush is her weakness: if its marked lane ends on a
// column, or a Bastion is raised across it, she breaks herself on it and lies stunned and open.
//  rake    two sweeps to alternate sides (phase 2: a third, and a slam on the pilot's spot).
//  pounce  a leap onto a marked circle, from 5 m or more; two in a row in phase 2, three in phase 3.
//  rush    a charge down a marked lane to the first column or the edge of the deck. The lane
//          follows the pilot until 8 ticks before she goes.
//  snare   a thin lash: whoever it catches is held, and she pounces on them at once.
//  brood   phase 2: embers that fly at the nearest pilot and burst; outrun them, put a column or
//          a Bastion in their way, or dodge through one.
//  roar    phase 2: a wide circle around her; step out.
//  hatch   on turning to phase 2: four embers lie in a ring around her and fly after 42 ticks.
// Phase 3 (enraged): she moves faster, and her rush and her landings leave burning ground.
export const MATRIARCH=frozen({
 hp:5.2,radius:1.7,speed:6,close:3,chase:40,phases:[.66,.33],
 cycle:[['rake','pounce','rush','snare','rake','rush'],['pounce','rake','brood','rush','roar','snare'],['pounce','rush','roar','brood','rake','rush']],
 rest:[28,20,14],pant:[48,42,36],
 rake:{lead:16,gap:13,inside:4.4,reach:4.7,half:.85,swing:.5,damage:15,swings:[2,3,3],slam:{lead:20,r:2.3,damage:18}},
 pounce:{lead:20,air:8,from:12,least:5,r:2.5,short:1.4,damage:20,chain:[1,2,3],again:20,next:2.2},
 rush:{lead:24,lock:8,reach:15,step:.75,width:1.5,damage:22,crash:84,rest:20,least:3.5},
 snare:{lead:16,inside:8,reach:8.5,width:.7,damage:8,hold:28,follow:16,whiff:16},
 brood:{lead:24,count:[0,2,3],speed:4.4,r:1.1,life:150,hatch:15,damage:10},
 roar:{lead:26,inside:6,r:5.4,damage:22},
 hatch:{count:4,lead:42,ring:4},
 scorch:{r:1.25,life:150,gap:2.6},
 enrage:{haste:2,speed:1.15}
})
/** Where each boss turns to its next phase, as fractions of its health. */
export const phaseTurns=variant=>variant===0?KEEPER.phases:variant===1?MARSHAL.phases:variant===2?MATRIARCH.phases:[.5]
// One new idea a stage: the order the roster arrives in, from stage 2.
const ARRIVALS=Object.freeze(['swarmling','shieldbearer','lobber','stalker','sapper','warder'])
const waveCache=new Map()
// The waves of a visit. Stage 1 is the authored world; later stages add to its two escort waves
// from the roster unlocked so far, the newest always on the stage that introduces it.
export function wavesFor(stage=1){
 if(waveCache.has(stage))return waveCache.get(stage)
 const base=worldFor(stage).groups,pool=ARRIVALS.slice(0,Math.max(0,Math.min(ARRIVALS.length,stage-1)))
 let waves=base
 if(pool.length){
  const picks=[stage-1<=ARRIVALS.length?pool[pool.length-1]:pool[stage%pool.length],pool[(stage*2+1)%pool.length]]
  waves=base.map((group,i)=>{
   if(i>1||group.some(([kind])=>kind==='keeper')||i===1&&picks[1]===picks[0])return group
   const kind=picks[i],[,x,z]=group[0],n=ROSTER[kind].pack||ROSTER[kind].pair||1,extra=[]
   for(let k=0;k<n;k++)extra.push([kind,clamp(x+(i?-3:3)+1.1*Math.cos(k*2.1),-13,13),clamp(z+2+1.1*Math.sin(k*2.1),-20,20)])
   return [...group,...extra]
  })
 }
 waveCache.set(stage,waves)
 return waves
}
const bodyRadius=e=>e.type==='keeper'?(e.variant===1?MARSHAL.radius:e.variant===2?MATRIARCH.radius:3.47):e.type==='elite'?1.52:e.type==='swarmling'||e.type==='sapper'?.55:1.09
const turn=a=>Math.atan2(Math.sin(a),Math.cos(a))
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
export const REST={x:0,z:0,buttons:0}
// `aim` is optional: a heading in 256ths of a turn (0 is +z, 64 is +x). Without it the rules
// aim at the nearest hostile in sight. Every platform sends the same four fields.
export function controls(value){
 const keys=value&&Object.keys(value).length
 if(!value||keys<3||keys>4||keys===4&&!(Number.isInteger(value.aim)&&value.aim>=0&&value.aim<=255)||
  !Number.isFinite(value.x)||!Number.isFinite(value.z)||
  Math.abs(value.x)>1||Math.abs(value.z)>1||!Number.isInteger(value.buttons)||value.buttons<0||value.buttons>31)return null
 return keys===4?{x:value.x,z:value.z,buttons:value.buttons,aim:value.aim}:{x:value.x,z:value.z,buttons:value.buttons}
}
export function expedition(pilot='vanguard',stage=1,upgrades={}){
 const kit=kitOf(pilot),map=worldFor(stage),hp=KITS[kit].hp+12*(upgrades.suit||0)
 const heavy=kit==='bulwark'
 return {stage,upgrades,version:validateManifest(map).version,planet:map.id,phase:'landing',tick:0,wave:0,spawnAt:1,progress:0,
  player:{stage,x:0,z:12.7,yaw:Math.PI,kit,hp,max:hp,heavy,ready:[0,0,0,0,0],ult:0,inv:0,hurt:0,move:0},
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
// `grace` is how long the hit leaves the pilot untouchable. Ground that hurts a little at a time
// (acid, the storm) leaves none: standing in it must not shield a pilot from a real attack.
function hurt(s,n,source,grace=13){
 const p=s.player
 if(p.inv>s.tick)return
 if(p.guard>s.tick)n=Math.ceil(n/2)
 if(p.siege>s.tick)n=Math.ceil(n*KITS.bulwark.siege.taken)
 p.ult=Math.min(ULT,(p.ult||0)+3*n)
 p.regenAt=s.tick+5*HZ;p.hp=Math.max(0,p.hp-n);p.hitBy=source;if(grace)p.inv=s.tick+grace;p.hurt=s.tick+8
 if(!p.hp){s.fatalHit={source,damage:n};s.phase='failed';s.loot=[];s.progress=0}
}
function pickup(s,i){
 if(s.loot.length>=OUTPOST.capacity||s.loot.includes(i))return
 s.loot.push(i);event(s,'salvage',s.player.x,s.player.z,1.4,24)
}
function attack(s,e,n){
 if(e.open>s.tick)n=Math.round(n*KEEPER.exposed)
 if(e.guarded>s.tick)n=Math.max(1,Math.round(n*ROSTER.warder.tether.guard))
 if(e.type==='stalker')e.cloakAt=s.tick+ROSTER.stalker.cloak
 e.hp=Math.max(0,e.hp-n);e.hit=s.tick+4
 // Every boss turns twice: the Relay Keeper at 67% and 34%, the Marshal and the Matriarch at 66% and 33%.
 const turns=phaseTurns(e.variant)
 if(e.type==='keeper'&&e.hp&&e.phase<=turns.length&&e.hp<=e.max*turns[e.phase-1]){
  e.phase++;e.warn=null;e.spin=null;e.next=s.tick+23;e.open=0;e.n=0
  event(s,'shift',e.x,e.z,e.phase===3?6:5,24)
  if(e.variant!==0)bossShift(s,e)
  else if(e.phase===2)for(const dx of [-3,3])spawn(s,'guard',clamp(e.x+dx,-12,12),e.z)
  else e.panelNext=s.tick+KEEPER.panels.first
 }
}
function spawn(s,type,x,z){
 const zone=worldFor(s.stage),variant=worlds.indexOf(zone)
 const boss=type==='keeper'?variant===1?MARSHAL:variant===2?MATRIARCH:null:null
 const hp=Math.round(stats[type][0]*(type==='keeper'?(variant===0?KEEPER.hp:boss?boss.hp:1)*(s.ally?PAIR:1)*(1+Math.min(.8,((s.stage||1)-1)*.09)):1))

 const unit={stage:s.stage,variant,id:++s.serial,type,x,z,hp,max:hp,phase:1,next:s.tick+24,hit:0,warn:null}
 if(type==='shieldbearer'){unit.shield=ROSTER.shieldbearer.shield;unit.yaw=Math.PI}
 if(type==='stalker')unit.cloak=1
 if(boss){unit.boss=BOSSES[variant];unit.n=0;unit.next=s.tick+45}
 // The Marshal's aegis starts toward the landing pad.
 if(boss===MARSHAL){unit.shield=MARSHAL.aegis.hp;unit.yaw=0}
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
function strikeBoth(s,damage,source,inside,grace=13){
 const p=s.player,before=p.hp+(s.ally?.hp||0)
 if(inside(p))hurt(s,damage,source,grace)
 if(s.ally&&inside(s.ally)){
  const primary=s.player;s.player=s.ally;hurt(s,damage,source,grace);s.player=primary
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
// A pilot's hit. A veiled strike lands double and ends the veil; a marked target takes more.
// What it actually removes charges that pilot's ultimate.
function deal(s,q,e,n,direct=true){
 if(e.hp<=0)return
 const S=e.type==='keeper'?MARSHAL.aegis:ROSTER.shieldbearer
 if(direct&&e.shield>0&&!(e.stun>s.tick)&&!(e.open>s.tick)&&Math.abs(turn(Math.atan2(q.x-e.x,q.z-e.z)-(e.yaw||0)))<=S.arc){
  // The shield takes it. Enough of it and the shield breaks, leaving the bearer open.
  e.shield-=Math.round(n);e.hit=s.tick+4
  if(e.shield<=0){
   e.shield=0;e.warn=null;e.stun=s.tick+S.broken;e.next=Math.max(e.next,s.tick+S.broken);event(s,'shieldbreak',e.x,e.z,e.type==='keeper'?3:1.6,14)
   // The Marshal with its aegis broken is stunned and open, and whatever it was winding up is lost.
   if(e.type==='keeper'){e.open=e.stun;e.mend=s.tick+S.mend;move(e,0,0,1)}
  }
  else{const mark=event(s,'block',e.x,e.z,1,5);if(mark)mark.yaw=e.yaw}
  return
 }
 if(q.ambush>s.tick){n*=2;q.ambush=0;q.veil=0}
 if(e.marked>s.tick)n*=KITS.vanguard.drone.bonus
 const before=e.hp
 attack(s,e,Math.round(n))
 q.ult=Math.min(ULT,(q.ult||0)+before-e.hp)
}
const along=(z,e)=>{
 const ax=z.x2-z.x,az=z.z2-z.z,k=clamp(((e.x-z.x)*ax+(e.z-z.z)*az)/(ax*ax+az*az||1),0,1)
 return Math.hypot(z.x+ax*k-e.x,z.z+az*k-e.z)
}
// Things a pilot leaves in the world: a grenade in the air, a painted line, burning ground, a
// wall. Plain data, so a saved visit resumes with them. `owner` is 0 for the pilot the visit
// belongs to and 1 for the wingmate.
function zone(s,z){
 s.zones??=[]
 if(s.zones.length>=24)return null
 z.id=++s.serial;s.zones.push(z)
 return z
}
function zones(s,pilots){
 const t=s.tick,E=KITS.ember
 for(const e of s.enemies)if(e.burn>t&&t%E.burn.every===0&&pilots[e.burnBy||0])deal(s,pilots[e.burnBy||0],e,E.burn.damage,false)
 if(!s.zones?.length)return
 const keep=[]
 for(const z of s.zones){
  const q=pilots[z.owner]||pilots[0]
  if(z.kind==='frag'||z.kind==='meteor'){
   if(t<z.at){keep.push(z);continue}
   for(const e of s.enemies)if(dist(e,z)<=z.r+bodyRadius(e)*.5){deal(s,q,e,z.damage,false);if(z.stagger)stagger(s,e,z.stagger)}
   event(s,z.kind==='frag'?'blast':'meteor',z.x,z.z,z.r,12)
   if(z.kind==='meteor')keep.push({id:z.id,kind:'burn',owner:z.owner,x:z.x,z:z.z,r:z.r,until:t+z.life,dps:z.dps})
   continue
  }
  if(z.kind==='lance'){
   if(t<z.at){keep.push(z);continue}
   const end={x:z.x+z.ux*z.length,z:z.z+z.uz*z.length}
   for(const e of s.enemies)if(along({x:z.x,z:z.z,x2:end.x,z2:end.z},e)<=z.width/2+bodyRadius(e)*.5)deal(s,q,e,z.damage,false)
   event(s,'lancefire',end.x,end.z,z.width/2,16,[z.x,z.z])
   continue
  }
  if(z.kind==='nova'){
   const r=z.reach*Math.min(1,(t-z.start)/z.spread)
   for(const e of s.enemies)if(!z.hit.includes(e.id)&&dist(e,z)<=r+bodyRadius(e)*.5){
    z.hit.push(e.id);deal(s,q,e,z.damage,false);e.burn=t+E.flame.burn;e.burnBy=z.owner
   }
   if(t<z.start+z.spread)keep.push(z)
   continue
  }
  if(t>=z.until)continue
  keep.push(z)
  if(z.kind==='bastion')continue
  const inside=e=>z.kind==='burn'?dist(e,z)<=z.r+bodyRadius(e)*.5:along(z,e)<=z.w+bodyRadius(e)*.5
  for(const e of s.enemies){
   if(!inside(e))continue
   if(z.slow)e.slow=t+3
   if((t-z.id)%10===0)deal(s,q,e,z.dps/3,false)
  }
 }
 s.zones=keep
}
function hostileTurn(s,e){
 if(ROSTER[e.type])return rosterTurn(s,e)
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
   // Having fired, a sentry shifts sideways before it settles again.
   if(!--v.left){e.volley=null;e.next=t+B.rest;e.shift=t+36;e.side=e.n%2?1:-1}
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
   struck=strikeBoth(s,w.damage??dmg,e.type,o=>dist(o,e)<=w.reach&&Math.abs(turn(Math.atan2(o.x-e.x,o.z-e.z)-w.yaw))<=w.half)
   const mark=event(s,'sweep',e.x,e.z,w.reach,10);if(mark){mark.yaw=w.yaw;mark.half=w.half;if(struck)mark.hit=true}
   e.next=t+(w.rest??HOSTILE.sweep.rest)
   return
  }
  if(w.kind==='grab'){
   // Caught pilots are held where they stand; the elite follows up at once.
   const G=ROSTER.grab,caught=o=>w.areas.some(a=>dist(a,o)<=a.r)
   for(const o of [s.player,s.ally])if(o&&o.hp>0&&caught(o)&&!(o.inv>t))o.root=t+G.hold
   struck=strikeBoth(s,G.damage,e.type,caught)
   for(const a of w.areas){const mark=event(s,'grab',a.x,a.z,a.r,12);if(mark&&struck)mark.hit=true}
   e.next=t+(struck?6:HOSTILE.sweep.rest)
   return
  }
  if(w.kind==='leap')move(e,0,0)
  // A Bastion between a sentry and where its shell would land stops that shell.
  const live=w.kind==='mortar'?shelled(s,e,w.areas):w.areas
  struck=strikeBoth(s,dmg,e.type,o=>live.some(a=>dist(a,o)<=a.r))
  for(const a of live){const mark=event(s,'impact',a.x,a.z,a.r,12);if(mark&&struck)mark.hit=true}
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
  const f=Math.min(1,speed*(e.slow>t?KITS.ember.wall.slow:1)/HZ/Math.max(.01,dist(e,goal)))
  let x=(goal.x-e.x)*f,z=(goal.z-e.z)*f
  for(const o of s.enemies)if(o!==e&&dist(e,o)<1.35){x+=(e.x-o.x)*.031;z+=(e.z-o.z)*.031}
  const old={x:e.x,z:e.z}
  move(e,x,z)
  if(dist(old,e)<.016)move(e,z,-x)
  return
 }
 if(e.type==='sentry'&&e.shift>t){
  const old={x:e.x,z:e.z},step=speed*1.6/HZ
  move(e,uz*e.side*step,-ux*e.side*step)
  if(dist(old,e)<.01)e.shift=0
  return
 }
 if(t<e.next)return
 e.n=(e.n||0)+1
 if(e.type==='guard'&&d<=ROSTER.swipe.inside){
  const W=ROSTER.swipe,yaw=Math.atan2(ux,uz),areas=[]
  for(const a of [-.5,0,.5])areas.push({x:e.x+Math.sin(yaw+a)*W.reach*.62,z:e.z+Math.cos(yaw+a)*W.reach*.62,r:1})
  e.warn={kind:'sweep',at:t+W.lead+slow,areas,yaw,half:W.half,reach:W.reach,damage:Math.round(dmg*W.scale),rest:W.rest}
 }else if(e.type==='guard'){
  const C=HOSTILE.charge,length=Math.min(C.reach,d+C.over),areas=[]
  for(let k=1;k<length+.01;k+=1.4)areas.push({x:e.x+ux*k,z:e.z+uz*k,r:C.lane})
  e.warn={kind:'charge',at:t+C.lead+slow,areas,ux,uz,length,from:{x:e.x,z:e.z},to:{x:e.x+ux*length,z:e.z+uz*length}}
 }else if(e.type==='sentry'){
  if(e.n%3===0){
   const r=HOSTILE.mortar.r,areas=[{x:p.x,z:p.z,r}]
   if(e.variant===1)for(const side of [-1,1])areas.push({x:p.x+side*2.4*Math.cos(p.yaw),z:p.z-side*2.4*Math.sin(p.yaw),r:r*.87})
   e.warn={kind:'mortar',at:t+HOSTILE.mortar.lead+slow,areas}
  }else e.warn={kind:'burst',at:t+HOSTILE.burst.lead+slow,areas:[],from:{x:e.x,z:e.z},to:{x:p.x,z:p.z}}
 }else if(d<=HOSTILE.sweep.inside&&e.n%ROSTER.grab.every===0){
  const G=ROSTER.grab
  e.warn={kind:'grab',at:t+G.lead+slow,areas:[{x:p.x,z:p.z,r:G.r}]}
 }else if(d<=HOSTILE.sweep.inside){
  const S=HOSTILE.sweep,yaw=Math.atan2(ux,uz),areas=[]
  for(const a of [-.62,0,.62])areas.push({x:e.x+Math.sin(yaw+a)*S.reach*.62,z:e.z+Math.cos(yaw+a)*S.reach*.62,r:1.55})
  e.warn={kind:'sweep',at:t+S.lead+slow,areas,yaw,half:S.half,reach:S.reach}
 }else{
  const L=HOSTILE.leap,stop=Math.max(0,d-L.short)
  e.warn={kind:'leap',at:t+L.lead+slow,areas:[{x:p.x,z:p.z,r:L.r}],from:{x:e.x,z:e.z},to:{x:e.x+ux*stop,z:e.z+uz*stop}}
 }
}
function rosterTurn(s,e){
 const p=s.player,t=s.tick,d=dist(p,e),[,speed,,dmg]=stats[e.type],R=ROSTER[e.type]
 if(e.type==='stalker')e.cloak=e.cloakAt>t||e.warn||e.open>t||e.stun>t?0:1
 if(e.stun>t)return
 const ux=(p.x-e.x)/(d||1),uz=(p.z-e.z)/(d||1)
 const walk=(goal,pace=speed)=>{
  const g=walkingRoute(e,goal).next,f=Math.min(1,pace*(e.slow>t?KITS.ember.wall.slow:1)/HZ/Math.max(.01,dist(e,g)))
  let x=(g.x-e.x)*f,z=(g.z-e.z)*f
  for(const o of s.enemies)if(o!==e&&dist(e,o)<bodyRadius(e)+bodyRadius(o)*.4){x+=(e.x-o.x)*.031;z+=(e.z-o.z)*.031}
  const old={x:e.x,z:e.z}
  move(e,x,z)
  if(dist(old,e)<.016)move(e,z,-x)
 }
 const w=e.warn
 if(w){
  if(w.kind==='pounce'){
   const k=clamp((t-(w.at-6))/6,0,1)
   if(k>0){e.x=w.from.x+(w.to.x-w.from.x)*k;e.z=w.from.z+(w.to.z-w.from.z)*k}
  }
  if(t<w.at)return
  e.warn=null
  if(w.kind==='orb'){
   s.shots??=[]
   if(s.shots.length<18)s.shots.push({id:++s.serial,x:e.x+ux*.8,z:e.z+uz*.8,vx:ux*R.orb.speed,vz:uz*R.orb.speed,end:t+R.orb.life,source:e.type,damage:dmg,r:R.orb.r})
   e.next=t+R.orb.rest
   return
  }
  if(w.kind==='bash'){
   const struck=strikeBoth(s,dmg,e.type,o=>dist(o,e)<=w.reach&&Math.abs(turn(Math.atan2(o.x-e.x,o.z-e.z)-w.yaw))<=w.half)
   const mark=event(s,'sweep',e.x,e.z,w.reach,10);if(mark){mark.yaw=w.yaw;mark.half=w.half;if(struck)mark.hit=true}
   e.next=t+R.bash.rest
   return
  }
  if(w.kind==='pounce')move(e,0,0)
  // A lobbed canister is a shell too: a Bastion in its way stops it, and it leaves no pool.
  const live=w.kind==='lob'?shelled(s,w.from,w.areas):w.areas
  const struck=strikeBoth(s,dmg,e.type,o=>live.some(a=>dist(a,o)<=a.r))
  for(const a of live){const mark=event(s,w.kind==='arm'?'blast':'impact',a.x,a.z,a.r,12);if(mark&&struck)mark.hit=true}
  if(w.kind==='arm'){
   // The blast does not care whose side it is on.
   for(const o of s.enemies)if(o!==e&&dist(o,e)<=R.arm.r+bodyRadius(o)*.5)attack(s,o,R.arm.friendly)
   e.hp=0;e.spent=true
  }else if(w.kind==='lob'){
   s.pools??=[]
   const a=live[0]
   if(a&&s.pools.length<8){s.pools.push({id:++s.serial,x:a.x,z:a.z,r:a.r,until:t+R.pool.life});event(s,'pool',a.x,a.z,a.r,R.pool.life)}
   e.next=t+R.lob.rest
  }else if(w.kind==='pounce'){e.open=t+R.pounce.rest;e.next=t+R.pounce.rest+8;e.cloakAt=t+R.cloak}
  else e.next=t+R.lunge.rest
  return
 }
 if(e.open>t)return
 const sight=walkable(e,p,0)
 if(e.type==='shieldbearer'){
  const want=Math.atan2(ux,uz)
  e.yaw=turn((e.yaw??want)+clamp(turn(want-(e.yaw??want)),-R.turn,R.turn))
  if(d>R.bash.inside*.85){walk(p);return}
  if(t<e.next)return
  const areas=[]
  for(const a of [-.5,0,.5])areas.push({x:e.x+Math.sin(e.yaw+a)*R.bash.reach*.62,z:e.z+Math.cos(e.yaw+a)*R.bash.reach*.62,r:1.2})
  e.warn={kind:'bash',at:t+R.bash.lead,areas,yaw:e.yaw,half:R.bash.half,reach:R.bash.reach}
 }else if(e.type==='lobber'){
  if(d<R.keep-1)walk({stage:e.stage,x:clamp(e.x-ux*3,-13,13),z:clamp(e.z-uz*3,-20,20)})
  else if(d>R.lob.range||!sight){walk(p);return}
  if(t<e.next||d>R.lob.range||!sight)return
  e.warn={kind:'lob',at:t+R.lob.lead,areas:[{x:p.x,z:p.z,r:R.lob.r}],from:{x:e.x,z:e.z},to:{x:p.x,z:p.z}}
 }else if(e.type==='stalker'){
  if(d>R.pounce.from||t<e.next){
   // Work round to the pilot's back while it waits.
   walk(d>R.pounce.from+2?p:{stage:e.stage,x:clamp(p.x-Math.sin(p.yaw)*R.behind,-13,13),z:clamp(p.z-Math.cos(p.yaw)*R.behind,-20,20)})
   return
  }
  const stop=Math.max(0,d-1)
  e.warn={kind:'pounce',at:t+R.pounce.lead,areas:[{x:p.x,z:p.z,r:R.pounce.r}],from:{x:e.x,z:e.z},to:{x:e.x+ux*stop,z:e.z+uz*stop}}
  e.cloak=0
 }else if(e.type==='swarmling'){
  if(d>R.lunge.inside||t<e.next){if(d>1.3)walk(p);return}
  e.warn={kind:'lunge',at:t+R.lunge.lead,areas:[{x:e.x+ux*1.1,z:e.z+uz*1.1,r:R.lunge.r}]}
 }else if(e.type==='sapper'){
  if(d>R.arm.inside){
   // It flies: columns do not stop it.
   const step=Math.min(d,speed/HZ)
   e.x=clamp(e.x+ux*step,-17,17);e.z=clamp(e.z+uz*step,-19.5,19.5)
   return
  }
  e.warn={kind:'arm',at:t+R.arm.lead,areas:[{x:e.x,z:e.z,r:R.arm.r}]}
 }else{
  const T=R.tether
  let mate=s.enemies.find(o=>o.id===e.tether&&o.hp>0&&dist(o,e)<=T.range+2)
  if(!mate){
   let best=T.range
   for(const o of s.enemies)if(o!==e&&o.type!=='warder'&&o.type!=='sapper'&&o.hp>0&&dist(o,e)<=best){mate=o;best=dist(o,e)}
   e.tether=mate?.id||0
  }
  if(mate){
   mate.guarded=t+2
   if(t%T.every===0&&mate.hp<mate.max)mate.hp=Math.min(mate.max,mate.hp+T.heal)
   if(dist(mate,e)>4)walk(mate)
  }else if(d<4)walk({stage:e.stage,x:clamp(e.x-ux*3,-13,13),z:clamp(e.z-uz*3,-20,20)})
  if(t<e.next||!sight||d>R.orb.range)return
  e.warn={kind:'orb',at:t+R.orb.lead,areas:[],from:{x:e.x,z:e.z},to:{x:p.x,z:p.z}}
 }
}
// Bolts in flight. A column stops them; so does the edge of the deck.
function flyShots(s){
 if(!s.shots?.length)return
 const B=HOSTILE.burst,map=worldFor(s.stage),keep=[]
 for(const b of s.shots){
  b.x+=b.vx;b.z+=b.vz
  const blocked=s.tick>=b.end||Math.abs(b.x)>18||Math.abs(b.z)>20||map.obstacles.some(([x,z,r])=>Math.hypot(b.x-x,b.z-z)<r)
  const walled=s.zones?.some(z=>z.kind==='bastion'&&along(z,b)<.55)
  if(blocked||walled){if(s.tick<b.end)event(s,'spark',b.x,b.z,.7,6);continue}
  const r=(b.r??B.r)+.45
  if(strikeBoth(s,b.damage??B.damage,b.source,o=>dist(o,b)<r)){const mark=event(s,'impact',b.x,b.z,.8,8);if(mark)mark.hit=true;continue}
  if(dist(s.player,b)<r||s.ally&&dist(s.ally,b)<r)continue
  keep.push(b)
 }
 s.shots=keep
}
// Shells that a Bastion does not stop: a wall between where one is fired from and where it would
// land takes it, with a spark on the wall.
function shelled(s,from,areas){
 const live=[]
 for(const a of areas){
  const k=walled(s,from,a)
  if(k===null)live.push(a)
  else event(s,'spark',from.x+(a.x-from.x)*k,from.z+(a.z-from.z)*k,.7,6)
 }
 return live
}
// Where the segment a to b crosses the segment c to d, as a fraction of a to b, or null.
function crossing(a,b,c,d){
 const rx=b.x-a.x,rz=b.z-a.z,sx=d.x-c.x,sz=d.z-c.z,den=rx*sz-rz*sx
 if(Math.abs(den)<1e-9)return null
 const k=((c.x-a.x)*sz-(c.z-a.z)*sx)/den,u=((c.x-a.x)*rz-(c.z-a.z)*rx)/den
 return k>=0&&k<=1&&u>=0&&u<=1?k:null
}
// The first Bastion wall between two points: how far along a to b it stands (0 to 1), or null.
function walled(s,a,b){
 let first=null
 for(const z of s.zones||[])if(z.kind==='bastion'){
  const k=crossing(a,b,z,{x:z.x2,z:z.z2})
  if(k!==null&&(first===null||k<first))first=k
 }
 return first
}
// A column or a Bastion between a blast's centre and a pilot shelters them from it.
const sheltered=(s,c,o)=>!walkable(c,o,0,worldFor(s.stage))||walled(s,c,o)!==null
// How far a straight run from x, z goes before the first column (swollen by `pad`) or the edge of
// the deck: [length, whether a column stopped it].
function reachTo(stage,x,z,ux,uz,length,pad=0){
 let column=false
 for(const [ox,oz,r] of worldFor(stage).obstacles){
  const k=(ox-x)*ux+(oz-z)*uz,off=Math.hypot(x+ux*k-ox,z+uz*k-oz),R=r+pad
  if(off>=R)continue
  const hit=k-Math.sqrt(R*R-off*off)
  if(hit>0&&hit<length){length=hit;column=true}
 }
 const edge=(v,u,limit)=>{if(u>1e-9&&(limit-v)/u<length){length=(limit-v)/u;column=false}else if(u<-1e-9&&(-limit-v)/u<length){length=(-limit-v)/u;column=false}}
 edge(x,ux,17);edge(z,uz,19.5)
 return [Math.max(0,length),column]
}
// Whether a warned attack, as announced, strikes a pilot standing at `o` when it lands. The
// bosses' warnings say their shape; every older warning is its circles.
function inWarn(w,o){
 if(w.shape==='flood')return !w.safe.some(a=>dist(a,o)<=a.r)
 if(w.shape==='lines')return w.lines.some(l=>along(l,o)<=w.width)
 if(w.shape==='cone')return dist(o,w.from)<=w.reach&&Math.abs(turn(Math.atan2(o.x-w.from.x,o.z-w.from.z)-w.yaw))<=w.half
 if(w.shape==='ring')return false
 return w.areas.some(a=>dist(a,o)<=a.r)
}
/** The tick at which a pilot standing at `o` would next be struck by an attack that is already
 *  announced, or 0. Presentation and scripted pilots ask this; it decides nothing. */
export function threatened(s,o){
 let soon=0
 for(const e of s.enemies){
  const w=e.warn
  if(w&&w.at>s.tick&&w.areas&&inWarn(w,o)&&(!soon||w.at<soon))soon=w.at
 }
 return soon
}
/** The radius of the Marshal's storm at a tick. */
export const stormRadius=(S,t)=>S.r0+(S.r1-S.r0)*clamp((t-S.from)/S.over,0,1)
function puddle(s,x,z,r,life){
 s.pools??=[]
 if(s.pools.length>=12)return
 s.pools.push({id:++s.serial,x,z,r,until:s.tick+life});event(s,'pool',x,z,r,16)
}
// Reinforcements a boss calls are shown where they will arrive, then arrive.
function call(s,e,C){
 s.calls??=[]
 for(let i=0;i<C.count;i++){
  const a=(i+.5)*2*Math.PI/C.count
  const x=clamp(e.x+Math.sin(a)*C.ring,-12,12),z=clamp(e.z+Math.cos(a)*C.ring,-19,19)
  s.calls.push({at:s.tick+C.lead,type:C.type,x,z});event(s,'arrival',x,z,1.3,C.lead)
 }
}
// A boss other than the Keeper turns to its next phase.
function bossShift(s,e){
 const t=s.tick
 e.dash=null;e.stun=0;e.next=t+36
 if(e.variant===1){
  const M=MARSHAL
  e.shield=M.aegis.hp;e.mend=0
  if(e.phase===2)call(s,e,M.summon)
  else{
   // The storm closes on the middle of the fight.
   const p=s.player,S=M.storm
   s.storm={x:clamp((e.x+p.x)/2,-5,5),z:clamp((e.z+p.z)/2,-10,8),from:t+S.warn,r0:S.r0,r1:S.r1,over:S.over,damage:S.damage,every:S.every}
  }
 }else if(e.phase===2){
  // Her first clutch: four embers lie around her, marked, and fly when the warning is up.
  const H=MATRIARCH.hatch
  s.chasers??=[]
  for(let i=0;i<H.count&&s.chasers.length<6;i++){
   const a=(i+.5)*2*Math.PI/H.count,x=clamp(e.x+Math.sin(a)*H.ring,-17,17),z=clamp(e.z+Math.cos(a)*H.ring,-19.5,19.5)
   s.chasers.push({id:++s.serial,x,z,from:t+H.lead,until:t+H.lead+MATRIARCH.brood.life});event(s,'arrival',x,z,MATRIARCH.brood.r,H.lead)
  }
 }
 // The turn itself is the `shift` event; the enrage and the storm are read from the state.
 if(e.phase===3)e.enraged=t
}
// Things a boss has let loose that go on without it: reinforcements on their way, rings spreading
// over the floor, the storm, embers in flight. Plain data on the state, so a saved visit resumes
// with them. False once a pilot has fallen.
function hazards(s){
 const t=s.tick
 if(s.calls?.length)s.calls=s.calls.filter(c=>{if(c.at>t)return true;spawn(s,c.type,c.x,c.z);return false})
 if(s.waves?.length){
  const keep=[]
  for(const w of s.waves){
   const r=w.speed*(t-w.from)
   if(r>w.reach)continue
   keep.push(w)
   if(r<=0)continue
   strikeBoth(s,w.damage,w.source,o=>Math.abs(dist(o,w)-r)<=w.width/2&&!(w.gap&&Math.abs(turn(Math.atan2(o.x-w.x,o.z-w.z)-w.gap.yaw))<=w.gap.half)&&!sheltered(s,w,o))
   if(s.phase==='failed')return false
  }
  s.waves=keep
 }
 const S=s.storm
 if(S&&t>=S.from&&(t-S.from)%S.every===0){
  const r=stormRadius(S,t)
  strikeBoth(s,S.damage,'storm',o=>dist(o,S)>r,0)
  if(s.phase==='failed')return false
 }
 if(s.chasers?.length){
  const C=MATRIARCH.brood,map=worldFor(s.stage),keep=[]
  for(const c of s.chasers){
   if(t>=c.until)continue
   if(t<c.from){keep.push(c);continue}
   let q=null,near=Infinity
   for(const o of [s.player,s.ally])if(o&&o.hp>0&&!(o.veil>t)&&dist(o,c)<near){q=o;near=dist(o,c)}
   if(q){
    const from={x:c.x,z:c.z},step=Math.min(near,C.speed/HZ)
    c.x+=(q.x-c.x)/(near||1)*step;c.z+=(q.z-c.z)/(near||1)*step
    // A column or a Bastion in its way ends it.
    if(walled(s,from,c)!==null||map.obstacles.some(([x,z,r])=>Math.hypot(c.x-x,c.z-z)<r)){event(s,'spark',c.x,c.z,.7,6);continue}
    if(near-step<=C.r){
     // It bursts on whoever it reaches. A pilot in the middle of a dodge is not hurt by it.
     const struck=strikeBoth(s,C.damage,'brood',o=>dist(o,c)<=C.r+.3)
     const mark=event(s,'impact',c.x,c.z,C.r,8);if(mark&&struck)mark.hit=true
     if(s.phase==='failed')return false
     continue
    }
   }
   keep.push(c)
  }
  s.chasers=keep
 }
 return true
}
// Circles along a line, for an older page and for anything that only reads `areas`.
function beads(l,r){
 const out=[],length=Math.hypot(l.x2-l.x,l.z2-l.z),n=Math.max(1,Math.ceil(length/(r*1.8)))
 for(let i=0;i<=n;i++)out.push({x:l.x+(l.x2-l.x)*i/n,z:l.z+(l.z2-l.z)*i/n,r})
 return out
}
const ANCHORS=Object.freeze([[0,-15],[-9,-9],[9,-9],[0,-3],[-9,4],[9,4],[0,10],[-9,14],[9,14]])
// Where the Marshal jets to: far from the pilot, not across the whole deck, clear of the columns.
function anchor(s,e,p){
 let best=null,score=-Infinity
 for(const [x,z] of ANCHORS){
  const q={x,z},hop=dist(q,e)
  if(hop<5||hop>20||worldFor(s.stage).obstacles.some(([ox,oz,r])=>Math.hypot(ox-x,oz-z)<r+2.4))continue
  if(s.storm&&dist(q,s.storm)>s.storm.r1-2.5)continue
  const v=Math.min(dist(q,p),12)-.15*hop
  if(v>score){best=q;score=v}
 }
 return best
}
// The two circles that stay clear in a flood: one a short walk to the side of each pilot (alone,
// one to each side), on open floor, in sight, and inside the storm if there is one.
function shelters(s,e,p){
 const F=MARSHAL.flood,map=worldFor(s.stage),out=[]
 const side=(e.floods=(e.floods||0)+1)%2?1:-1
 const place=(q,way,far)=>{
  const base=Math.atan2(q.x-e.x,q.z-e.z)+way*Math.PI/2
  for(const d of [far,far-1.5,far+1.5])for(const a of [0,.6,-.6,1.2,-1.2,Math.PI,Math.PI-.6,Math.PI+.6]){
   const z={stage:s.stage,x:q.x+Math.sin(base+a)*d,z:q.z+Math.cos(base+a)*d}
   if(Math.abs(z.x)>12.5||Math.abs(z.z)>18.5||dist(z,e)<bodyRadius(e)+1||map.obstacles.some(([x,v,r])=>Math.hypot(x-z.x,v-z.z)<r+1)||
    !walkable(q,z,.4899,map)||s.storm&&dist(z,s.storm)>s.storm.r1-1||out.some(o=>dist(o,z)<F.safe))continue
   return {x:z.x,z:z.z,r:F.safe}
  }
  return null
 }
 const other=s.ally&&s.ally.hp>0&&s.ally!==p?s.ally:null
 const first=place(p,side,F.far)||{x:p.x,z:p.z,r:F.safe}
 out.push(first)
 const second=other&&dist(other,first)>F.far?place(other,side,F.far):place(p,-side,F.far+1.5)
 if(second)out.push(second)
 return out
}
function marshalTurn(s,e){
 const M=MARSHAL,p=s.player,t=s.tick,ph=Math.min(3,e.phase)-1,cycle=M.cycle[ph]
 if(e.stun>t)return
 // The aegis comes back a while after it broke.
 if(!(e.shield>0)&&e.mend&&t>=e.mend){e.shield=M.aegis.hp;e.mend=0}
 if(e.open>t)return
 const d=dist(p,e),ux=(p.x-e.x)/(d||1),uz=(p.z-e.z)/(d||1),haste=e.phase>=3?M.enrage.haste:0
 // An attack of the cycle is over: on to the next, and after the last one it recharges, aegis down.
 const done=()=>{
  e.n=(e.n||0)+1;e.next=t+M.rest[ph]
  if(e.n%cycle.length===0){const rest=M.recharge[ph];e.open=t+rest;e.next=t+rest;event(s,'vent',e.x,e.z,2,rest)}
 }
 const rails=(yaw,offsets,lead,kind,echo=false)=>{
  const lines=[]
  for(const off of offsets){
   const a=yaw+off,sx=Math.sin(a),sz=Math.cos(a),x=e.x+sx*M.rail.start,z=e.z+sz*M.rail.start
   const [length]=reachTo(e.stage,x,z,sx,sz,M.rail.reach)
   lines.push({x,z,x2:x+sx*length,z2:z+sz*length})
  }
  return {kind,shape:'lines',at:t+lead,lines,width:M.rail.width,areas:lines.flatMap(l=>beads(l,M.rail.width)),yaw,...(echo?{echo:true}:{})}
 }
 const w=e.warn
 if(w){
  if(w.kind==='relocate'){
   const k=clamp((t-(w.at-M.relocate.air))/M.relocate.air,0,1)
   if(k>0){e.x=w.from.x+(w.to.x-w.from.x)*k;e.z=w.from.z+(w.to.z-w.from.z)*k}
  }
  if(t<w.at)return
  e.warn=null
  if(w.kind==='rail'||w.kind==='fan'){
   // A Bastion across a rail stops it there.
   const fired=w.lines.map(l=>{const k=walled(s,l,{x:l.x2,z:l.z2});return k===null?l:{x:l.x,z:l.z,x2:l.x+(l.x2-l.x)*k,z2:l.z+(l.z2-l.z)*k}})
   const struck=strikeBoth(s,M.rail.damage,'rail',o=>fired.some(l=>along(l,o)<=w.width))
   for(const l of fired){const mark=event(s,'panelfire',l.x2,l.z2,w.width,10,[l.x,l.z]);if(mark&&struck)mark.hit=true}
   if(s.phase==='failed')return
   // Enraged, a second volley follows down the gaps of the first.
   if(w.kind==='fan'&&e.phase>=3&&!w.echo){e.warn=rails(w.yaw,[-M.fan.spread/2,M.fan.spread/2],M.fan.echo,'fan',true);return}
   done();return
  }
  if(w.kind==='barrage'){
   const B=M.barrage,live=shelled(s,w.from,w.areas)
   const struck=strikeBoth(s,B.damage,'barrage',o=>live.some(a=>dist(a,o)<=a.r))
   for(const a of live){const mark=event(s,'impact',a.x,a.z,a.r,12);if(mark&&struck)mark.hit=true;puddle(s,a.x,a.z,B.pool.r,B.pool.life)}
   if(s.phase==='failed')return
   done();return
  }
  if(w.kind==='ring'){
   const R=M.ring
   s.waves??=[]
   for(let i=0;i<w.count;i++)s.waves.push({id:++s.serial,x:e.x,z:e.z,from:t+i*R.again,speed:R.speed,width:R.width,reach:R.reach,damage:R.damage,source:'ring',...(w.gap&&i===w.count-1?{gap:w.gap}:{})})
   // The bosses' moments reuse kinds an older page and the sound table already know; `look` says
   // which picture a page that knows these bosses draws for it.
   const mark=event(s,'sweep',e.x,e.z,R.reach,20);if(mark){mark.look='ring';mark.speed=R.speed;mark.width=R.width}
   done();return
  }
  if(w.kind==='repulse'){
   const struck=strikeBoth(s,M.repulse.damage,'repulse',o=>inWarn(w,o))
   const mark=event(s,'sweep',e.x,e.z,w.reach,10);if(mark){mark.yaw=w.yaw;mark.half=w.half;if(struck)mark.hit=true}
   if(s.phase==='failed')return
   e.shoveAt=t+M.repulse.every
   // Having cleared its ground it jets away and lands on a marked circle.
   const to=anchor(s,e,p)
   if(to)e.warn={kind:'relocate',shape:'circles',at:t+M.relocate.lead,areas:[{x:to.x,z:to.z,r:M.relocate.r}],from:{x:e.x,z:e.z},to}
   else e.next=t+M.rest[ph]
   return
  }
  if(w.kind==='relocate'){
   move(e,0,0,1)
   const struck=strikeBoth(s,M.relocate.damage,'relocate',o=>inWarn(w,o))
   for(const a of w.areas){const mark=event(s,'impact',a.x,a.z,a.r,12);if(mark&&struck)mark.hit=true}
   e.next=t+M.rest[ph]
   return
  }
  if(w.kind==='flood'){
   const struck=strikeBoth(s,M.flood.damage,'flood',o=>inWarn(w,o))
   const mark=event(s,'impact',e.x,e.z,M.flood.safe,14);if(mark){mark.look='flood';mark.safe=w.safe;if(struck)mark.hit=true}
   if(s.phase==='failed')return
   done()
  }
  return
 }
 // Not winding up: turn the aegis toward the pilot and hold the range it likes.
 const want=Math.atan2(ux,uz)
 e.yaw=turn((e.yaw??want)+clamp(turn(want-(e.yaw??want)),-M.aegis.turn,M.aegis.turn))
 const sight=walkable(e,p,0)
 if(t<e.next){
  let goal=null
  if(s.storm&&dist(e,s.storm)>stormRadius(s.storm,t)-3.5)goal=s.storm
  else if(d<M.keep[0])goal={x:e.x-ux*3,z:e.z-uz*3}
  else if(d>M.keep[1]||!sight)goal=walkingRoute(e,p).next
  if(goal){
   const f=Math.min(1,M.speed*(e.slow>t?KITS.ember.wall.slow:1)/HZ/Math.max(.01,dist(e,goal)))
   move(e,(goal.x-e.x)*f,(goal.z-e.z)*f,1)
  }
  return
 }
 if(d<=M.repulse.inside&&t>=(e.shoveAt||0)){
  const R=M.repulse,areas=[]
  for(const a of [-.6,0,.6])areas.push({x:e.x+Math.sin(want+a)*R.reach*.62,z:e.z+Math.cos(want+a)*R.reach*.62,r:1.9})
  e.yaw=want
  e.warn={kind:'repulse',shape:'cone',at:t+R.lead,areas,from:{x:e.x,z:e.z},yaw:want,half:R.half,reach:R.reach}
  return
 }
 let kind=cycle[(e.n||0)%cycle.length]
 if((kind==='rail'||kind==='fan')&&!sight)kind='barrage'
 if(kind==='rail')e.warn=rails(want,[0],M.rail.lead-haste,'rail')
 else if(kind==='fan')e.warn=rails(want,[-M.fan.spread,0,M.fan.spread],M.fan.lead-haste,'fan')
 else if(kind==='barrage'){
  // On the pilot and to both sides across the line of fire; from the second phase behind as
  // well, so the way out is toward the Marshal.
  const B=M.barrage,areas=[{x:p.x,z:p.z,r:B.r}]
  for(const side of [-1,1])areas.push({x:clamp(p.x+side*uz*B.span,-17,17),z:clamp(p.z-side*ux*B.span,-19.5,19.5),r:B.r})
  if(e.phase>=2)areas.push({x:clamp(p.x+ux*B.span,-17,17),z:clamp(p.z+uz*B.span,-19.5,19.5),r:B.r})
  const mate=s.ally&&s.ally.hp>0&&s.ally!==p?s.ally:null
  if(mate&&!areas.some(a=>dist(a,mate)<=a.r))areas.push({x:mate.x,z:mate.z,r:B.r})
  e.warn={kind:'barrage',shape:'circles',at:t+B.lead-haste,areas,from:{x:e.x,z:e.z}}
 }else if(kind==='ring'){
  const R=M.ring
  // The notch opens to one side of the pilot, the other side each time.
  const gap=e.phase>=2?{yaw:turn(want+((e.rings=(e.rings||0)+1)%2?1:-1)*R.notch.off),half:R.notch.half}:null
  e.warn={kind:'ring',shape:'ring',at:t+R.lead-haste,areas:[],from:{x:e.x,z:e.z},reach:R.reach,speed:R.speed,width:R.width,count:e.phase>=3?2:1,again:R.again,...(gap?{gap}:{})}
 }else e.warn={kind:'flood',shape:'flood',at:t+M.flood.lead,areas:[],safe:shelters(s,e,p)}
}
function matriarchTurn(s,e){
 const X=MATRIARCH,p=s.player,t=s.tick,ph=Math.min(3,e.phase)-1,cycle=X.cycle[ph]
 const wild=e.phase>=3,haste=wild?X.enrage.haste:0,slow=e.slow>t?KITS.ember.wall.slow:1
 if(e.stun>t)return
 const done=(extra=0)=>{
  e.n=(e.n||0)+1;e.next=t+X.rest[ph]+extra
  // The end of a cycle: she stops to pant, open.
  if(e.n%cycle.length===0){const rest=X.pant[ph];e.open=t+rest;e.next=t+rest;event(s,'vent',e.x,e.z,2,rest)}
 }
 if(e.dash){
  const R=X.rush,q=e.dash,step=Math.min(R.step*slow,q.left),old={x:e.x,z:e.z},next={x:e.x+q.ux*step,z:e.z+q.uz*step}
  const wall=walled(s,old,next)
  if(wall!==null){e.x=old.x+(next.x-old.x)*wall*.9;e.z=old.z+(next.z-old.z)*wall*.9}
  else{e.x=next.x;e.z=next.z;q.left-=step}
  // One rush strikes a pilot once, however far she carries them.
  const fresh=[s.player,s.ally].filter(o=>o&&dist(o,e)<R.width&&o.rushed!==q.id)
  for(const o of fresh)if(!(o.inv>t))o.rushed=q.id
  strikeBoth(s,R.damage,'rush',o=>fresh.includes(o))
  if(s.phase==='failed')return
  if(wild){
   q.trail+=step
   if(q.trail>=X.scorch.gap){q.trail=0;puddle(s,e.x,e.z,X.scorch.r,X.scorch.life)}
  }
  if(wall!==null||q.left<=.001){
   e.dash=null
   if(wall!==null||q.crash){
    // A column or a Bastion stopped her: stunned, and open for as long.
    e.stun=t+R.crash;e.open=t+R.crash;e.n=(e.n||0)+1;e.next=t+R.crash+6
    const mark=event(s,'shieldbreak',e.x,e.z,2.2,14);if(mark)mark.look='crash'
    event(s,'vent',e.x,e.z,2,R.crash)
   }else{event(s,'impact',e.x,e.z,1.4,10);done(R.rest)}
  }
  return
 }
 if(e.open>t)return
 const d=dist(p,e),ux=(p.x-e.x)/(d||1),uz=(p.z-e.z)/(d||1),facing=Math.atan2(ux,uz)
 const cone=(yaw,left,lead,sign)=>{
  const K=X.rake,areas=[]
  for(const a of [-.5,0,.5])areas.push({x:e.x+Math.sin(yaw+a)*K.reach*.62,z:e.z+Math.cos(yaw+a)*K.reach*.62,r:1.7})
  return {kind:'rake',shape:'cone',at:t+lead,areas,from:{x:e.x,z:e.z},yaw,half:K.half,reach:K.reach,left,sign}
 }
 const leap=(o,left,lead,r=X.pounce.r)=>{
  const P=X.pounce,far=dist(o,e),stop=Math.max(0,far-P.short),vx=(o.x-e.x)/(far||1),vz=(o.z-e.z)/(far||1)
  return {kind:'pounce',shape:'circles',at:t+lead,areas:[{x:o.x,z:o.z,r}],from:{x:e.x,z:e.z},to:{x:e.x+vx*stop,z:e.z+vz*stop},left}
 }
 // Her rush: a lane from her through the pilot to the first column or the edge of the deck.
 const lane=at=>{
  const [length,crash]=reachTo(e.stage,e.x,e.z,ux,uz,X.rush.reach,1)
  if(length<X.rush.least)return null
  const to={x:e.x+ux*length,z:e.z+uz*length},line={x:e.x,z:e.z,x2:to.x,z2:to.z}
  return {kind:'rush',shape:'lines',at,lock:at-X.rush.lock,lines:[line],width:X.rush.width,areas:beads(line,X.rush.width),ux,uz,length,crash,from:{x:e.x,z:e.z},to}
 }
 const w=e.warn
 if(w){
  // The lane follows the pilot until just before she goes.
  if(w.kind==='rush'&&t<w.lock){const aimed=lane(w.at);if(aimed)e.warn=aimed;return}
  if(w.kind==='pounce'){
   const k=clamp((t-(w.at-X.pounce.air))/X.pounce.air,0,1)
   if(k>0){e.x=w.from.x+(w.to.x-w.from.x)*k;e.z=w.from.z+(w.to.z-w.from.z)*k}
  }
  if(t<w.at)return
  e.warn=null
  if(w.kind==='rake'){
   const K=X.rake
   const struck=strikeBoth(s,K.damage,'rake',o=>inWarn(w,o))
   const mark=event(s,'sweep',e.x,e.z,w.reach,10);if(mark){mark.yaw=w.yaw;mark.half=w.half;if(struck)mark.hit=true}
   if(s.phase==='failed')return
   // The next swing comes from the other side, aimed where the pilot is now.
   if(w.left>1)e.warn=w.left===2&&K.swings[ph]>2
    ?{kind:'slam',shape:'circles',at:t+K.slam.lead,areas:[{x:p.x,z:p.z,r:K.slam.r}]}
    :cone(facing-w.sign*K.swing,w.left-1,K.gap,-w.sign)
   else done()
   return
  }
  if(w.kind==='slam'||w.kind==='roar'){
   const struck=strikeBoth(s,w.kind==='slam'?X.rake.slam.damage:X.roar.damage,w.kind,o=>inWarn(w,o))
   for(const a of w.areas){const mark=event(s,'impact',a.x,a.z,a.r,12);if(mark&&struck)mark.hit=true}
   if(s.phase==='failed')return
   done();return
  }
  if(w.kind==='pounce'){
   const P=X.pounce
   move(e,0,0,1)
   const struck=strikeBoth(s,P.damage,'pounce',o=>inWarn(w,o))
   for(const a of w.areas){const mark=event(s,'impact',a.x,a.z,a.r,12);if(mark&&struck)mark.hit=true}
   if(s.phase==='failed')return
   if(wild)puddle(s,w.areas[0].x,w.areas[0].z,X.scorch.r,X.scorch.life)
   // The leaps that follow the first are quicker and land on a smaller mark.
   if(w.left>1&&dist(p,e)<=P.from)e.warn=leap(p,w.left-1,P.again-haste,P.next)
   else done()
   return
  }
  if(w.kind==='rush'){
   e.dash={id:t,ux:w.ux,uz:w.uz,left:w.length,crash:w.crash,trail:0}
   const run=event(s,'sweep',w.to.x,w.to.z,X.rush.width,Math.ceil(w.length/X.rush.step),[w.from.x,w.from.z]);if(run)run.look='rush'
   return
  }
  if(w.kind==='snare'){
   const N=X.snare,held=[]
   for(const o of [s.player,s.ally])if(o&&o.hp>0&&inWarn(w,o)&&!(o.inv>t)){o.root=t+N.hold;held.push(o)}
   const struck=strikeBoth(s,N.damage,'snare',o=>inWarn(w,o))
   const l=w.lines[0],mark=event(s,'sweep',l.x2,l.z2,w.width,10,[l.x,l.z]);if(mark){mark.look='lash';if(struck)mark.hit=true}
   for(const o of held){const grip=event(s,'grab',o.x,o.z,1.2,12);if(grip)grip.hit=true}
   if(s.phase==='failed')return
   // Whoever she holds, she is on at once.
   if(held.length)e.warn=leap(held[0],1,N.follow)
   else done(N.whiff)
   return
  }
  if(w.kind==='brood'){
   const B=X.brood
   s.chasers??=[]
   for(let i=0;i<B.count[ph]&&s.chasers.length<6;i++){
    // They hatch behind her and wait a moment before they fly.
    const a=facing+Math.PI+(i-(B.count[ph]-1)/2)*.9
    s.chasers.push({id:++s.serial,x:clamp(e.x+Math.sin(a)*(X.radius+.6),-17,17),z:clamp(e.z+Math.cos(a)*(X.radius+.6),-19.5,19.5),from:t+B.hatch,until:t+B.life})
   }
   const hatch=event(s,'arrival',e.x,e.z,2,14);if(hatch)hatch.look='brood'
   done()
  }
  return
 }
 const approach=()=>{
  if(d<=X.close)return
  const goal=walkingRoute(e,p).next,f=Math.min(1,X.speed*(wild?X.enrage.speed:1)*slow/HZ/Math.max(.01,dist(e,goal)))
  const old={x:e.x,z:e.z}
  move(e,(goal.x-e.x)*f,(goal.z-e.z)*f,1)
  if(dist(old,e)<.016)move(e,(goal.z-e.z)*f,-(goal.x-e.x)*f,1)
 }
 if(t<e.next){approach();return}
 let kind=cycle[(e.n||0)%cycle.length]
 // Her close moves need the pilot in reach: she runs them down for a moment, then leaps instead.
 if((kind==='rake'||kind==='roar'||kind==='snare')&&d>X[kind].inside){
  if(t-e.next<X.chase){approach();return}
  kind='pounce'
 }
 const sight=walkable(e,p,0)
 if(kind==='snare'&&!sight)kind='pounce'
 if(kind==='pounce'&&d>X.pounce.from)kind='rush'
 // She leaps from a distance; on top of the pilot she rakes instead.
 if(kind==='pounce'&&d<X.pounce.least)kind=d<=X.rake.inside?'rake':'rush'
 let run=null
 if(kind==='rush'){
  run=lane(t+X.rush.lead-haste)
  if(!run){if(d>X.pounce.from){approach();return};kind=d<=X.rake.inside?'rake':'pounce'}
 }
 if(kind==='rake')e.warn=cone(facing+X.rake.swing,X.rake.swings[ph],X.rake.lead-haste,1)
 else if(kind==='pounce')e.warn=leap(p,X.pounce.chain[ph],X.pounce.lead-haste)
 else if(kind==='rush')e.warn=run
 else if(kind==='snare'){
  const N=X.snare,[length]=reachTo(e.stage,e.x,e.z,ux,uz,N.reach),line={x:e.x,z:e.z,x2:e.x+ux*length,z2:e.z+uz*length}
  e.warn={kind:'snare',shape:'lines',at:t+N.lead,lines:[line],width:N.width,areas:beads(line,N.width)}
 }else if(kind==='brood')e.warn={kind:'brood',shape:'self',at:t+X.brood.lead,areas:[],from:{x:e.x,z:e.z}}
 else e.warn={kind:'roar',shape:'circles',at:t+X.roar.lead-haste,areas:[{x:e.x,z:e.z,r:X.roar.r}]}
}
function enemyTurn(s,e){
 // Regular hostiles own their attacks. A wind-up saved by an older build (no kind) still
 // resolves below exactly as it was announced.
 if(e.type!=='keeper'&&!(e.warn&&!e.warn.kind))return hostileTurn(s,e)
 // The Marshal and the Matriarch have turns of their own.
 if(e.type==='keeper'&&e.variant&&!(e.warn&&!e.warn.kind))return e.variant===1?marshalTurn(s,e):matriarchTurn(s,e)
 const p=s.player,d=dist(p,e),boss=e.type==='keeper'
 const [,base,reach,dmg]=stats[e.type]
 const speed=base+(e.variant===2?.85:0),range=reach+(e.variant===1?2:0)
 if(boss&&e.variant===0&&e.phase===3){
  // Floor strips across the arena, alternating so that standing still is never safe twice.
  const P=KEEPER.panels,q=e.panels
  if(q&&s.tick>=q.at){
   const struck=strikeBoth(s,P.damage,'panel',o=>q.strips.some(z=>along(z,o)<=P.width))
   for(const z of q.strips){const mark=event(s,'panelfire',z.x2,z.z2,P.width,10,[z.x,z.z]);if(mark&&struck)mark.hit=true}
   e.panels=null;e.panelNext=s.tick+P.every
   if(s.phase==='failed')return
  }else if(!q&&s.tick>=(e.panelNext||0)){
   const shift=(e.panelCount=(e.panelCount||0)+1)%2?0:P.gap/2,strips=[]
   for(const k of [-1,0,1]){
    const z=clamp(p.z+k*P.gap+shift,-19.5,19.5)
    strips.push({x:-14,z,x2:14,z2:z})
    event(s,'panel',14,z,P.width,P.lead,[-14,z])
   }
   e.panels={at:s.tick+P.lead,strips}
  }
 }
 if(e.spin){
  // The beam turns about the Keeper. It strikes whoever it crosses, once each pass.
  const S=KEEPER.spin,a=e.spin.yaw+e.spin.dir*S.rate*(s.tick-e.spin.from)
  strikeBoth(s,dmg,e.type,o=>{const far=dist(o,e);return far>1&&far<=S.reach&&Math.abs(turn(Math.atan2(o.x-e.x,o.z-e.z)-a))<=Math.atan2(S.width,far)})
  if(s.tick>=e.spin.until&&s.phase!=='failed'){
   e.spin=null;e.n=(e.n||0)+1;e.next=s.tick+KEEPER.rest[e.phase-1]
   if(e.n%keeperCycle(e).length===0){
    const rest=KEEPER.vent[e.phase>=2?1:0]
    e.open=s.tick+rest;e.next=s.tick+rest
    event(s,'vent',e.x,e.z,2,rest)
   }
  }
  return
 }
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
   e.next=s.tick+(boss?KEEPER.rest[Math.min(3,e.phase)-1]:42);e.warn=null
   if(w.kind==='spin'&&s.phase!=='failed'){
    const S=KEEPER.spin
    e.spin={from:s.tick,until:s.tick+S.life,yaw:w.yaw,dir:w.dir}
    const mark=event(s,'spin',e.x,e.z,S.reach,S.life);if(mark){mark.yaw=w.yaw;mark.dir=w.dir;mark.rate=S.rate}
    return
   }
   if(boss&&e.variant===0){
    e.n=(e.n||0)+1
    if(e.n%keeperCycle(e).length===0&&s.phase!=='failed'){
     const rest=KEEPER.vent[e.phase>=2?1:0]
     e.open=s.tick+rest;e.next=s.tick+rest
     event(s,'vent',e.x,e.z,2,rest)
    }
   }
  }
 }else if(d>range*.83||!walkable(e,p,0)){
  // Move around the column before winding up. Once telegraphed, the ground
  // impact stays where it was marked even if the pilot dodges behind cover.
  const goal=walkingRoute(e,p).next
  const f=Math.min(1,(speed+(e.phase>=2?1:0))*(e.slow>s.tick?KITS.ember.wall.slow:1)/HZ/Math.max(.01,dist(e,goal)))
  let x=(goal.x-e.x)*f,z=(goal.z-e.z)*f
  for(const o of s.enemies)if(o!==e&&dist(e,o)<1.35){x+=(e.x-o.x)*.031;z+=(e.z-o.z)*.031}
  const old={x:e.x,z:e.z}
  move(e,x,z,boss?1:.49)
  if(dist(old,e)<.016)move(e,z,-x,boss?1:.49)
 }else if(s.tick>=e.next){
  const r=boss?2.6:e.type==='elite'?2.1:1.52
  let areas=[{x:p.x,z:p.z,r}]
  const kind=boss&&e.variant===0?keeperCycle(e)[(e.n||0)%keeperCycle(e).length]:null
  let spin=null
  if(kind==='spin'){
   // Starts off to one side of the pilot and comes round toward them.
   const S=KEEPER.spin,dir=e.spinCount=(e.spinCount||1)*-1,yaw=turn(Math.atan2(p.x-e.x,p.z-e.z)-dir*S.start)
   areas=[]
   for(let k=3.2;k<=S.reach;k+=2.2)areas.push({x:e.x+Math.sin(yaw)*k,z:e.z+Math.cos(yaw)*k,r:S.width+.2})
   spin={yaw,dir}
  }else if(kind==='lance'){
   const ux=(p.x-e.x)/(d||1),uz=(p.z-e.z)/(d||1),L=KEEPER.lance
   areas=L.reach.map(k=>({x:p.x+ux*k*L.step,z:p.z+uz*k*L.step,r:L.r}))
  }else if(e.variant===1){
   // Frost barrages cut across the current heading.
   const a=p.yaw,span=boss?3.6:2.4
   for(const side of [-1,1])areas.push({x:p.x+side*span*Math.cos(a),z:p.z-side*span*Math.sin(a),r:r*.87})
   if(boss&&e.phase>=2)areas.push({x:p.x+4*Math.sin(a),z:p.z+4*Math.cos(a),r})
  }else if(e.variant===2){
   for(const f of (boss?[.25,.5,.75]:[.5]))areas.push({x:e.x+f*(p.x-e.x),z:e.z+f*(p.z-e.z),r})
  }else{
  if(boss&&e.phase>=2&&Math.hypot(p.x-e.x,p.z-e.z)>3.5)areas.push({x:e.x,z:e.z,r:3.2})
  if(e.phase>=2)for(const offset of [-3.7,3.7])areas.push({x:p.x+offset,z:p.z-1,r:2.25})
  }
  e.warn={at:s.tick+(e.variant===1?29:boss?KEEPER.lead:24),areas,...(kind?{kind}:{}),...(spin||{})}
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
 // What the boss had let loose goes with it.
 if(s.pools)s.pools=[]
 if(s.waves)s.waves=[]
 if(s.chasers)s.chasers=[]
 if(s.calls)s.calls=[]
 if(s.storm)s.storm=null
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
  if(Math.abs(end.x)>18||Math.abs(end.z)>20||dist(end,boss)<bodyRadius(boss)||!walkable(p,end))continue
  // In a flood the only clear ground is the marked circles: head for the nearest.
  let clearance=boss.warn.safe?-Math.min(...boss.warn.safe.map(zone=>dist(zone,end)-zone.r)):Math.min(...areas.map(zone=>dist(zone,end)-zone.r))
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
  if(age===92){const pad=s.pad||worldFor(s.stage).extraction;event(s,'dodge',pad.x,pad.z,3,18)}
  if(age<60)return
 }
 if(s.phase==='active'&&s.spawnAt&&s.spawnAt<=t){
  for(const group of wavesFor(s.stage)[s.wave])spawn(s,...group)
  s.spawnAt=0
 }
 let boarding=false
 const lead=p
 // Stand a pilot beside a hostile: behind it if the floor allows, in front otherwise.
 function beside(q,e){
  const d=dist(q,e)||1,fx=(e.x-q.x)/d,fz=(e.z-q.z)/d,gap=bodyRadius(e)+.7
  for(const side of [1,-1]){
   const spot={stage:q.stage,x:clamp(e.x+fx*gap*side,-17,17),z:clamp(e.z+fz*gap*side,-19.5,19.5)}
   if(!walkable(spot,spot))continue
   q.x=spot.x;q.z=spot.z;q.yaw=Math.atan2(e.x-q.x,e.z-q.z)
   return true
  }
  return false
 }
 function pilot(q,input){
 const K=KITS[q.kit]||KITS.vanguard,kit=KITS[q.kit]?q.kit:'vanguard',up=s.upgrades||{}
 const rank=1+.18*(up.rifle||0),art=1+.2*(up.pulse||0),quick=6*(up.pulse||0),owner=q===lead?0:1
 const hit=(e,n)=>deal(s,q,e,n)
 const mag=Math.max(1,Math.hypot(input.x,input.z)),dx=input.x/mag,dz=input.z/mag
 const held=!!(q.wind||q.flurry)||q.root>t
 q.move=held?0:Math.hypot(dx,dz)
 const speed=K.speed*(q.siege>t?KITS.bulwark.siege.speed:1)/HZ
 if(q.move>.02)q.yaw=Math.atan2(dx,dz)
 if(input.buttons&2&&t>=q.ready[1]&&!held){
  const D=K.dodge,heading=q.move?q.yaw:dodgeHeading(s,q)
  if(D.inv)q.inv=Math.max(q.inv,t+D.inv)
  if(D.guard)q.guard=t+D.guard
  q.ready[1]=t+D.cool
  event(s,'dodge',q.x,q.z,1.15)
  const from={x:q.x,z:q.z},hx=q.move?dx:Math.sin(heading),hz=q.move?dz:Math.cos(heading)
  for(let i=Math.round(D.reach/.43);i>0;i--)move(q,hx*.43,hz*.43)
  if(s.phase==='active'){
   if(D.damage){
    // Shoulder charge: whatever it crosses is struck, staggered and shoved along.
    const ax=q.x-from.x,az=q.z-from.z,len=ax*ax+az*az||1,l=Math.sqrt(len)
    let cut=false
    for(const e of s.enemies){
     const k=clamp(((e.x-from.x)*ax+(e.z-from.z)*az)/len,0,1)
     if(Math.hypot(from.x+k*ax-e.x,from.z+k*az-e.z)>bodyRadius(e)+PILOT.dash.width)continue
     hit(e,D.damage*rank);stagger(s,e,D.stagger);cut=true
     if(e.type!=='keeper'&&!e.dash&&!e.warn)move(e,ax/l*D.push,az/l*D.push)
    }
    if(cut)event(s,'dashstrike',q.x,q.z,.5,10,[from.x,from.z])
   }
   if(D.trail&&dist(from,q)>.5){
    zone(s,{kind:'trail',owner,x:from.x,z:from.z,x2:q.x,z2:q.z,w:D.trail.width,until:t+D.trail.life,dps:D.trail.dps})
    event(s,'trail',q.x,q.z,D.trail.width,D.trail.life,[from.x,from.z])
   }
  }
 }
 if(!held)move(q,dx*speed,dz*speed)
 // Do not let the suit disappear inside the Keeper's carapace. Resolve
 // against the terrain too, including after a dodge or a wave transition.
 for(const e of s.enemies){
  const r=e.type==='keeper'?bodyRadius(e):e.type==='elite'?1.52:1.09
  const d=dist(q,e)
  if(d<r){
   const a=d?Math.atan2(q.x-e.x,q.z-e.z):q.yaw+Math.PI
   move(q,Math.sin(a)*(r-d),Math.cos(a)*(r-d))
  }
 }
 if(!s.cache&&Math.hypot(q.x-worldFor(s.stage).cache[0],q.z-worldFor(s.stage).cache[1])<1.8){s.cache=true;pickup(s,3)}
 if(q.hp>0&&q.hp<q.max&&t>=q.regenAt){q.hp=Math.min(q.max,q.hp+2);q.regenAt=t+12}
 if(!s.defeat)for(const [x,z] of worldFor(s.stage).hazards)if(t%135>=111&&Math.hypot(q.x-x,q.z-z)<1.6)hurt(s,7,'hazard')
 if(!q.hp)return
 if(s.orbs?.length){
  s.orbs=s.orbs.filter(o=>{
   if(o.until<=t)return false
   if(dist(q,o)>ROSTER.orb.r||q.hp>=q.max)return true
   q.hp=Math.min(q.max,q.hp+ROSTER.orb.heal);event(s,'heal',q.x,q.z,1.2,14)
   return false
  })
 }
 if(s.phase==='return'){
  q.wind=null;q.flurry=null
  if(s.shard&&dist(q,s.shard)<1.85){
   s.shardTaken=true;event(s,'salvage',s.shard.x,s.shard.z,1.8,18);s.shard=null
  }
  if(s.defeat&&t-s.defeat.tick<96)return
  if(dist(q,s.pad||worldFor(s.stage).extraction)<=worldFor(s.stage).extraction.radius)boarding=true
  return
 }
 // Aim. A sent heading is the pilot's own; without one the nearest hostile in sight is faced.
 const aimed=Number.isInteger(input.aim),heading=aimed?input.aim*Math.PI/128:0
 let foe=null,near=Infinity
 for(const e of s.enemies){
  const d=dist(q,e)
  if(e.hp<=0||e.cloak||!walkable(q,e,0)||aimed&&(d>13||Math.abs(turn(Math.atan2(e.x-q.x,e.z-q.z)-heading))>.42))continue
  if(d<near){foe=e;near=d}
 }
 if(!aimed&&near>9)foe=null
 if(aimed)q.yaw=turn(heading)
 else if(foe)q.yaw=Math.atan2(foe.x-q.x,foe.z-q.z)
 const ux=Math.sin(q.yaw),uz=Math.cos(q.yaw),act=aimed||!!foe
 const reach=foe?near-bodyRadius(foe):Infinity
 const spot=range=>foe&&near<=range?{x:foe.x,z:foe.z}:{x:clamp(q.x+ux*Math.min(range,6),-17,17),z:clamp(q.z+uz*Math.min(range,6),-19.5,19.5)}
 const inCone=(e,far,half)=>dist(q,e)-bodyRadius(e)<=far&&(e===foe||Math.abs(turn(Math.atan2(e.x-q.x,e.z-q.z)-q.yaw))<=half)
 const onLine=(e,far,width)=>{
  const k=clamp((e.x-q.x)*ux+(e.z-q.z)*uz,0,far)
  return e===foe||Math.hypot(q.x+ux*k-e.x,q.z+uz*k-e.z)<=width+bodyRadius(e)*.5&&walkable(q,e,0)
 }
 const full=input.buttons&16&&(q.ult||0)>=ULT&&act
 const press=(bit,slot)=>input.buttons&bit&&t>=q.ready[slot]&&act
 const tracer=(kind,r=.25,life=5)=>foe?event(s,kind,foe.x,foe.z,r,life,[q.x,q.z]):event(s,kind,q.x+ux*9,q.z+uz*9,r,life,[q.x,q.z])

 if(kit==='vanguard'){
  const R=PILOT.rail,C=K.carbine
  if(q.drone>t&&t%K.drone.every===0){
   let mark=null,best=K.drone.range
   for(const e of s.enemies)if(e.hp>0&&dist(q,e)<=best&&walkable(q,e,0)){mark=e;best=dist(q,e)}
   if(mark){hit(mark,K.drone.damage);mark.marked=t+K.drone.mark;event(s,'drone',mark.x,mark.z,.3,6,[q.x,q.z])}
  }
  if(press(1,0)){
   const heat=(t<=(q.heatAt||0)?q.heat||0:0)+1
   q.heatAt=t+R.keep
   if(heat>=R.every){
    q.heat=0;q.ready[0]=t+R.recover
    for(const e of s.enemies)if(onLine(e,R.reach,R.width))hit(e,C.damage*rank*R.damage)
    event(s,'rail',q.x+ux*R.reach,q.z+uz*R.reach,.6,10,[q.x,q.z])
   }else{
    q.heat=heat;q.ready[0]=t+C.every
    if(foe)hit(foe,C.damage*rank)
    tracer('arc')
   }
  }
  if(press(4,2)){
   const F=K.frag,at=spot(F.range)
   q.ready[2]=t+F.cool-quick
   zone(s,{kind:'frag',owner,x:at.x,z:at.z,r:F.r,at:t+F.flight,damage:F.damage*art,stagger:F.stagger})
   event(s,'frag',at.x,at.z,F.r,F.flight,[q.x,q.z])
  }
  if(press(8,3)){q.ready[3]=t+K.drone.cool;q.drone=t+K.drone.life;event(s,'dronecall',q.x,q.z,1.2,20)}
  if(full){
   const L=K.lance
   q.ult=0
   zone(s,{kind:'lance',owner,x:q.x,z:q.z,ux,uz,length:L.length,width:L.width,at:t+L.paint,damage:L.damage})
   event(s,'lancepaint',q.x+ux*L.length,q.z+uz*L.length,L.width/2,L.paint,[q.x,q.z])
  }
 }else if(kit==='bulwark'){
  const G=K.siege
  if(q.wind){
   if(t<q.wind.at)return
   const M=K.slam
   q.yaw=q.wind.yaw;q.wind=null
   for(const e of s.enemies)if(dist(q,e)-bodyRadius(e)<=M.reach&&Math.abs(turn(Math.atan2(e.x-q.x,e.z-q.z)-q.yaw))<=M.half){hit(e,M.damage);stagger(s,e,M.stagger)}
   const mark=event(s,'slam',q.x,q.z,M.reach,12);if(mark){mark.yaw=q.yaw;mark.half=M.half}
   return
  }
  if(q.siege>t){
   if(t>=q.ready[0]&&act){
    q.ready[0]=t+G.every
    let left=2
    for(const e of [...s.enemies].sort((a,b)=>dist(q,a)-dist(q,b)))if(left&&e.hp>0&&onLine(e,13,.7)){hit(e,G.damage*rank);left--}
    tracer('arc')
   }
  }else if(press(1,0)){
   if(foe&&reach<=K.bash.reach){
    q.ready[0]=t+K.bash.every
    hit(foe,K.bash.damage*rank);stagger(s,foe,K.bash.stagger)
    const mark=event(s,'bash',q.x,q.z,2.2,8);if(mark)mark.yaw=q.yaw
   }else{
    const S=K.slug
    q.ready[0]=t+S.every
    if(foe){
     hit(foe,S.damage*rank)
     for(const e of s.enemies)if(e!==foe&&dist(e,foe)<=S.splash+bodyRadius(e)*.5)hit(e,S.damage*S.share*rank)
    }
    tracer('slug',K.slug.splash,7)
   }
  }
  if(press(4,2)){
   const W=K.bastion,cx=q.x+ux*W.ahead,cz=q.z+uz*W.ahead,h=W.length/2
   q.ready[2]=t+W.cool-quick*4
   zone(s,{kind:'bastion',owner,x:cx+uz*h,z:cz-ux*h,x2:cx-uz*h,z2:cz+ux*h,until:t+W.life+30*(up.pulse||0)})
   const mark=event(s,'bastion',cx,cz,h,W.life+30*(up.pulse||0));if(mark)mark.yaw=q.yaw
  }
  if(press(8,3)){
   const M=K.slam
   q.ready[3]=t+M.cool;q.wind={at:t+M.lead,yaw:q.yaw}
   const mark=event(s,'slamwind',q.x,q.z,M.reach,M.lead);if(mark){mark.yaw=q.yaw;mark.half=M.half}
  }
  if(full){q.ult=0;q.siege=t+G.life;q.ready[0]=t;event(s,'siege',q.x,q.z,1.6,G.life)}
 }else if(kit==='wraith'){
  const B=K.blade,J=K.blink
  q.charges??=J.charges
  if(q.charges<J.charges&&t>=q.chargeAt){q.charges++;q.chargeAt=t+J.recharge}
  if(q.flurry){
   const F=K.flurry,f=q.flurry
   if(t<f.at)return
   let next=null,score=Infinity
   for(const e of s.enemies){
    if(e.hp<=0||dist(q,e)>F.range+bodyRadius(e))continue
    const v=dist(q,e)+(f.hit.includes(e.id)?100:0)
    if(v<score){next=e;score=v}
   }
   if(next){
    const from=[q.x,q.z]
    beside(q,next)
    hit(next,F.damage*(f.hit.includes(next.id)?F.repeat:1))
    f.hit.push(next.id);f.left--;f.at=t+F.every
    event(s,'cut',q.x,q.z,1.4,8,from)
   }
   if(!next||!f.left){q.flurry=null;q.inv=Math.max(q.inv,t+6)}
   return
  }
  if(press(1,0)){
   if(foe&&reach<=B.lunge){
    const d=near||1,gap=reach-B.reach*.8
    if(gap>0)move(q,(foe.x-q.x)/d*gap,(foe.z-q.z)/d*gap)
    const step=(t<=(q.chainAt||0)?q.chain||0:0)%3+1
    if(step<3){
     q.chain=step;q.chainAt=t+B.keep;q.ready[0]=t+9
     hit(foe,B.hits[step-1]*rank)
     const mark=event(s,'slash',q.x,q.z,2.4,7);if(mark){mark.step=step;mark.yaw=q.yaw}
    }else{
     q.chain=0;q.chainAt=0;q.ready[0]=t+B.recover
     for(const e of s.enemies){
      if(dist(q,e)-bodyRadius(e)>B.cleave||(e!==foe&&Math.abs(turn(Math.atan2(e.x-q.x,e.z-q.z)-q.yaw))>B.arc))continue
      hit(e,B.hits[2]*rank);stagger(s,e,B.stagger)
     }
     const mark=event(s,'slash',q.x,q.z,B.cleave+1.2,11);if(mark){mark.step=3;mark.yaw=q.yaw}
    }
   }else{
    q.chain=0;q.ready[0]=t+K.knife.every
    if(foe)hit(foe,K.knife.damage*rank)
    tracer('knife')
   }
  }
  if(input.buttons&4&&t>=q.ready[2]&&q.charges>0&&foe&&near<=J.range){
   const from=[q.x,q.z]
   if(beside(q,foe)){
    if(q.charges===J.charges)q.chargeAt=t+J.recharge-quick
    q.charges--;q.ready[2]=t+J.gap;q.inv=Math.max(q.inv,t+6)
    hit(foe,J.damage*art)
    event(s,'blink',q.x,q.z,1.2,10,from)
   }
  }
  if(press(8,3)){q.ready[3]=t+K.veil.cool;q.veil=t+K.veil.life;q.ambush=t+K.veil.ambush;event(s,'veil',q.x,q.z,1.4,K.veil.life)}
  if(input.buttons&16&&(q.ult||0)>=ULT&&s.enemies.some(e=>e.hp>0&&dist(q,e)<=K.flurry.range+bodyRadius(e))){
   const F=K.flurry
   q.ult=0;q.flurry={left:F.dashes,at:t,hit:[]};q.inv=Math.max(q.inv,t+F.dashes*F.every+3)
   event(s,'flurry',q.x,q.z,F.range,F.dashes*F.every)
  }
 }else{
  const F=K.flame
  if(input.buttons&1&&act){
   if(foe&&reach<=F.reach&&!(q.overheat>t)){
    q.flame=(q.flameAt===t-1?q.flame||0:0)+1;q.flameAt=t
    if(q.flame%F.every===1){
     for(const e of s.enemies)if(e.hp>0&&inCone(e,F.reach,F.half)){hit(e,F.damage*rank);e.burn=t+F.burn;e.burnBy=owner}
     const mark=event(s,'flame',q.x,q.z,F.reach,F.every+1);if(mark){mark.yaw=q.yaw;mark.half=F.half}
    }
    if(q.flame>=F.limit){q.overheat=t+F.cooldown;q.flame=0;event(s,'overheat',q.x,q.z,1,F.cooldown)}
   }else if(t>=q.ready[0]){
    q.ready[0]=t+K.bolt.every
    if(foe)hit(foe,K.bolt.damage*rank)
    tracer('cinder')
   }
  }
  if(press(4,2)){
   const M=K.meteor,at=spot(M.range)
   q.ready[2]=t+M.cool-quick
   zone(s,{kind:'meteor',owner,x:at.x,z:at.z,r:M.r,at:t+M.fall,damage:M.damage*art,dps:M.dps,life:M.life})
   event(s,'meteormark',at.x,at.z,M.r,M.fall,[q.x,q.z])
  }
  if(press(8,3)){
   const W=K.wall,far=foe&&near<W.ahead+3?near:W.ahead,cx=q.x+ux*far,cz=q.z+uz*far,h=W.length/2
   q.ready[3]=t+W.cool
   zone(s,{kind:'firewall',owner,x:cx+uz*h,z:cz-ux*h,x2:cx-uz*h,z2:cz+ux*h,w:W.width,until:t+W.life,dps:W.dps,slow:1})
   const mark=event(s,'firewall',cx,cz,h,W.life);if(mark)mark.yaw=q.yaw
  }
  if(input.buttons&16&&(q.ult||0)>=ULT){
   const N=K.nova
   q.ult=0
   zone(s,{kind:'nova',owner,x:q.x,z:q.z,reach:N.reach,start:t,spread:N.spread,damage:N.damage,hit:[]})
   event(s,'nova',q.x,q.z,N.reach,N.spread)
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
 zones(s,[p,s.ally])
 const keeper=s.enemies.find(e=>e.type==='keeper'&&e.hp===0)
 if(keeper){defeat(s,keeper);return}
 for(const e of s.enemies){
  if(e.hp>0||e.spent||e.type==='swarmling')continue
  s.kills=(s.kills||0)+1
  if(s.kills%ROSTER.orb.every===0){
   s.orbs??=[]
   if(s.orbs.length<4){s.orbs.push({id:++s.serial,x:e.x,z:e.z,until:t+ROSTER.orb.life});event(s,'orb',e.x,e.z,ROSTER.orb.r,ROSTER.orb.life)}
  }
 }
 s.enemies=s.enemies.filter(e=>e.hp>0)
 if(s.pools?.length){
  const P=ROSTER.lobber.pool
  s.pools=s.pools.filter(o=>o.until>t)
  for(const o of s.pools)if((t-o.id)%P.every===0)strikeBoth(s,P.damage,'pool',q=>dist(q,o)<=o.r,0)
  if(s.phase==='failed')return
 }
 flyShots(s)
 if(s.phase==='failed')return
 if(!hazards(s))return
 for(const e of s.enemies){
  const unseen=q=>q.veil>t
  if(s.ally&&(unseen(p)&&!unseen(s.ally)||!unseen(s.ally)&&dist(s.ally,e)<dist(p,e))){s.player=s.ally;s.ally=p}
  if(unseen(s.player)&&!e.warn&&!e.dash&&!e.volley)e.next=Math.max(e.next,t+6)
  else enemyTurn(s,e)
  if(s.player!==p){s.ally=s.player;s.player=p}
  if(s.phase==='failed')return
 }
 if(!s.spawnAt&&!s.enemies.length){
  pickup(s,s.wave);s.wave++
  if(s.wave===wavesFor(s.stage).length)s.phase='return'
  else{
   s.spawnAt=t+42
   // Where the next wave will come in, shown before it does.
   for(const [kind,x,z] of wavesFor(s.stage)[s.wave])if(kind!=='swarmling'||!((x*7+z*3|0)%3))event(s,'arrival',x,z,1.3,42)
   // Once, on actually clearing the final escort wave. Resuming a visit
   // cannot trigger the refill and the second boss phase grants no reset.
   if(wavesFor(s.stage)[s.wave].some(([kind])=>kind==='keeper')){
    for(const suit of [s.player,s.ally]){
     if(!suit||suit.hp<=0)continue
     suit.hp=suit.max;suit.inv=Math.max(suit.inv,s.spawnAt+HZ);suit.hurt=0;suit.ready[1]=t
     event(s,'salvage',suit.x,suit.z,1.8,28)
    }
   }
  }
 }
}
