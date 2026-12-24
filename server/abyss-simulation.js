import {shipLoadout} from './abyss-loadout.js';
// SheeTy Abyss rules. One deterministic fixed-step simulation shared by local guest
// flights (in the browser) and verified flights (on the server). Keep this file
// byte-identical in SheeT/src and Ondapulse-/server.
// On the server the client must never receive RNG state or supply score, health,
// collisions, loot or tick count; it only sends steering, fire and extract commands.
export const RULES_VERSION='abyss-fixed-step-v13';
export const TICK_HZ=60;
export const WIDTH=720,HEIGHT=1280,FLOOR=28;
export const MAX_TICKS=45*60*TICK_HZ;
export const EXTRACT_TICKS=3*TICK_HZ,EXTRACT_UNLOCK=5*TICK_HZ;
export const SECTOR_SIZE=14,BOSS_BONUS=80;
const S=TICK_HZ;
// The stage clock (directive V2.0, D-2). Ticks. Boss intros, recovery, the landing
// choice, planets and races never run it.
export const CLOCK=Object.freeze({start:80*S,stage:70*S,guardian:45*S,major:75*S,boss:15*S,quota:10*S,core:12*S,cores:2,cap:180*S});
// A stored shield fires itself at half hull (D-5). The cooldown runs from the end of any shield.
export const SHIELD_COOLDOWN=20*S;
const PLAYER_SIZE=84;
const MAX_ENTITIES=1024;
// Timed effects. Weapons replace the blaster; missiles, overdrive, shield and magnet stack.
export const DURATIONS=Object.freeze({spread:18*S,laser:14*S,plasma:16*S,missiles:16*S,overdrive:8*S,shield:12*S,magnet:14*S});
export const POWERUP_KINDS=Object.freeze(['spread','laser','plasma','missiles','overdrive','shield','magnet','nova','time','ammo','repair']);
export const WEAPONS=Object.freeze(['blaster','spread','laser','plasma']);
// Fourteen-stage campaign. Pool entries: [sprite, base armor, role, weight].
// Ordinary stages clear on a score quota; boss stages clear when the boss falls.
const templates=[null,
 {name:'Asteroid Run',quota:100,spawn:60,rogue:0,pool:[['meteorBrown_small2.png',2,'rock'],['meteorBrown_big2.png',4,'rock']]},
 {name:'Ice Field',quota:110,spawn:54,rogue:0,pool:[['meteorGrey_med2.png',3,'rock'],['meteorGrey_small2.png',3,'rock'],['meteorGrey_big1.png',4,'rock'],['enemyBlue1.png',3,'scout',.8]]},
 {name:'Gravity Well',quota:120,spawn:50,rogue:.1,hazard:'core',pull:.00025,radius:140,pool:[['meteorBrown_med3.png',4,'rock'],['meteorBrown_big2.png',4,'rock'],['enemyBlue2.png',3,'scout',.8]]},
 {name:'The Warden',boss:'warden',spawn:120,rogue:0,pool:[['meteorGrey_small2.png',3,'rock'],['enemyBlue1.png',3,'scout',.6]]},
 {name:'Solar Flare',quota:130,spawn:46,rogue:.1,hazard:'burn',pool:[['enemyGreen2.png',4,'shooter'],['enemyBlack3.png',4,'shooter'],['enemyRed1.png',3,'diver'],['meteorBrown_big2.png',4,'rock',.7]]},
 {name:'Rogue Storm',quota:140,spawn:42,rogue:.12,pool:[['enemyBlack3.png',4,'shooter'],['enemyRed2.png',3,'diver'],['enemyBlue4.png',9,'gunship',.45],['meteorGrey_big1.png',4,'rock',.8]]},
 {name:'Hive Carrier',boss:'carrier',spawn:100,rogue:0,pool:[['enemyRed1.png',3,'diver']]},
 {name:'Nebula Abyss',quota:150,spawn:40,rogue:.1,hazard:'core',pull:.00035,radius:150,pool:[['enemyGreen1.png',4,'shooter'],['enemyRed3.png',5,'interceptor'],['enemyBlue3.png',5,'interceptor'],['enemyRed4.png',10,'gunship',.4],['meteorGrey_big1.png',4,'rock',.7]]},
 {name:'Inferno',quota:160,spawn:36,rogue:.16,hazard:'burn',pool:[['enemyGreen2.png',4,'shooter'],['enemyRed2.png',3,'diver'],['enemyGreen4.png',10,'gunship',.45],['enemyBlue2.png',3,'scout'],['rogue-optimized.gif',6,'rock',.8]]},
 {name:'The Dreadnought',boss:'dreadnought',spawn:56,rogue:.1,hazard:'core',pull:.00045,radius:160,pool:[['rogue-optimized.gif',6,'rock']]},
 {name:'Aurora Drift',quota:170,spawn:39,rogue:.12,pool:[['meteorGrey_big1.png',5,'rock'],['enemyBlue3.png',4,'interceptor']]},
 {name:'The Prism',boss:'prism',spawn:105,rogue:0,pool:[['enemyBlue1.png',3,'scout']]},
 {name:'Cinder Rift',quota:180,spawn:38,rogue:.14,hazard:'burn',pool:[['enemyRed2.png',4,'diver'],['enemyGreen4.png',9,'gunship'],['meteorBrown_big2.png',5,'rock']]},
 {name:'Eclipse Engine',boss:'eclipse',spawn:94,rogue:.06,hazard:'core',pull:.00032,radius:145,pool:[['meteorGrey_med2.png',3,'rock']]}
];
export const SHARD_GATE=20;
export const MODULES=Object.freeze(['Pulse amplifier','Reactive plating','Flux injector','Core breaker']);
const rarityPower={red:0,green:1,blue:2,orange:3,purple:4};
export function recommendedPower(stage){
 // Smooth out the transition from Eclipse back to the first waves of a deeper sector.
 if(stage<=14)return [0,1,1,2,3,4,5,7,8,9,11,12,14,15,17][stage];
 return 17+Math.floor(7*Math.log2(stage/14));
}
export function buildStats(color,level,gear){
 const power=level+rarityPower[color]+gear;
 return {power,armorBonus:gear>=2?5:0,
  attack:100+Math.round(4*(level-1)**.85)+rarityPower[color]*3+(gear>=1?15:0)};
}
// Keep fractional damage on each target. Score and reward ledger stay integer-only.
function damage(s,target,base,boss=false){
 const deficit=Math.max(0,recommendedPower(s.stage)-s.stats.power);
 const penetration=boss?Math.max(.04,1/(1+.075*deficit**2)):Math.max(.55,1-.05*deficit);
 const power=s.stats.attack+(boss&&s.gear>=4?25:0);
 const total=(target.remainder||0)+Math.round(base*power*penetration);
 const points=Math.min(target.hp,Math.floor(total/100));
 target.remainder=total%100;
 target.hp-=points;
 return points;
}
export const PERKS={
 blue:'Tractor · extended shard range',
 orange:'Tractor + 3 ammo per second',
 purple:'Tractor + ammo regen + stronger armor patches'
};
const regions=['Celadon Wake','Iris Rift','Ember Sea','Polar Crown','Ghost Veil','Saffron Belt'];
function buildStage(n){
 const sector=Math.floor((n-1)/SECTOR_SIZE);
 const base=templates[1+(n-1)%SECTOR_SIZE];
 const extra=sector?regions[(n+sector)%regions.length]+' · ':'';
 return {...base,name:extra+base.name,quota:base.boss?0:Math.round(300+65*(Math.min(n,8)-1)+45*Math.log2(n)+175*Math.log2(1+Math.max(0,n-8)/5)),
  spawn:Math.max(base.boss?38:22,Math.round(base.spawn/(1+.035*(n-1)))),
  pool:sector&&!base.boss?[...base.pool,['enemyBlue3.png',4,'interceptor'],['enemyRed2.png',4,'diver']]:base.pool};
}
export const STAGES=Object.freeze(templates.map((v,n)=>n?buildStage(n):null));
let recent;
export function stageAt(n){
 if(STAGES[n])return STAGES[n];
 if(!Number.isSafeInteger(n)||n<1)throw Error('Invalid stage');
 if(recent?.n!==n)recent={n,data:buildStage(n)};
 return recent.data;
}
export const BOSSES=Object.freeze({
 prism:{name:'The Prism',hp:480,width:205,height:205,y:95,speed:2.6,bonus:65,art:['enemyBlue4.png','enemyGreen4.png','enemyRed4.png']},
 eclipse:{name:'Eclipse Engine',hp:790,width:238,height:238,y:60,speed:1.8,bonus:BOSS_BONUS,art:['ufoGreen.png','ufoYellow.png','ufoRed.png']},
 warden:{name:'The Warden',hp:195,width:190,height:190,y:110,speed:2.2,bonus:40,art:['ufoGreen.png','ufoYellow.png','ufoRed.png']},
 carrier:{name:'Hive Carrier',hp:275,width:220,height:292,y:50,speed:1.4,bonus:50,art:['enemyBlack4.png','enemyBlack4.png','enemyBlack4.png']},
 dreadnought:{name:'The Dreadnought',hp:400,width:230,height:140,y:90,speed:2,bonus:BOSS_BONUS,art:['enemyGreen5.png','enemyBlue5.png','enemyRed5.png','enemyBlack5.png']}
});
const KILL_SCORE={scout:6,shooter:10,diver:8,interceptor:12,gunship:25,drone:3};
const KILL_SHARDS={scout:1,shooter:2,diver:2,interceptor:2,gunship:4,drone:0};
const KILL_DROP={scout:.04,shooter:.1,diver:.06,interceptor:.1,gunship:.3,drone:.02};
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const intersects=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
const live=(s,until)=>until>s.tick;
export const NEUTRAL_INPUT=Object.freeze({dx:0,dy:0,fire:false});
export function parseInput(input){
 if(!input||Array.isArray(input)||typeof input!=='object')return null;
 const keys=Object.keys(input);
 if(keys.length<3||keys.length>6||keys.some(k=>!['dx','dy','fire','target','extract','use'].includes(k)))return null;
 if(![-1,0,1].includes(input.dx)||![-1,0,1].includes(input.dy)||typeof input.fire!=='boolean')return null;
 if('extract' in input&&typeof input.extract!=='boolean')return null;
 const out={dx:input.dx,dy:input.dy,fire:input.fire};
 if('target' in input){
  const t=input.target;
  if(!t||typeof t!=='object'||Array.isArray(t)||Object.keys(t).length!==2||!Number.isFinite(t.x)||!Number.isFinite(t.y)||t.x<0||t.x>WIDTH||t.y<0||t.y>HEIGHT||input.dx!==0||input.dy!==0)return null;
  out.target={x:t.x,y:t.y};
 }
 if('use' in input){
  if(input.use!=='charger'&&input.use!=='immune'&&input.use!=='warp'&&input.use!=='continue')return null;
  out.use=input.use;
 }
 if(input.extract===true)out.extract=true;
 return out;
}
function random(s){
 let n=s.rng>>>0;n^=n<<13;n^=n>>>17;n^=n<<5;s.rng=n>>>0;
 return s.rng/4294967296;
}
const range=(s,min,max)=>min+random(s)*(max-min);
const time=(s,min,max)=>s.tick+Math.floor(range(s,min,max)*S);
function pick(s,table){
 let total=0;for(const e of table)total+=e[1];
 let roll=random(s)*total;
 for(const e of table){roll-=e[1];if(roll<0)return e;}
 return table[table.length-1];
}
export function createSimulation(seed,color='blue',stage=1,level=1,gear=0){
 if(!Number.isInteger(seed)||seed<1||seed>0xffffffff)throw Error('Invalid server seed');
 if(!Number.isSafeInteger(stage)||stage<1||!Number.isSafeInteger(level)||level<1)throw Error('Invalid progression');
 if(!Number.isInteger(gear)||gear<0||gear>MODULES.length)throw Error('Invalid equipment');
 const base=shipLoadout(color),stats=buildStats(color,level,gear);
 const loadout={...base,armor:base.armor+level-1+stats.armorBonus,ammo:base.ammo+25*(level-1)};
 const s={version:RULES_VERSION,rng:seed>>>0,tick:0,color,level,gear,stats,immune:0,warp:0,invincible:0,bonus:0,nextEntityId:1,stage,nextSupply:0,stageStart:0,score:0,ammo:loadout.ammo,maxAmmo:loadout.ammo,rarity:loadout.rarity,remaining:CLOCK.start,status:'active',
  player:{x:(WIDTH-PLAYER_SIZE)/2,y:HEIGHT-PLAYER_SIZE-120,width:PLAYER_SIZE,height:PLAYER_SIZE,hp:loadout.armor,maxHP:loadout.armor,vx:0,vy:0,burnSince:null,hurtUntil:0},
  weapon:{kind:'blaster',level:1,until:0},buffs:{shield:0,magnet:0,overdrive:0,missiles:0},missileLevel:0,shieldHits:0,
  bullets:[],missiles:[],enemies:[],enemyBullets:[],shards:[],powerups:[],boss:null,beam:null,
  nextFire:0,nextMissile:0,nextBeamHit:0,nextSpawn:S,nextDrop:0,nextTime:0,timeSpawns:0,
  loot:0,lootLost:0,kills:0,shots:0,hits:0,bossesDown:0,extract:null,pickup:null,pickupSeq:0,novaSeq:0,shardSeq:0,clear:null,clearSeq:0};
 s.nextDrop=time(s,8,13);s.nextTime=time(s,20,32);
 return s;
}
function append(s,list,item){if(list.length<MAX_ENTITIES)list.push({...item,id:s.nextEntityId++});}
export function meteorHP(stage,base){
 // Large bodies gain armor faster than small rocks. Splinters stay easy to clear.
 return base+Math.ceil((base>=4?3:2)*Math.log2(1+(stage-1)/4));
}
// Keep freshly arriving silhouettes legible. Resolve only initial overlaps,
// never steer an existing formation, consume a random number or defer a spawn.
// Older saved runs retain their original lane choices.
function entryLane(s,x,y,size){
 const half=size/2,cy=y+half
 function open(lane){
  for(const o of s.enemies){
   const dy=cy-o.y-o.height/2,gap=half+o.width/2+9
   if(Math.abs(dy)>=gap)continue
   const dx=lane+half-o.x-o.width/2
   if(dx*dx+dy*dy<gap*gap)return false
  }
  return true
 }
 if(open(x))return x
 const step=Math.max(36,half)
 for(let offset=step;offset<WIDTH;offset+=step){
  if(x+offset<=WIDTH-size&&open(x+offset))return x+offset
  if(x-offset>=0&&open(x-offset))return x-offset
 }
 return x
}
function enemy(s,asset,baseHp,role,x,y,size,vx,vy,extra={}){
 if(s.encounter?.lanes&&s.encounter.phase==='wave'&&y<=0)x=entryLane(s,x,y,size)
 append(s,s.enemies,{asset,baseHp,hp:role==='rock'?meteorHP(s.stage,baseHp):baseHp+Math.floor(2*Math.log2(1+(s.stage-1)/3)),role,x,y,width:size,height:size,vx,vy,rogue:false,phase:Math.floor(random(s)*628),lastShot:s.tick,born:s.tick,...extra});
}
function spawnEnemy(s){
 const stage=stageAt(s.stage),[asset,baseHp,role]=pick(s,stage.pool.map(e=>[e,e[3]??1]))[0];
 if(stage.rogue&&random(s)<stage.rogue){
  const size=range(s,34,78)*1.5;
  let corner=Math.floor(random(s)*4);
  // Nose-in corner arrivals must not appear on top of a pilot hugging an edge.
  // In a wing both ships use the same upper spawn lanes for safe warning time.
  if(s.encounter&&corner>=2&&(s.paired||Math.abs((corner%2?WIDTH:0)-s.player.x-s.player.width/2)<size+90))corner-=2;
  enemy(s,'rogue-optimized.gif',6,'rock',corner%2?WIDTH-size:0,corner>=2?HEIGHT-size:0,size,corner%2?-2.5:2.5,corner>=2?-3.2:3.2,{rogue:true});
  return;
 }
 if(role==='rock'){const size=range(s,34,78);enemy(s,asset,baseHp,role,range(s,0,WIDTH-size),-size,size,0,range(s,1.2,4.4));return;}
 if(role==='scout'){const size=range(s,58,70);enemy(s,asset,baseHp,role,range(s,20,WIDTH-size-20),-size,size,0,range(s,2,3.4));return;}
 if(role==='shooter'){const size=range(s,62,76);enemy(s,asset,baseHp,role,range(s,20,WIDTH-size-20),-size,size,0,range(s,1.4,2.6));return;}
 if(role==='diver'){const size=range(s,56,66);enemy(s,asset,baseHp,role,range(s,20,WIDTH-size-20),-size,size,0,2.4);return;}
 if(role==='interceptor'){const size=range(s,64,74);enemy(s,asset,baseHp,role,range(s,40,WIDTH-size-40),-size,size,0,3);return;}
 if(role==='gunship'){const size=range(s,100,116);enemy(s,asset,baseHp,role,range(s,40,WIDTH-size-40),-size,size,0,1.6,{holdY:range(s,170,330),hold:0});return;}
}
function fragment(s,e){
 if(e.rogue||!['meteorGrey_big1.png','meteorBrown_big2.png'].includes(e.asset))return;
 for(let i=0;i<3;i++){const a=range(s,0,2*Math.PI),v=range(s,1,3);
  append(s,s.enemies,{asset:e.asset.includes('Grey')?'meteorGrey_tiny1.png':'meteorBrown_tiny1.png',baseHp:1,hp:1,role:'rock',x:e.x,y:e.y,width:26,height:26,vx:Math.cos(a)*v,vy:Math.sin(a)*v,rogue:false,phase:0,lastShot:s.tick,born:s.tick,fragment:true});
 }
}
function dropShards(s,cx,cy,count,spread=1){
 for(let i=0;i<count;i++)append(s,s.shards,{x:cx-12,y:cy-12,width:24,height:24,vx:range(s,-1.8,1.8)*spread,vy:range(s,-2.6,-.6)*spread,value:Math.min(s.stage,14)});
}
function dropPowerup(s,kind,cx,cy){
 append(s,s.powerups,{kind,x:clamp(cx-22,0,WIDTH-44),y:cy-22,width:44,height:44,vy:kind==='time'?3.4:2.2});
}
function chooseDrop(s,weaponsOnly=false){
 const p=s.player,ammoNeed=1-s.ammo/s.maxAmmo,hpNeed=1-p.hp/p.maxHP;
 const table=[['spread',3],['laser',s.stage>=2?2.6:1.2],['plasma',s.stage>=3?2.4:.8],['missiles',s.stage>=2?2.2:1]];
 if(!weaponsOnly)table.push(['overdrive',1.5],['shield',1.17+hpNeed*.72],['magnet',1.3],['nova',s.stage>=3?1.1:.5],['ammo',.8+ammoNeed*12],['repair',hpNeed>0&&s.tick>=(s.nextPatch||0)?.16+hpNeed*.68:0]);
 return pick(s,table)[0];
}
function kill(s,e){
 s.kills++;
 s.score+=e.rogue?15:KILL_SCORE[e.role]??(e.baseHp>3?10:e.baseHp>2?5:2);
 fragment(s,e);
 if(e.fragment)return;
 const cx=e.x+e.width/2,cy=e.y+e.height/2,roll=random(s);
 const shards=e.rogue?3:e.role!=='rock'?KILL_SHARDS[e.role]:e.baseHp>3?(roll<.7?2:0):e.baseHp>2?(roll<.5?1:0):(roll<.3?1:0);
 dropShards(s,cx,cy,shards);
 const chance=e.rogue?.22:KILL_DROP[e.role]??(e.baseHp>3?.05:.025);
 if(random(s)<chance)dropPowerup(s,chooseDrop(s),cx,cy);
}
// Returns true when the hit landed on armor.
function hurt(s){
 const p=s.player;
 if(s.tick<s.invincible||s.tick<p.hurtUntil)return false;
 if(live(s,s.buffs.shield)&&s.shieldHits>0){s.shieldHits--;if(!s.shieldHits){s.buffs.shield=0;s.shieldReady=s.tick+SHIELD_COOLDOWN;}p.hurtUntil=s.tick+12;return false;}
 const deficit=recommendedPower(s.stage)-s.stats.power;
 const finalPhase=s.boss&&bossPhase(s.boss)===3;
 const incoming=(deficit>=10?3:deficit>=5?2:1)+(s.boss?.major||finalPhase?1:0)+
  (s.boss?.major&&finalPhase&&s.stage>=8?1:0);
 p.regenAt=s.tick+6*S;
 p.hp=Math.max(0,p.hp-incoming);p.hurtUntil=s.tick+45;
 if(p.hp===0){delete s.chrono;s.status='death';s.lootLost=s.loot;}
 else autoShield(s);
 return true;
}
// One rule for the automatic and the manual trigger: a stored charge, no shield
// running, the cooldown clear, and never while protected or leaving. The hit that
// takes the hull to half has already landed in full when this runs.
function chargeReady(s){
 return s.chargers>0&&s.status==='active'&&!live(s,s.buffs.shield)&&s.tick>=(s.shieldReady||0)&&s.tick>=s.invincible&&s.extract===null&&
  !(s.encounter&&['intro','recovery','choice'].includes(s.encounter.phase));
}
function spendCharge(s,auto){
 s.chargers--;grant(s,'shield');
 s.shieldUp={seq:(s.shieldUp?.seq||0)+1,auto,tick:s.tick};
}
function autoShield(s){
 if(s.player.hp*2<=s.player.maxHP&&chargeReady(s))spendCharge(s,true);
}
// Position is a function of the shared stage clock. Hazard physics and both
// renderers consume this same center, including entry, exit and quiet periods.
export function gravityCore(s){
 const stage=stageAt(s.stage);
 if(s.encounter&&s.encounter.phase!=='wave'||wormholeOpen(s))return null;
 if(s.encounter&&(!s.paired||s.touring)&&s.stage>=2&&stage.hazard!=='core'){
  const elapsed=(s.tick-(s.stageTick||0))/S,phase=elapsed%35-14;
  if(phase<0||phase>11)return null;
  const side=(s.stage+Math.floor(elapsed/35))%2?1:-1;
  const u=Math.max(0,(phase-2.5)/8.5);
  return {sweep:true,side,warning:phase<2.5,x:WIDTH/2+side*(WIDTH+270)*(.5-u),
   y:HEIGHT*(.75+.11*Math.sin(u*Math.PI*2)),radius:92};
 }
 if(stage.hazard!=='core')return null;
 // One uninterrupted pass, alternating sides. The quiet interval also
 // protects the handoff from a race. Classic stage 3 starts mid-pass, as
 // its original burn field was active in the middle on the first tick.
 const radius=stage.radius,classic=s.stage===3&&!s.encounter;
 const duration=s.stage===3?10:Math.min(13,5+(s.stage-8)*.45);
 const period=duration+9;
 const elapsed=(s.tick-(s.stageTick||0))/S+(classic?duration/2:period-6);
 const t=elapsed%period;
 if(t>=duration)return null;
 const u=t/duration;
 const side=(Math.floor(elapsed/period)+(s.stage%4===0?0:1))%2?-1:1;
 return {x:WIDTH/2+side*(WIDTH+radius*2.6)*(.5-u),
  y:HEIGHT*(.5+.085*Math.sin(u*Math.PI*2)),radius,side};
}
function capture(s,x,y){
 if(s.collapse)return
 s.collapse={x,y,start:s.tick}
 s.extract=null;s.player.hp=0
}
function gravity(s){
 const p=s.player,stage=stageAt(s.stage),core=gravityCore(s);
 let burning=false,rate=S;
 if(core&&!core.warning){
  const dx=core.x-(p.x+p.width/2),dy=core.y-(p.y+p.height/2),dist=Math.hypot(dx,dy);
  if(s.encounter){
   if(dist<=core.radius){capture(s,core.x,core.y);return}
   s.dilation=(s.dilation||0)+Math.round(350*clamp(1-(dist-core.radius)/500,0,1)**2)
   s.remaining=Math.max(0,s.remaining-Math.floor(s.dilation/100))
   s.dilation%=100
   if(!s.remaining){timeExpired(s);return}
  }
  const strength=core.sweep?5.6*Math.exp(-dist/330):Math.min(4.6,1.65+stage.pull*2000+2.2*Math.exp(-dist/310));
  const k=strength/Math.max(24,dist);
  p.vx=.86*p.vx+.14*dx*k;p.vy=.86*p.vy+.14*dy*k;
  p.x+=p.vx;p.y+=p.vy;burning=dist<core.radius;rate=48;
 }else if(stage.hazard==='burn'){
  p.vx=Math.min((p.vx+Math.min(.035*Math.abs(WIDTH-(p.x+p.width/2)),1)*.012)*.96,1.2);
  p.x+=p.vx;if(p.x>WIDTH-p.width)p.vx=0;
  burning=p.x+p.width/2>=WIDTH*.82;rate=3*S;
 }else{p.vx=p.vy=0;}
 if(burning){if(p.burnSince===null)p.burnSince=s.tick;if(s.tick-p.burnSince>=rate){
  if(core?.sweep&&s.tick>=s.invincible&&!live(s,s.buffs.shield)){
   p.hp=0;s.status='death';s.lootLost=s.loot;delete s.chrono;return;
  }
  hurt(s);p.burnSince=s.tick;}}else p.burnSince=null;
 p.x=clamp(p.x,0,WIDTH-p.width);p.y=clamp(p.y,0,HEIGHT-p.height-FLOOR);
}
function fireDelay(s){
 const w=s.weapon;
 let delay=w.kind==='plasma'?[0,14,12,10][w.level]:w.kind==='spread'&&w.level===3?5:6;
 if(s.gear>=3)delay--;
 if(live(s,s.buffs.overdrive))delay=Math.ceil(delay/2);
 return delay;
}
function shoot(s,input){
 s.beam=null;
 if(!input.fire||s.ammo<=0)return;
 const p=s.player,cx=p.x+p.width/2,w=s.weapon;
 if(w.kind==='laser'){
  // A piercing beam drains one round per volley interval while held.
  s.beam={x:cx,width:[0,18,26,36][w.level],level:w.level};
  if(s.tick>=s.nextFire){s.ammo-=1;s.shots++;s.nextFire=s.tick+fireDelay(s);}
  return;
 }
 if(s.tick<s.nextFire)return;
 if(w.kind==='plasma'&&s.ammo>=2){
  const size=[0,26,30,36][w.level];
  append(s,s.bullets,{kind:'plasma',level:w.level,x:cx-size/2,y:p.y-size,width:size,height:size,vx:0,vy:-9,damage:3,pierce:w.level,struck:[]});
  s.ammo-=2;s.shots++;s.nextFire=s.tick+fireDelay(s);return;
 }
 let angles=[0],cost=1,kind='blaster';
 if(w.kind==='spread'){angles=w.level===1?[-.16,0,.16]:[-.3,-.15,0,.15,.3];cost=w.level===1?2:3;kind='spread';}
 if(s.ammo<cost){angles=[0];cost=1;kind='blaster';}
 for(const a of angles)append(s,s.bullets,{kind,level:kind==='blaster'?1:w.level,x:cx-5+Math.sin(a)*14,y:p.y-6,width:10,height:22,vx:Math.sin(a)*11,vy:-Math.cos(a)*11,damage:kind==='blaster'?1+(s.blaster||0)*.18:1,pierce:0});
 s.ammo-=cost;s.shots+=angles.length;s.nextFire=s.tick+fireDelay(s);
}
function launchMissiles(s,input){
 if(!input.fire||!live(s,s.buffs.missiles)||s.tick<s.nextMissile)return;
 const p=s.player,count=s.missileLevel>=2?2:1;
 for(let i=0;i<count;i++){
  const side=count===1?(s.tick%2?1:-1):(i?1:-1);
  append(s,s.missiles,{x:p.x+p.width/2-7+side*p.width*.32,y:p.y+p.height*.35,width:14,height:26,vx:side*3.5,vy:-4,target:0,life:170});
 }
 s.nextMissile=s.tick+[0,36,26,18][s.missileLevel];
}
// Only new flights explicitly enabled by the host opt in. Flights without the
// encounter loop keep the classic campaign, its boss table and extraction contract.
// hp is the base before stage and tier scaling; cool is the rest after an exposed window.
export const SENTINELS=Object.freeze({
 lancer:{name:'Violet Interceptor',hp:80,width:142,height:112,speed:4.2,bonus:6,art:['enemyBlue4.png'],attack:'pass',cool:36},
 foundry:{name:'Drone Foundry',hp:80,width:159,height:152,speed:3.2,bonus:7,art:['enemyBlack4.png'],attack:'bays',cool:40},
 mantle:{name:'Cinder Guardian',hp:70,width:152,height:145,speed:4,bonus:8,art:['meteorGrey_big1.png'],attack:'ring',cool:36},
 veil:{name:'Veil Hunter',hp:80,width:158,height:118,speed:4.4,bonus:9,art:['enemyGreen4.png'],attack:'lance',cool:32},
 graviton:{name:'Graviton Warden · Black Hole',hp:219,width:204,height:204,speed:2.8,bonus:38,art:['ufoGreen.png','ufoYellow.png','ufoRed.png'],attack:'well',cool:40},
 rift:{name:'Rift Leviathan',hp:203,width:232,height:156,speed:2.3,bonus:52,art:['enemyBlue5.png'],attack:'rift',cool:44},
 solar:{name:'Solar Architect',hp:187,width:216,height:173,speed:3,bonus:65,art:['enemyRed5.png'],attack:'solar',cool:40},
 void:{name:'Null Sovereign',hp:150,width:224,height:222,speed:4,bonus:78,art:['ufoRed.png'],attack:'void',cool:36}
});
// Rules every guardian and major boss shares (directive V2.0, D-3 and D-4). Ticks unless noted.
export const BOSS_RULES=Object.freeze({
 armour:.4,exposed:1.5, // damage outside and inside an exposed window
 shielded:.5,           // further factor while a Solar Architect node lives
 guard:.57,             // further factor on armour while the Null Sovereign is guarded; a guarded boss is never exposed
 thresholds:Object.freeze([.67,.34]),
 stagger:S,             // no attacks, held still and exposed, at each threshold
 supply:'repair',       // dropped at each threshold, one for each pilot
 haste:.8,rage:.8,      // the gap between attacks under 34%, and again once enraged (25% faster)
 enrage:60*S,majorEnrage:90*S, // counted from the end of the intro
 intro:144,majorIntro:192,
 breakOpen:105,         // a broken part opens the boss this long
 minimumGap:36,
 ring:Object.freeze({start:132,speed:10,width:24,gap:79,life:92})
});
// One sheet for each boss: its warning and exposed window in ticks, the moves it cycles
// through in each phase (the move a phase adds comes first), and its parts.
// A move's warning is boss.warning; its marked columns are warning.lanes.
const freeze=o=>{for(const v of Object.values(o))if(v&&typeof v==='object')freeze(v);return Object.freeze(o);};
export const SENTINEL_SHEETS=freeze({
 lancer:{warning:44,exposure:110,strafe:true,moves:[['pass'],['feint','pass'],['dash','pass','feint']],parts:[],
  dash:{warning:54,ticks:36,ember:60,exposure:150}},
 foundry:{warning:44,exposure:120,moves:[['bays'],['vee','bays'],['suicide','bays','vee']],parts:[{part:'door',count:2,hp:14}],
  repair:180},
 mantle:{warning:50,exposure:100,moves:[['ring'],['rings','ring'],['molten','rings','ring']],parts:[],
  rings:{every:44,tail:84,offset:190,exposure:140},molten:{ticks:150,every:9,speed:4.5,half:.2,sway:.25}},
 veil:{warning:50,exposure:100,strafe:true,moves:[['lance'],['twin'],['decoy','twin']],parts:[],
  decoy:{warning:40}},
 graviton:{warning:50,exposure:100,moves:[['well','ring'],['well','ring'],['collapse','well','ring']],
  parts:[{part:'stabiliser',count:3,hp:10},{part:'debris',count:4,hp:8,from:2}],
  collapse:{warning:60,ticks:120,pull:4.2}},
 rift:{warning:50,exposure:100,moves:[['rift'],['sweep','rift'],['rift','sweep']],parts:[{part:'tail',count:1,hp:16}],
  sweep:{warning:56,ticks:24},rifts:[{x:180,y:600,radius:58},{x:540,y:600,radius:58}]},
 solar:{warning:50,exposure:100,moves:[['solar'],['solar'],['flare','solar']],
  parts:[{part:'node',count:2,hp:12},{part:'mirror',count:2,hp:8,from:2}],
  flare:{warning:96,burnAfter:50,burn:120,exposure:150,pockets:[[50,480],[150,380]],pocket:{y:850,width:190,height:220}}},
 void:{warning:50,exposure:100,moves:[['void'],['void'],['eclipse','void']],parts:[{part:'anchor',count:2,hp:12,from:2}],
  zone:{y:560,width:130,height:90,swing:70,rate:.015},eclipse:{warning:60,dark:180,radius:230,exposure:150}}
});
export function encounterAt(stage,major=false){
 const tier=Math.floor((stage-1)/16);
 const kind=major?['graviton','rift','solar','void'][(stage/4-1)%4]:['lancer','foundry','mantle','veil'][(stage-1)%4];
 const role=SENTINELS[kind],sheet=SENTINEL_SHEETS[kind];
 if(!role||!Number.isSafeInteger(stage)||stage<1)throw Error('Unavailable encounter');
 return {...role,kind,major,tier,thresholds:BOSS_RULES.thresholds,warning:sheet.warning,exposure:sheet.exposure,sheet,
  aux:tier&&kind!=='graviton'?['fan','ring','swarm','lance'][(tier+stage)%4]:null,
  hp:Math.round((role.hp*(1+.33*Math.log2(1+tier))+(major?0:Math.min(50,stage*2)))*(major?1.53:1.82))};
}
export function enableEncounters(s){
 if(s.tick!==0||s.status!=='active'||s.boss)throw Error('Enable only before launch');
 s.encounter={version:1,repairable:true,lanes:true,phase:'wave',until:0,cleared:0};
 return s;
}
const quotaFor=s=>stageAt(s.stage).quota||Math.min(265,75+s.stage*10);
// The next stage is a pending destination, not a live wave. Older saved
// choices already contain the advanced stage and must never advance twice.
export const destination=s=>s.encounter?.nextStage??s.stage;
// A wave is extractable until the fight commits. The choice remains the
// only safe window for planet entry and a paired matchmaking handoff.
export const extractionOpen=s=>!s.encounter||
 (s.encounter.phase==='wave'&&(s.teamProgress??s.score-s.stageStart)<quotaFor(s))||
 (s.encounter.phase==='choice'&&!(s.encounter.finishUntil>s.tick));
export function wormholeOpen(s){
 return s.status==='active'&&(!s.paired||s.touring)&&s.encounter?.phase==='wave'&&s.encounter.wormholeUntil>s.tick&&s.extract===null;
}
// One fixed-step trajectory for the HUD, guest physics and server hit test.
// The gate opens on the far side of the pilot, in the open middle band of the field
// and clear of the HUD. It is visible but shut for GATE_OPENING ticks, and only then
// do its GATE_DURATION ticks count. An idle ship always misses the mouth.
export const GATE_DURATION=6*S,GATE_OPENING=S;
export const GATE_BAND=Object.freeze({top:551,bottom:859,offset:205,from:640,drift:130,radius:89});
export function wormholeGate(s,tick=s.tick){
 const e=s.encounter;
 // Retain geometry for a previously saved stationary encounter.
 if(Number.isFinite(e.gateY))return {x:e.gateSide===1?575:145,y:e.gateY,radius:102};
 const left=e.wormholeUntil-tick,u=clamp(1-left/GATE_DURATION,0,1);
 if(e.gateBand)return {x:WIDTH/2+e.gateSide*GATE_BAND.offset,y:GATE_BAND.from+GATE_BAND.drift*u,radius:GATE_BAND.radius,
  opening:left>GATE_DURATION,opensIn:Math.max(0,left-GATE_DURATION)};
 return {x:WIDTH/2+e.gateSide*(237-98*u),y:-124+(HEIGHT+248)*(.82*u+.18*u*u),radius:89};
}
export function touchingGate(s){
 if(!wormholeOpen(s))return false;
 const g=wormholeGate(s),p=s.player;
 if(g.opening)return false;
 return Math.hypot(p.x+p.width/2-g.x,p.y+p.height/2-g.y)<=g.radius||s.encounter.contactUntil>=s.tick;
}
export function endRace(s,finished,rank=1){
 if(!wormholeOpen(s))return false;
 delete s.encounter.wormholeUntil;delete s.encounter.contactUntil;
 s.stageTick=s.tick;s.nextSpawn=s.tick+S;
 // Advance the quota only. Flight score, XP and inventory never increase here.
 if(finished){
  const fraction=[0,.90,.75,.60,.45,.30,.15][rank]||0
  s.stageStart=Math.min(s.stageStart,s.score-Math.floor(fraction*quotaFor(s)))
 }
 s.player.hurtUntil=Math.max(s.player.hurtUntil,s.tick+S);
 return true;
}
export function leaveOrbit(s){
 const e=s.encounter;
 if(e?.phase!=='choice')return;
 if(e.nextStage===s.stage+1)advance(s);
 delete e.nextStage;delete e.finishUntil;
 if(!s.paired||s.touring){
  delete e.gateY;delete e.origin;delete e.contactUntil;
  e.wormholeUntil=s.tick+GATE_OPENING+GATE_DURATION;e.gateBand=1;
  e.gateSide=s.player.x+s.player.width/2>WIDTH/2?-1:1;
  s.bullets=[];s.enemyBullets=[];s.enemies=[];s.missiles=[];s.beam=null;
 }
 e.phase='wave';s.stageTick=s.tick;s.nextSpawn=s.tick+S;s.stageStart=s.score;
}
// One private drop per living pilot. The pickup travels from the defeat
// position to the ship after the impact. No camera callback awards loot.
function bossDrop(s,b){
 const x=clamp(b.x+b.width/2,32,WIDTH-32),y=clamp(b.y+b.height/2,54,HEIGHT-130);
 s.clear.impact={kind:b.kind,x,y,width:b.width,height:b.height,art:bossArt(b),tick:s.tick};
 s.bossShard={x:x-18,y:y-18,width:36,height:36,vx:0,vy:0,value:1,id:s.nextEntityId++,reveal:s.tick+73};
}
function collectBossDrop(s){
 const c=s.bossShard;
 if(!c||s.tick<c.reveal)return;
 const p=s.player,dx=p.x+p.width/2-c.x-18,dy=p.y+p.height/2-c.y-18,d=Math.hypot(dx,dy);
 if(d<76){
  s.loot+=c.value;s.bossCargo=(s.bossCargo||0)+c.value;s.shardSeq++;s.sheetPickup=s.shardSeq;delete s.bossShard;
 }else if(s.tick>=c.reveal+28){
  const speed=Math.min(32,d);
  c.vx=dx/d*speed;c.vy=dy/d*speed;c.x+=c.vx;c.y+=c.vy;
 }
}
function clearArena(s){
 s.enemies.length=0;s.enemyBullets.length=0;s.bullets.length=0;s.missiles.length=0;
 s.boss=null;s.beam=null;s.player.burnSince=null;s.player.vx=s.player.vy=0;
}
function partNodes(kind,part){
 const d=SENTINEL_SHEETS[kind].parts.find(v=>v.part===part);
 return Array.from({length:d.count},(_,i)=>({part,side:d.count===2?i*2-1:i,hp:d.hp,max:d.hp,width:46,height:46,x:0,y:-80}));
}
function spawnSentinel(s,major){
 clearArena(s);
 const spec=encounterAt(s.stage,major),hp=Math.round(spec.hp*(s.paired?1.7:1));
 const {kind,width,height,speed}=spec;
 s.encounter.phase=major?'major':'mini';
 s.boss={kind,major,width,height,hp,maxHP:hp,x:(WIDTH-width)/2,y:-height,dx:speed,entered:false,spin:0,attackIndex:0,cycle:0,phaseSeen:1,
  nextAttack:s.tick+115,openUntil:0,warning:null,act:null,stagger:null,enrageAt:s.tick+(major?BOSS_RULES.majorEnrage:BOSS_RULES.enrage),
  nodes:spec.sheet.parts.filter(d=>!d.from).flatMap(d=>partNodes(kind,d.part)),rings:[],hazards:[],
  segments:kind==='rift'?Array.from({length:4},()=>({x:WIDTH/2,y:-90})):[]};
 s.remaining=Math.max(s.remaining,major?CLOCK.major:CLOCK.guardian);
}
// The Null Sovereign is guarded on alternate attacks, until both anchors of that guard are broken.
const guarded=b=>b.kind==='void'&&b.attackIndex%2===1&&b.guardBroken!==b.attackIndex;
// Exposed: inside a window and neither guarded nor cloaked. The Sovereign has no windows of
// its own: it is exposed whenever its guard is down.
const exposed=(s,b)=>!guarded(b)&&!b.cloaked&&(s.tick<b.openUntil||b.kind==='void'&&b.entered);
const muzzle=b=>({x:b.x+b.width/2,y:b.y+b.height*.83});
const flank=x=>x+(x<WIDTH/2?1:-1)*176;
// Stations: a boss's centre sits 180 either side of the middle (0 before its first attack).
const stationX=b=>clamp(WIDTH/2+(b.station||0)*180-b.width/2,22,WIDTH-b.width-22);
const glide=(s,b,spec,phase)=>spec.speed*(1+.14*(phase-1))*(s.tick>=b.enrageAt?1.25:1);
function bolt(s,x,y,a,v,extra){
 if(s.enemyBullets.length<64)enemyShot(s,{x,y,width:0,height:0},Math.cos(a)*v,Math.sin(a)*v,14,extra);
}
// One bolt at the locked point with n more on either side.
function fan(s,b,w,n,phase){
 const {x,y}=muzzle(b),aim=Math.atan2(w.y-y,w.x-x);
 for(let i=-n;i<=n;i++)bolt(s,x,y,aim+i*.19,5.65+phase*.36);
}
// Fire only along the marked columns. Both pilots see the same locked aim.
function columns(s,b,lanes){
 const y=muzzle(b).y;
 for(const cx of lanes)for(let i=0;i<6;i++)bolt(s,cx,Math.max(15,y-28*i),Math.PI/2,9);
}
function spokes(s,b,phase){
 const {x,y}=muzzle(b),n=8+phase*2;
 for(let i=0;i<n;i++)bolt(s,x,y,b.spin+i*Math.PI*2/n,4.25+phase*.35);
 b.spin+=.43;
}
// An expanding ring that is safe only in the column around gapX.
function ring(s,b,gapX){
 const x=b.x+b.width/2,y=b.y+b.height/2;
 b.rings.push({x,y,at:s.tick,gapX,gap:BOSS_RULES.ring.gap,speed:BOSS_RULES.ring.speed});
 // boss.pulse is what the first renderers draw: one ring, its gap under the boss.
 if(gapX===x)b.pulse={mode:'ring',x,y,lanes:[],at:s.tick};
}
function launch(s,b){
 const y=muzzle(b).y,cx=b.x+b.width/2,doors=b.nodes.filter(n=>n.part==='door');
 const bays=doors.length?doors.filter(n=>n.hp>0).map(n=>[n.x+23,[-1,1]]):[[cx-58,[-1]],[cx+58,[1]]];
 for(const [x,sides] of bays)for(const d of sides)
  if(s.enemies.length<8)enemy(s,'enemyRed1.png',2,'drone',x+d*24-22,y,45,d*1.1,1.85);
}
function placeParts(s,b){
 const cx=b.x+b.width/2,cy=b.y+b.height/2;
 for(const n of b.nodes){
  if(n.part==='node'){
   n.x=clamp(cx-23+n.side*(130+Math.cos(s.tick*.027)*28),2,WIDTH-48);
   n.y=b.y+b.height-20+n.side*68*Math.sin(s.tick*.027);
  }else if(n.part==='door'){n.x=n.side<0?b.x+6:b.x+b.width-52;n.y=b.y+b.height-28;}
  else if(n.part==='stabiliser'||n.part==='debris'){
   const far=n.part==='debris',a=s.tick*(far?-.021:.02)+n.side*Math.PI*2/(far?4:3),r=far?190:150;
   n.x=clamp(cx+Math.cos(a)*r-23,2,WIDTH-48);n.y=cy+Math.sin(a)*r-23;
  }else if(n.part==='tail'){const t=b.segments.at(-1);n.x=t.x-23;n.y=t.y-23;}
  else if(n.part==='mirror'){n.x=(n.side<0?80:WIDTH-80)-23;n.y=470;}
  else if(n.part==='anchor'){n.x=n.side<0?4:WIDTH-50;n.y=500;}
 }
}
function breakPart(s,b,n){
 if(n.part==='debris'){b.nodes.splice(b.nodes.indexOf(n),1);return;}
 if(n.part==='anchor'){
  if(b.nodes.some(a=>a.part==='anchor'&&a.hp>0))return;
  b.nodes=b.nodes.filter(a=>a.part!=='anchor');b.guardBroken=b.attackIndex;
 }
 b.openUntil=Math.max(b.openUntil,s.tick+BOSS_RULES.breakOpen);
}
function phaseEnter(s,b,n){
 const sheet=SENTINEL_SHEETS[b.kind];
 if(b.kind==='graviton'&&n===2)b.nodes.push(...partNodes('graviton','debris'));
 if(b.kind==='solar'&&n===2){
  for(const v of b.nodes)if(v.part==='node')v.hp=v.max;
  b.nodes.push(...partNodes('solar','mirror'));
 }
 if(b.kind==='rift'&&n===3)b.rifts=sheet.rifts.map(r=>({...r}));
 if(b.kind==='foundry'&&n===3){
  const worst=b.nodes.reduce((a,v)=>v.hp<a.hp?v:a);
  if(worst.hp<worst.max)b.repair={part:b.nodes.indexOf(worst),from:s.tick,at:s.tick+sheet.repair};
 }
}
function endAttack(s,b,spec,phase,exposure=spec.exposure){
 b.warning=null;b.act=null;b.cloaked=false;b.attackIndex++;b.cycle++;
 const haste=(phase===3?BOSS_RULES.haste:1)*(s.tick>=b.enrageAt?BOSS_RULES.rage:1);
 const gap=Math.max(BOSS_RULES.minimumGap,Math.round((exposure+spec.cool)*haste));
 b.nextAttack=s.tick+gap;
 if(b.kind==='void')b.nodes=b.nodes.filter(n=>n.part!=='anchor');
 if(guarded(b)){
  if(phase>=2)b.nodes.push(...partNodes('void','anchor'));
 }else b.openUntil=Math.max(b.openUntil,s.tick+Math.min(exposure,gap));
 if(b.kind==='graviton'&&phase>=2){
  const slot=[0,1,2,3].find(i=>!b.nodes.some(n=>n.part==='debris'&&n.side===i));
  if(slot!==undefined)b.nodes.push({...partNodes('graviton','debris')[0],side:slot});
 }
}
function beginAttack(s,b,spec,phase){
 const p=s.player,sheet=spec.sheet,cx=b.x+b.width/2;
 const x=clamp(p.x+p.width/2,66,WIDTH-66),y=p.y+p.height/2;
 let list=sheet.moves[phase-1];
 if(b.kind==='rift'&&!b.nodes.some(n=>n.part==='tail'&&n.hp>0))list=list.filter(m=>m!=='sweep');
 const mode=spec.aux&&b.attackIndex%3===2?spec.aux:list[b.cycle%list.length];
 const w={mode,x,y,lanes:[],at:s.tick+sheet.warning,pulse:0,pulses:1,every:48};
 b.decoys=null;
 // The far station, and a warning long enough to reach it unless the boss fires on the way.
 b.station=x<WIDTH/2?1:-1;
 if(!sheet.strafe&&b.kind!=='rift')w.at=s.tick+Math.max(sheet.warning,Math.ceil(Math.abs(stationX(b)-b.x)/glide(s,b,spec,phase)));
 const lead=w.at-s.tick-sheet.warning;
 if(mode==='fan'||mode==='pass')w.pulses=3;
 else if(mode==='feint'){w.pulses=2;w.feint=1;}
 else if(mode==='dash'){
  const d=sheet.dash,row=clamp(y,760,1120),dir=cx<WIDTH/2?1:-1;
  Object.assign(w,{at:s.tick+d.warning,start:s.tick,dir,band:{y:row-b.height/2-8,height:b.height+16},
   from:{x:b.x,y:b.y},to:{x:dir>0?22:WIDTH-b.width-22,y:row-b.height/2}});
 }
 else if(mode==='swarm'||mode==='bays')w.pulses=2;
 else if(mode==='ring')w.pulses=b.kind==='mantle'||b.kind==='graviton'?2:1;
 else if(mode==='rings'){
  const r=sheet.rings,at=stationX(b)+b.width/2;
  Object.assign(w,{pulses:2,every:r.every,tail:r.tail,exposure:r.exposure,gaps:[at,clamp(at+(at<WIDTH/2?1:-1)*r.offset,90,WIDTH-90)]});
 }
 else if(mode==='lance'||mode==='twin'||mode==='decoy'){
  w.lanes=[x];w.pulses=mode==='twin'?2:3;w.every=mode==='lance'?48:44;
  if(b.kind==='veil')b.cloaked=true;
 }
 else if(mode==='well'){w.lanes=phase>1?[x,flank(x)]:[x];w.pulses=2;w.every=60;}
 else if(mode==='collapse')w.at=s.tick+lead+sheet.collapse.warning;
 else if(mode==='rift'){
  // The Leviathan blinks as each warning starts; in its last phase, from one rift to the other.
  b.x=stationX(b);
  b.echoAt=w.at+36;w.lanes=phase>1?[x,flank(x)]:[x];w.pulses=2;
 }
 else if(mode==='sweep'){
  const side=x<WIDTH/2?0:WIDTH/2;
  w.at=s.tick+sheet.sweep.warning;w.lanes=[side+110,side+250];
  b.hazards.push({kind:'sweep',x:side,y:0,width:WIDTH/2,height:HEIGHT,from:w.at,until:w.at+sheet.sweep.ticks});
 }
 else if(mode==='solar'){
  const axis=Math.sin(b.attackIndex*1.41)*116;
  w.lanes=[184+axis,536-axis,...b.nodes.filter(n=>n.part==='mirror'&&n.hp>0).map(n=>n.x+23)];w.pulses=2;
 }
 else if(mode==='flare'){
  const f=sheet.flare,safe=f.pockets[b.cycle%f.pockets.length].map(px=>({x:px,...f.pocket}));
  w.at=s.tick+lead+f.warning;w.safe=safe;
  b.hazards.push({kind:'flare',x:0,y:0,width:WIDTH,height:HEIGHT,safe:safe.map(r=>({...r})),from:w.at,until:w.at+1});
  for(const r of safe)b.hazards.push({kind:'burn',...r,from:w.at+f.burnAfter,until:w.at+f.burnAfter+f.burn});
 }
 else if(mode==='void'){w.lanes=[x,x<WIDTH/2?WIDTH-60*phase:60*phase];w.pulses=2;}
 else if(mode==='eclipse')w.at=s.tick+lead+sheet.eclipse.warning;
 b.warning=w;
}
function fireAttack(s,b,spec,phase){
 const w=b.warning,p=s.player,i=w.pulse,sheet=spec.sheet,cx=b.x+b.width/2;
 const relock=()=>{w.x=clamp(p.x+p.width/2,66,WIDTH-66);w.y=p.y+p.height/2;};
 let exposure=w.exposure||spec.exposure;
 w.fired=true;
 if(w.tailed){endAttack(s,b,spec,phase,exposure);return;}
 switch(w.mode){
  case 'fan':case 'pass':fan(s,b,w,i===w.pulses-1?2:0,phase);break;
  case 'feint':
   // The pass was the feint: cut back to the other side, lock again, then fire.
   if(w.feint===1){b.station=-b.station;relock();w.feint=2;w.at=s.tick+40;return;}
   fan(s,b,w,2,phase);break;
  case 'swarm':case 'bays':if(!i)launch(s,b);fan(s,b,w,1,phase);break;
  case 'vee':
   for(let k=-2;k<=2;k++)if(s.enemies.length<10)
    enemy(s,'enemyRed1.png',2,'drone',clamp(w.x+k*105,32,WIDTH-32)-22,-45-Math.abs(k)*36,45,-Math.sign(k)*.6,2.2);
   break;
  case 'suicide':
   for(let k=-1;k<=1;k++)if(s.enemies.length<10)
    enemy(s,'enemyRed2.png',3,'diver',clamp(cx+k*90,40,WIDTH-40)-30,b.y+b.height*.7,60,0,2.4,{blink:true});
   break;
  case 'ring':if(!i||b.kind==='graviton')ring(s,b,cx);else fan(s,b,w,0,phase);break;
  case 'rings':ring(s,b,w.gaps[i]);break;
  case 'lance':columns(s,b,w.lanes);break;
  case 'twin':columns(s,b,w.lanes);if(!i){relock();w.lanes=[w.x];}break;
  case 'decoy':
   if(i===2){fan(s,b,w,1,phase);break;}
   columns(s,b,w.lanes);relock();w.lanes=i?[]:[w.x];
   if(i){
    // Three shimmers; the real one is where the boss now is, and only it fires.
    // They stand on the three stations.
    const real=(b.attackIndex*5+b.cycle+2)%3-1;
    b.decoys=[-1,0,1].filter(k=>k!==real).map(k=>({x:stationX({station:k,width:b.width}),y:b.y,width:b.width,height:b.height}));
    b.station=real;b.x=stationX(b);
    w.pulse=2;w.at=s.tick+sheet.decoy.warning;return;
   }
   break;
  case 'well':b.pulse={...w,lanes:[...w.lanes],at:s.tick};break;
  case 'rift':
   if(!i){
    spokes(s,b,phase);
    if(phase>1)for(let k=-1;k<=1&&s.enemies.length<5;k+=2)enemy(s,'enemyRed1.png',2,'drone',cx+k*58,muzzle(b).y,45,k*1.1,1.85);
   }
   columns(s,b,w.lanes);break;
  case 'solar':
   // The second beam comes down on the locked point.
   if(!i){spokes(s,b,phase);columns(s,b,w.lanes);w.lanes=[w.x];}else columns(s,b,w.lanes);
   break;
  case 'void':if(!i)spokes(s,b,phase);columns(s,b,w.lanes);break;
  case 'flare':exposure=sheet.flare.exposure;break;
  case 'dash':b.act={mode:'dash',start:s.tick+1,end:s.tick+sheet.dash.ticks,dir:w.dir};b.warning=null;return;
  case 'molten':{
   // The streams bracket the ship where it is as they start, then sway.
   const m=muzzle(b);relock();
   b.act={mode:'molten',start:s.tick+1,end:s.tick+sheet.molten.ticks,angle:Math.atan2(w.y-m.y,w.x-m.x)};b.warning=null;return;
  }
  case 'collapse':b.act={mode:'collapse',start:s.tick+1,end:s.tick+sheet.collapse.ticks};b.warning=null;return;
  case 'eclipse':
   b.act={mode:'eclipse',start:s.tick+1,end:s.tick+1+sheet.eclipse.dark+70};
   b.dark={from:s.tick,until:s.tick+sheet.eclipse.dark,radius:sheet.eclipse.radius};b.warning=null;return;
 }
 if(i<w.pulses-1){w.pulse++;w.at=s.tick+w.every;return;}
 // A tail lets what was fired pass before the window opens.
 if(w.tail){w.tailed=true;w.at=s.tick+w.tail;return;}
 endAttack(s,b,spec,phase,exposure);
}
// The part of a move that lasts: the dash, the molten sweep, the collapse and the eclipse.
function actStep(s,b,spec,phase){
 const a=b.act,age=s.tick-a.start,sheet=spec.sheet,p=s.player;
 if(a.mode==='dash'){
  const d=sheet.dash;
  b.x=clamp(b.x+a.dir*(WIDTH-b.width-44)/d.ticks,22,WIDTH-b.width-22);
  if(age%3===0)enemyShot(s,{x:b.x+b.width/2,y:b.y+b.height/2-27,width:0,height:0},0,0,30,{kind:'ember',until:s.tick+d.ember});
  if(s.tick>=a.end){b.away=true;b.dx=-a.dir*Math.abs(b.dx);endAttack(s,b,spec,phase,d.exposure);}
 }else if(a.mode==='molten'){
  const m=sheet.molten,o=muzzle(b);
  if(age%m.every===0){
   const t=a.angle+m.sway*Math.sin(age*Math.PI*2/m.ticks);
   for(const k of [-1,1])bolt(s,o.x,o.y,t+k*m.half,m.speed,{kind:'molten'});
  }
  if(s.tick>=a.end)endAttack(s,b,spec,phase);
 }else if(a.mode==='collapse'){
  if(s.tick>=a.end){ring(s,b,b.x+b.width/2);endAttack(s,b,spec,phase);}
 }else{
  // Two marked volleys in the dark, then a barrage that makes the pilot shift twice.
  const e=sheet.eclipse,x=clamp(p.x+p.width/2,66,WIDTH-66),y=p.y+p.height/2;
  const mark=(mode,lanes,lead)=>{b.warning={mode,x,y,lanes:lanes.filter(v=>v>=30&&v<=WIDTH-30),at:s.tick+lead,pulse:0,pulses:1,every:48};};
  if(age===0||age===90)mark('void',[x,flank(x)],40);
  else if(age===40||age===130){columns(s,b,b.warning.lanes);b.warning=null;}
  else if(age===e.dark)mark('barrage',[x-176,x,x+176],40);
  else if(age===e.dark+40){const at=b.warning.x;columns(s,b,b.warning.lanes);mark('barrage',[at-88,at+88],30);}
  else if(s.tick>=a.end){columns(s,b,b.warning.lanes);b.dark=null;endAttack(s,b,spec,phase,e.exposure);}
 }
}
// Accrue fractional clock ticks deterministically. Flight tick, input and
// extraction leases always run at 60 Hz, independent of either player's buff.
export function singularityField(s){
 const b=s.boss;
 if(b?.kind!=='graviton'||!b.entered||b.hp<=0)return null;
 const x=b.x+b.width/2,y=b.y+b.height/2,p=s.player;
 const dx=x-p.x-p.width/2,dy=y-p.y-p.height/2;
 const distance=Math.hypot(dx,dy);
 const proximity=clamp(1-distance/650,0,1);
 // Each stabiliser that still stands holds a fifth of the well's strength.
 const hold=(2+b.nodes.filter(n=>n.part==='stabiliser'&&n.hp>0).length)/5;
 return {x,y,dx,dy,distance,extra:Math.round(325*proximity**2*hold)};
}
function horizonStep(s){
 const field=singularityField(s);
 if(!field)return;
 const {dx,dy,distance,extra}=field,b=s.boss;
 const p=s.player,strength=b.act?.mode==='collapse'?Math.max(SENTINEL_SHEETS.graviton.collapse.pull,extra*.017):Math.min(3.4,extra*.017);
 const pull=strength/Math.max(1,distance);
 p.x=clamp(p.x+dx*pull,0,WIDTH-p.width);
 p.y=clamp(p.y+dy*pull,0,HEIGHT-p.height-FLOOR);
 if(distance<=126&&!s.encounter.repairable){hurt(s);return}
 if(distance<=126){capture(s,field.x,field.y);return}
 const pulse=b.pulse
 if(pulse?.mode==='well'){
  const age=s.tick-pulse.at
  if(age>=0&&age<48&&pulse.lanes.some(x=>Math.abs(p.x+p.width/2-x)<45)){
   p.y=Math.max(0,p.y-6);hurt(s)
  }
 }
 if(s.status!=='active')return;
 s.dilation=(s.dilation||0)+extra;
 s.remaining=Math.max(0,s.remaining-Math.floor(s.dilation/100));
 s.dilation%=100;
 if(!s.remaining)timeExpired(s);
}
// The world's half of a boss: one pilot's step moves it for both.
function sentinelTimeline(s,b,spec){
 if(!b.entered){b.y+=4;if(b.y>=245){b.entered=true;b.nextAttack=s.tick+24;}return;}
 if(b.kind==='rift'){
  for(let i=b.segments.length-1;i>=0;i--){
   const seg=b.segments[i],prev=b.segments[i-1];
   seg.x+=((prev?.x??b.x+b.width/2)-seg.x)*.075;
   seg.y+=((prev?.y??b.y+b.height/2)+44-seg.y)*.09;
  }
  if(b.echoAt&&s.tick>=b.echoAt){
   const echo=b.segments.at(-1);
   for(let i=0;i<10&&s.enemyBullets.length<64;i++){
    const a=i*Math.PI/5+b.spin;
    enemyShot(s,{...echo,width:0,height:0},Math.cos(a)*3.2,Math.sin(a)*3.2,13);
   }
   b.echoAt=0;
  }
 }
 if(b.rings.length)b.rings=b.rings.filter(r=>s.tick-r.at<=BOSS_RULES.ring.life);
 if(b.hazards.length)b.hazards=b.hazards.filter(h=>h.until>s.tick);
 let phase=bossPhase(b);
 const still=()=>b.stagger&&s.tick<b.stagger.until;
 const w=b.warning,open=s.tick<b.openUntil,hover=250+Math.sin(s.tick*.031)*26;
 if(b.act)actStep(s,b,spec,phase);
 else if(b.away){
  // Back up from a dash. Its engines are cooling the whole way.
  b.y+=(hover-b.y)*.12;if(Math.abs(hover-b.y)<6)b.away=false;
 }else if(still());
 else if(w?.mode==='dash'){
  const u=clamp((s.tick-w.start)/(w.at-w.start),0,1),e=u*u*(3-2*u);
  b.x=w.from.x+(w.to.x-w.from.x)*e;b.y=w.from.y+(w.to.y-w.from.y)*e;
 }else if(b.kind==='rift'){
  // The Leviathan glides between attacks and blinks to its station as a warning starts.
  if(!w&&!open){
   b.x+=Math.sign(b.dx)*spec.speed*(1+.14*(phase-1));
   if(b.x<=22||b.x+b.width>=WIDTH-22){b.x=clamp(b.x,22,WIDTH-b.width-22);b.dx*=-1;}
   b.y=hover;
  }
 }else{
  // A boss takes its exposed window where the ship is not. As it locks it picks the
  // station on the far side of the pilot and crosses during the warning; a strafing
  // boss keeps crossing while it fires. Every boss holds its place through a stagger
  // and its exposed window, so shots aimed at where it stopped can land.
  if(w&&(spec.sheet.strafe||!w.fired)){
   const to=stationX(b),step=glide(s,b,spec,phase);
   b.x+=clamp(to-b.x,-step,step);
  }
  if(w||!open)b.y=hover;
 }
 phase=bossPhase(b);
 if(phase>b.phaseSeen){
  for(let n=b.phaseSeen+1;n<=phase;n++)phaseEnter(s,b,n);
  b.phaseSeen=phase;
  if(b.act?.mode==='dash')b.away=true;
  b.stagger={id:s.nextEntityId++,phase,at:s.tick,until:s.tick+BOSS_RULES.stagger};
  b.warning=null;b.act=null;b.cloaked=false;b.decoys=null;b.dark=null;b.echoAt=0;b.cycle=0;
  b.hazards=b.hazards.filter(h=>h.from<=s.tick);
  b.openUntil=Math.max(b.openUntil,b.stagger.until);b.nextAttack=b.stagger.until+24;
 }
 if(b.repair&&s.tick>=b.repair.at){
  const n=b.nodes[b.repair.part];
  n.hp=n.hp>0?n.max:Math.ceil(n.max/2);b.repair=null;
 }
 if(b.kind==='void'){
  const z=spec.sheet.zone;
  // The void zone hangs under the Sovereign and swings across half of it: fire from the other half.
  b.zone={x:b.x+b.width/2-z.width/2+z.swing*Math.sin(s.tick*z.rate),y:z.y,width:z.width,height:z.height};
 }
 placeParts(s,b);
 if(still()||b.act)return;
 if(!b.warning){if(s.tick>=b.nextAttack)beginAttack(s,b,spec,phase);}
 else if(s.tick>=b.warning.at)fireAttack(s,b,spec,phase);
}
function sentinelStep(s,follow){
 const b=s.boss;if(!b||b.hp<=0)return;
 const spec=encounterAt(s.stage,b.major),p=s.player,phase=bossPhase(b);
 if(!follow)sentinelTimeline(s,b,spec);
 if(!b.entered)return;
 // Everything below is one pilot's own contact with the boss and runs for each ship.
 if(b.kind==='graviton'){
  horizonStep(s);
  if(s.status!=='active')return;
 }
 const px=p.x+p.width/2,py=p.y+p.height/2,rule=BOSS_RULES.ring;
 for(const r of b.rings){
  const age=s.tick-r.at;
  if(age<0||age>rule.life)continue;
  if(Math.abs(Math.hypot(r.x-px,r.y-py)-(rule.start+age*r.speed))<rule.width&&Math.abs(px-r.gapX)>r.gap)hurt(s);
 }
 const within=r=>px>=r.x&&px<r.x+r.width&&py>=r.y&&py<r.y+r.height;
 for(const h of b.hazards){
  if(s.tick<h.from||s.tick>=h.until)continue;
  if(h.safe?!h.safe.some(within):within(h))hurt(s);
 }
 if(b.act?.mode==='dash'&&intersects(p,b))hurt(s);
 if(s.status!=='active')return;
 if(b.stagger&&s.supplied!==b.stagger.id){
  s.supplied=b.stagger.id;s.nextPatch=Math.min(s.nextPatch||0,s.tick);
  dropPowerup(s,BOSS_RULES.supply,b.x+b.width/2,b.y+b.height);
 }
 for(const node of [...b.nodes]){
  if(node.hp<=0)continue;
  for(let i=s.bullets.length-1;i>=0&&node.hp>0;i--){
   const q=s.bullets[i];if(!intersects(q,node))continue;
   node.hp=Math.max(0,node.hp-(q.damage||1));s.bullets.splice(i,1);
   if(!node.hp)breakPart(s,b,node);
  }
 }
 if(b.zone)for(let i=s.bullets.length-1;i>=0;i--)if(intersects(s.bullets[i],b.zone))s.bullets.splice(i,1);
 if(b.rifts)for(const q of s.bullets){
  if(q.rifted)continue;
  for(const [k,r] of b.rifts.entries()){
   const dx=q.x+q.width/2-r.x,dy=q.y+q.height/2-r.y;
   if(dx*dx+dy*dy>=r.radius*r.radius)continue;
   const o=b.rifts[1-k];q.x+=o.x-r.x;q.y+=o.y-r.y;q.rifted=true;break;
  }
 }
 if(b.warning?.mode==='void'){
  const delta=px-b.warning.x;
  if(Math.abs(delta)<170)p.x=clamp(p.x+Math.sign(delta)*(b.attackIndex%2?-1:1)*phase*.67,0,WIDTH-p.width);
 }
 if(b.warning?.mode==='well'){
  const direction=Math.sign(b.warning.x-px);
  p.x=clamp(p.x+direction*1.6,0,WIDTH-p.width);
 }
 if(b.cloaked)return;
 for(let i=s.bullets.length-1;i>=0&&b.hp>0;i--){
  const shot=s.bullets[i];if(!intersects(shot,b))continue;
  s.bullets.splice(i,1);bossHit(s,shot.damage||1);
 }
}
// Resolve once, after both pilots' attacks and damage for this tick. An inactive
// pilot cannot bank an assist, and copying a shared dead boss cannot pay twice.
function resolveEncounter(team,progress){
 const live=team.filter(s=>s.status==='active');
 if(!live.length)return;
 const lead=live[0],e=lead.encounter,b=lead.boss;
 if(e.phase==='wave'&&progress>=quotaFor(lead)){
  for(const s of live){clearArena(s);s.encounter.phase='intro';s.encounter.introFrom=s.tick;s.encounter.until=s.tick+BOSS_RULES.intro;}
 }else if(['intro','recovery'].includes(e.phase)&&lead.tick>=e.until){
  const major=e.phase==='recovery';
  spawnSentinel(lead,major);
  for(const s of live.slice(1)){s.boss=lead.boss;s.encounter.phase=lead.encounter.phase;s.remaining=Math.max(s.remaining,lead.remaining);}
 }else if(b&&b.hp<=0){
  const spec=SENTINELS[b.kind],another=!b.major&&lead.stage%4===0;
  const prize=b.major?pick(lead,[['immune',4],['warp',3],['bonus',3]])[0]:null;
  for(const s of live){
   if(b.kind==='graviton'){
    s.chrono=true;
    s.dilation=0;
   }
   clearArena(s);s.loot+=spec.bonus;
   s.remaining=Math.min(CLOCK.cap,s.remaining+CLOCK.boss);
   s.clear={kind:b.major?'boss':'mini',name:spec.name,seq:++s.clearSeq,prize};
   if(b.major){s.bossesDown++;if(prize==='bonus')s.bonus+=75;else s[prize]++;}
   s.encounter.phase=another?'recovery':'choice';
   bossDrop(s,b);
   s.encounter.finishUntil=s.tick+2*S;
   s.encounter.until=s.encounter.finishUntil+(another?BOSS_RULES.majorIntro:21*S);
   if(another)s.encounter.introFrom=s.encounter.finishUntil;
   if(another){s.player.hp=Math.min(s.player.maxHP,s.player.hp+2);s.ammo=Math.max(s.ammo,Math.ceil(s.maxAmmo*.6));}
   else{s.encounter.cleared=s.stage;s.encounter.nextStage=s.stage+1;}
  }
 }else if(e.phase==='choice'&&lead.tick>=e.until&&!live.some(s=>s.extract!==null)){
  for(const s of live)if(s.extract===null){
   leaveOrbit(s);
  }
 }
}

// Guardians and majors turn at 67% and 34%; the classic bosses keep their thirds.
function bossPhase(b){const k=b.hp/b.maxHP,[a,c]=b.phaseSeen?BOSS_RULES.thresholds:[2/3,1/3];return k>a?1:k>c?2:3;}
function bossArt(b){const art=(SENTINELS[b.kind]||BOSSES[b.kind]).art,k=b.hp/b.maxHP;return art[Math.min(art.length-1,Math.floor((1-k)*art.length))];}
function bossHit(s,amount){
 const b=s.boss;if(!b||s.status!=='active')return;
 if(s.encounter){
  if(!b.entered||b.hp<=0||b.cloaked)return;
  // Armour outside the exposed window, an opening inside it. A guard overrides the
  // window; a living Architect node halves whichever applies.
  if(guarded(b))amount*=BOSS_RULES.armour*BOSS_RULES.guard;
  else{
   amount*=exposed(s,b)?BOSS_RULES.exposed:BOSS_RULES.armour;
   if(b.kind==='solar'&&b.nodes.some(n=>n.part==='node'&&n.hp>0))amount*=BOSS_RULES.shielded;
  }
 }
 const dealt=damage(s,b,amount,true);s.score+=dealt;s.hits++;
 if(s.encounter||b.hp>0)return;
 const spec=BOSSES[b.kind],cx=b.x+b.width/2,cy=b.y+b.height/2;
 s.bossesDown++;s.clear={kind:'boss',name:spec.name,seq:++s.clearSeq};
 const prize=pick(s,[['immune',4],['warp',3],['bonus',3]])[0];
 if(prize==='bonus')s.bonus+=75;else s[prize]++;
 s.clear.prize=prize;
 s.loot+=spec.bonus;
 // A fallen boss bursts into shards and two caches, and buys extra time.
 s.boss=null;s.enemyBullets.length=0;
 dropShards(s,cx,cy,Math.round(spec.bonus/s.stage)+6,2.2);
 dropPowerup(s,chooseDrop(s,true),cx-60,cy);dropPowerup(s,chooseDrop(s),cx+60,cy);
 s.remaining=Math.min(CLOCK.cap,s.remaining+CLOCK.boss);
 advance(s);
}
function advance(s){
 s.stage++;s.stageTick=s.tick;s.player.burnSince=null;s.remaining=Math.max(s.remaining,CLOCK.stage);s.stageStart=s.score;s.timeSpawns=0;s.nextTime=Math.min(s.nextTime,time(s,8,14));
 s.nextSpawn=s.tick+(stageAt(s.stage).boss?2*S:S);
}
function enemyShot(s,from,vx,vy,size=10,extra){
 if(s.encounter&&s.enemyBullets.length>=64)return;
 append(s,s.enemyBullets,{x:from.x+from.width/2-size/2,y:from.y+from.height*.8,width:size,height:size*1.8,vx,vy,...extra});
}
function aimAt(s,from,speed,spread=0){
 const p=s.player,dx=p.x+p.width/2-(from.x+from.width/2),dy=p.y+p.height/2-(from.y+from.height),dist=Math.hypot(dx,dy);
 if(!dist)return;
 const a=Math.atan2(dy,dx)+spread;enemyShot(s,from,Math.cos(a)*speed,Math.sin(a)*speed);
}
function moveEnemy(s,e,pace){
 const p=s.player,age=s.tick-e.born;
 if(e.role==='scout'){
  // Approach a flank, take a single crossing shot, then peel away.
  if(age<105)e.vx=clamp((p.x+(e.id%2?175:-175)-e.x)*.025,-3,3);
  else e.vx=Math.sin((age+e.phase)*.038)*3.6;
 }
 else if(e.role==='shooter'){
  // Strafe to a firing lane, then slow down to telegraph a shot.
  const side=(e.id%2?1:-1)*(Math.floor(age/145)%2?1:-1);
  const flank=side*155;
  const perch=clamp(p.y-390,160,440);
  e.vy=age<410?clamp((perch-e.y)*.035,-2.4,3):4.5;
  const lane=clamp(p.x+flank,0,WIDTH-e.width);
  e.vx=clamp((lane-e.x)*.028,-2.7,2.7)*(s.tick-e.lastShot>90?.22:1);
 }
 else if(e.role==='interceptor'){
  // Break away from a nearby shot, then cut across the pilot's projected path.
  const danger=s.bullets.find(b=>b.y>e.y&&b.y<e.y+210&&Math.abs(b.x-e.x-e.width/2)<36);
  const target=p.x+clamp((p.x-(e.lastX??p.x))*12,-110,110);
  e.lastX=p.x;
  e.vx=danger?(danger.x<e.x+e.width/2?4:-4):clamp((target-e.x)*.04,-3,3);
 }
 else if(e.role==='diver'&&e.y>160){
  if(!e.dive){
   e.lock=(e.lock||0)+1;e.vy=.5;e.vx=clamp((p.x-e.x)*.035,-3,3);
   if(e.lock>=42){e.dive=true;e.vy=7.5;e.vx=clamp((p.x-e.x)*7.5/Math.max(100,p.y-e.y),-5,5);}
  }
 }
 else if(e.role==='drone'){const tx=p.x+p.width/2-(e.x+e.width/2);e.vx=clamp(e.vx+Math.sign(tx)*.08,-3,3);if(age>30)e.vy=Math.min(e.vy+.04,4.2);}
 else if(e.role==='gunship'){
  if(e.y>=e.holdY&&e.hold<6*S){e.vy=0;e.hold++;e.x+=Math.sin((s.tick+e.phase)*.03)*1.8;}
  else if(e.hold>=6*S)e.vy=Math.min(e.vy+.04,2.6);
 }
 e.x+=e.vx*pace;e.y+=e.vy*pace;
 if(e.role!=='rock')e.x=clamp(e.x,-e.width*.3,WIDTH-e.width*.7);
}
function enemyFire(s,e){
 if(e.y<0)return;
 const pressure=1+.5*(s.stage-1)/(s.stage+12);
 if(e.role==='scout'&&s.stage>=3&&s.tick-e.born===110)aimAt(s,e,4);
 if(e.role==='shooter'&&s.tick-e.lastShot>=108/pressure){aimAt(s,e,4.4);e.lastShot=s.tick;}
 else if(e.role==='interceptor'&&s.tick-e.lastShot>=90/pressure){aimAt(s,e,5,-.06);aimAt(s,e,5,.06);e.lastShot=s.tick;}
 else if(e.role==='gunship'&&e.hold>0&&s.tick-e.lastShot>=100/pressure){for(const a of [-.22,0,.22])aimAt(s,e,4.2,a);e.lastShot=s.tick;}
}
function strike(s,e,b){
 if(b.struck){if(b.struck.includes(e.id))return 'skip';b.struck.push(e.id);}
 damage(s,e,b.damage||1);s.hits++;
 return b.pierce>0?(b.pierce--,'pass'):'spent';
}
function enemyStep(s,follow,pace){
 for(let i=s.enemies.length-1;i>=0;i--){
  const e=s.enemies[i];
  if(!follow)moveEnemy(s,e,pace);
  if(e.x+e.width<-60||e.x>WIDTH+60||e.y+e.height<-120||e.y>HEIGHT){s.enemies.splice(i,1);continue;}
  if(intersects(s.player,e)){s.enemies.splice(i,1);hurt(s);if(s.status!=='active')return;continue;}
  if(!follow)enemyFire(s,e);
  for(let j=s.bullets.length-1;j>=0;j--){
   const b=s.bullets[j];
   if(!intersects(b,e))continue;
   const result=strike(s,e,b);if(result==='skip')continue;
   if(result==='spent')s.bullets.splice(j,1);
   if(e.hp<=0){s.enemies.splice(i,1);kill(s,e);break;}
   if(result==='spent')break;
  }
 }
}
function laserStep(s){
 if(!s.beam||s.tick<s.nextBeamHit)return;
 const p=s.player,half=s.beam.width/2,x0=s.beam.x-half,x1=s.beam.x+half;
 s.nextBeamHit=s.tick+Math.ceil((s.weapon.level===3?3:4)*(live(s,s.buffs.overdrive)?.5:1));
 for(let i=s.enemies.length-1;i>=0;i--){
  const e=s.enemies[i];
  if(e.x>x1||e.x+e.width<x0||e.y>p.y||e.y+e.height<0)continue;
  damage(s,e,1);s.hits++;
  if(e.hp<=0){s.enemies.splice(i,1);kill(s,e);}
 }
 const b=s.boss;if(b&&b.x<=x1&&b.x+b.width>=x0&&b.y<p.y)bossHit(s,1);
}
function missileStep(s){
 for(let i=s.missiles.length-1;i>=0;i--){
  const m=s.missiles[i];m.life--;
  let target=s.boss&&m.target===-1?s.boss:s.enemies.find(e=>e.id===m.target);
  if(!target){
   let best=Infinity;target=null;m.target=0;
   for(const e of s.enemies){if(e.y+e.height<0||e.y>m.y)continue;const d=Math.hypot(e.x+e.width/2-m.x,e.y+e.height/2-m.y);if(d<best){best=d;target=e;}}
   if(target)m.target=target.id;else if(s.boss){target=s.boss;m.target=-1;}
  }
  if(target){
   const dx=target.x+target.width/2-(m.x+m.width/2),dy=target.y+target.height/2-(m.y+m.height/2),d=Math.hypot(dx,dy)||1;
   m.vx+=dx/d*1.1;m.vy+=dy/d*1.1;
  }else m.vy-=.5;
  const v=Math.hypot(m.vx,m.vy)||1,speed=Math.min(13,4+(170-m.life)*.25);m.vx=m.vx/v*speed;m.vy=m.vy/v*speed;
  m.x+=m.vx;m.y+=m.vy;
  if(m.life<=0||m.y+m.height<-40||m.y>HEIGHT||m.x+m.width<-40||m.x>WIDTH+40){s.missiles.splice(i,1);continue;}
  if(s.boss&&!s.boss.cloaked&&intersects(m,s.boss)){s.missiles.splice(i,1);bossHit(s,3);if(s.status!=='active')return;continue;}
  for(let j=s.enemies.length-1;j>=0;j--){
   const e=s.enemies[j];if(!intersects(m,e))continue;
   s.missiles.splice(i,1);damage(s,e,3);s.hits++;
   if(e.hp<=0){s.enemies.splice(j,1);kill(s,e);}
   break;
  }
 }
}
function bossStep(s,follow){
 if(s.encounter)return sentinelStep(s,follow);
 const kind=stageAt(s.stage).boss;
 if(!kind)return;
 if(!s.boss&&follow)return;
 if(!s.boss){
  const spec=BOSSES[kind];
  const sector=Math.floor((s.stage-1)/SECTOR_SIZE);
  const strength=Math.round((spec.hp+320*Math.log2(1+sector))*(s.paired?1.45:1));
  s.boss={kind,x:WIDTH/2-spec.width/2,y:-spec.height,width:spec.width,height:spec.height,hp:strength,maxHP:strength,dx:spec.speed,lastShot:s.tick,lastVolley:s.tick,lastSpawn:s.tick,spin:0,entered:false};
 }
 const b=s.boss,spec=BOSSES[b.kind],phase=bossPhase(b);
 // Bosses glide in before they fight.
 if(!follow&&!b.entered){b.y+=2.4;if(b.y>=spec.y){b.y=spec.y;b.entered=true;b.lastShot=b.lastVolley=b.lastSpawn=s.tick;}}
 else if(!follow){
  b.dx=Math.sign(b.dx||1)*spec.speed*(1+(phase-1)*.3);b.x+=b.dx;
  if(b.kind==='warden')b.y=spec.y+Math.sin(s.tick*.03)*30;
  if(b.x<0||b.x+b.width>WIDTH){b.x=clamp(b.x,0,WIDTH-b.width);b.dx*=-1;}
  if(b.kind==='prism'){
   b.y=spec.y+45*Math.sin(s.tick*.035);
   if(s.tick-b.lastShot>=92-phase*9){
    for(let i=-phase;i<=phase;i++)aimAt(s,b,4.4,i*.22);
    b.lastShot=s.tick;
   }
  }else if(b.kind==='eclipse'){
   if(s.tick-b.lastVolley>=56-phase*7){
    b.spin+=.25;
    for(let i=0;i<8;i++){
     const a=b.spin+i*Math.PI/4;
     enemyShot(s,b,3.4*Math.cos(a),3.4*Math.sin(a));
    }
    b.lastVolley=s.tick;
   }
   if(phase>1&&s.tick-b.lastShot>=75){aimAt(s,b,5);if(phase===3)aimAt(s,b,4.5,b.dx>0?.18:-.18);b.lastShot=s.tick;}
  }else if(b.kind==='warden'){
   if(s.tick-b.lastShot>=[0,70,60,50][phase]){aimAt(s,b,5);if(phase>=2)aimAt(s,b,5,.12);b.lastShot=s.tick;}
   if(s.tick-b.lastVolley>=[0,110,85,70][phase]){
    const n=[0,10,11,12][phase];b.spin+=.35;
    for(let k=0;k<n;k++){const a=b.spin+k*Math.PI*2/n;enemyShot(s,{x:b.x,y:b.y-b.height*.3,width:b.width,height:b.height},Math.cos(a)*3.6,Math.sin(a)*3.6);}
    b.lastVolley=s.tick;
   }
  }else if(b.kind==='carrier'){
   if(s.tick-b.lastShot>=75){aimAt(s,b,4.6);b.lastShot=s.tick;}
   if(s.tick-b.lastSpawn>=[0,100,85,75][phase]){
    const count=[0,2,2,3][phase];
    for(let k=0;k<count;k++)enemy(s,'enemyBlack1.png',2,'drone',b.x+b.width*(k+1)/(count+1)-21,b.y+b.height*.7,42,(k-(count-1)/2)*1.6,1.4);
    b.lastSpawn=s.tick;
   }
   if(phase===3&&s.tick-b.lastVolley>=80){for(const a of [-.5,-.25,0,.25,.5])aimAt(s,b,4.2,a);b.lastVolley=s.tick;}
  }else{
   if(s.tick-b.lastShot>=[0,70,60,52][phase]){aimAt(s,b,4.6);b.lastShot=s.tick;}
   if(phase>=2&&s.tick-b.lastVolley>=(phase===2?90:70)){
    for(const a of phase===2?[-.28,0,.28]:[-.5,-.25,0,.25,.5])aimAt(s,b,4.2,a);
    b.lastVolley=s.tick;
   }
  }
 }
 for(let i=s.bullets.length-1;i>=0;i--){
  const shot=s.bullets[i];
  if(!intersects(shot,b))continue;
  if(shot.struck?.includes(-1))continue;
  if(shot.struck&&shot.pierce>0){shot.struck.push(-1);shot.pierce--;}else s.bullets.splice(i,1);
  bossHit(s,shot.damage||1);
  if(s.status!=='active'||!s.boss)return;
 }
}
function nova(s){
 s.novaSeq++;s.enemyBullets.length=0;
 for(let i=s.enemies.length-1;i>=0;i--){
  const e=s.enemies[i];if(e.y+e.height<0)continue;
  damage(s,e,6);if(e.hp<=0){s.enemies.splice(i,1);kill(s,e);}
 }
 if(s.boss)bossHit(s,25);
}
function grant(s,kind){
 const p=s.player;let level=1;
 if(kind==='spread'||kind==='laser'||kind==='plasma'){
  const w=s.weapon;
  if(w.kind===kind&&live(s,w.until))w.level=Math.min(3,w.level+1);else{w.kind=kind;w.level=1;}
  w.until=s.tick+DURATIONS[kind];level=w.level;
  if(kind==='spread')s.ammo=Math.min(s.maxAmmo,s.ammo+100);
 }else if(kind==='missiles'){
  s.missileLevel=live(s,s.buffs.missiles)?Math.min(3,s.missileLevel+1):1;s.buffs.missiles=s.tick+DURATIONS.missiles;level=s.missileLevel;
 }else if(kind==='overdrive'||kind==='magnet'){s.buffs[kind]=s.tick+DURATIONS[kind];}
 else if(kind==='shield'){s.buffs.shield=s.tick+DURATIONS.shield;s.shieldHits=2;}
 else if(kind==='nova')nova(s);
 else if(kind==='time'){s.remaining=Math.min(CLOCK.cap,s.remaining+CLOCK.core);}
 else if(kind==='ammo')s.ammo=Math.min(s.maxAmmo,s.ammo+Math.max(200,Math.ceil(s.maxAmmo*.55)));
 else if(kind==='repair'){
  if(s.tick<(s.nextPatch||0))return;
  p.hp=Math.min(p.maxHP,p.hp+Math.max(2,Math.round(p.maxHP*(s.color==='purple'?.15:.1))));
  s.nextPatch=s.tick+20*S;
 }
 s.pickup={kind,level,seq:++s.pickupSeq};
}
function supplyStep(s){
 if((s.color==='orange'||s.color==='purple')&&s.tick%S===0)s.ammo=Math.min(s.maxAmmo,s.ammo+3);
 if(s.ammo<=s.maxAmmo*.4&&s.tick>=s.nextSupply){
  dropPowerup(s,'ammo',s.player.x+s.player.width/2,Math.max(0,s.player.y-175));
  s.nextSupply=s.tick+5*S;
 }
 if(!s.ammo&&s.tick%S===0)s.ammo=12;
 if((!s.encounter||s.encounter.phase==='wave')&&s.tick>=s.nextDrop){dropPowerup(s,chooseDrop(s),range(s,40,WIDTH-40),-30);s.nextDrop=time(s,9,15);}
 if(s.tick>=s.nextTime&&s.timeSpawns<CLOCK.cores){dropPowerup(s,'time',range(s,40,WIDTH-40),-30);s.timeSpawns++;s.nextTime=time(s,18,30);}
 const p=s.player,magnet=live(s,s.buffs.magnet),pcx=p.x+p.width/2,pcy=p.y+p.height/2;
 for(let i=s.powerups.length-1;i>=0;i--){
  const u=s.powerups[i];
  if(magnet||u.kind==='ammo'){const dx=pcx-(u.x+u.width/2),dy=pcy-(u.y+u.height/2),d=Math.hypot(dx,dy);if(d<(u.kind==='ammo'?340:260)&&d>0){u.x+=dx/d*6;u.y+=dy/d*6;}else u.y+=u.vy;}else u.y+=u.vy;
  if(intersects(p,u)){s.powerups.splice(i,1);grant(s,u.kind);if(s.status!=='active')return;}
  else if(u.y>HEIGHT)s.powerups.splice(i,1);
 }
 const reach={x:p.x-14,y:p.y-14,width:p.width+28,height:p.height+28};
 for(let i=s.shards.length-1;i>=0;i--){
  const c=s.shards[i];
  const dx=pcx-(c.x+c.width/2),dy=pcy-(c.y+c.height/2),d=Math.hypot(dx,dy);
  if(d>0&&(magnet||d<(PERKS[s.color]?200:130))){const pull=magnet?11:7;c.vx=dx/d*pull;c.vy=dy/d*pull;}
  else{c.vy=Math.min(c.vy+.06,2.2);c.vx*=.98;}
  c.x+=c.vx;c.y+=c.vy;
  if(c.x<0||c.x>WIDTH-c.width)c.vx*=-1;
  if(intersects(reach,c)){s.shards.splice(i,1);s.loot+=c.value;s.shardSeq++;}
  else if(c.y>HEIGHT)s.shards.splice(i,1);
 }
}
// A shield that ran out on time starts the same cooldown as one that was broken.
function shieldLapse(s){
 if(live(s,s.buffs.shield))return;
 if(s.shieldHits>0)s.shieldReady=s.buffs.shield+SHIELD_COOLDOWN;
 s.shieldHits=0;
}
function expire(s){
 if(s.weapon.kind!=='blaster'&&!live(s,s.weapon.until)){s.weapon.kind='blaster';s.weapon.level=1;s.weapon.until=0;}
 if(!live(s,s.buffs.shield))shieldLapse(s);
 if(!live(s,s.buffs.missiles))s.missileLevel=0;
}
// Legacy cargo keeps its existing timeout policy. Only the new physical
// boss pickups require a successful extraction. Never debit banked shards.
function timeExpired(s){
 s.status='timeout';
 if(s.bossCargo){
  s.lootLost=Math.min(s.loot,s.bossCargo);s.loot-=s.lootLost;s.bossCargo=0;
 }
}
export function stepSimulation(s,rawInput,follow=false,pace=s.chrono ? .72 : 1){
 const input=parseInput(rawInput);if(!input)throw Error('Invalid input');
 if(s.version!==RULES_VERSION)throw Error('Rules version mismatch');
 if(s.status!=='active')return s;
 s.tick++;
 if(s.collapse){
  s.remaining=Math.max(0,s.remaining-5)
  const c=s.collapse,p=s.player
  p.x+=(c.x-p.width/2-p.x)*.19;p.y+=(c.y-p.height/2-p.y)*.19
  if(s.tick-c.start>=32){s.status='death';s.lootLost=s.loot;delete s.chrono}
  return s
 }
 const hold=s.encounter&&['intro','recovery','choice'].includes(s.encounter.phase);
 if(!hold&&(!s.chrono||s.tick%5!==0))s.remaining--;
 if(s.remaining<=0||s.tick>=MAX_TICKS){s.remaining=Math.max(0,s.remaining);timeExpired(s);return s;}
 collectBossDrop(s);
 // Hull condition persists separately from recoverable pilot HP. Only
 // active flight wears the hull. Menus, landings and races freeze this clock.
 if(!hold){
  s.combatTicks=(s.combatTicks||0)+1;
  if(s.combatTicks%(60*S)===0)s.wear=Math.min(s.player.maxHP-1,(s.wear||0)+1);
 }
 if(s.player.hp<s.player.maxHP&&s.tick>=s.player.regenAt){
  s.player.hp=Math.min(s.player.maxHP,s.player.hp+1);
  s.player.regenAt=s.tick+2*S;
 }
 // A shield that ran out on time starts its cooldown before a charge may answer.
 shieldLapse(s);
 // An old client's button is an early trigger under the same cooldown.
 if(input.use==='charger'&&chargeReady(s))spendCharge(s,false);
 else autoShield(s);
 if(input.use==='immune'&&s.immune>0&&s.tick>=s.invincible){
  s.immune--;s.invincible=s.tick+8*S;
 }
 // A paid or salvaged charge bypasses both the regular gate and the hold.
 if(s.encounter?.phase==='choice'&&extractionOpen(s)&&!s.paired&&input.use==='continue'&&s.extract===null)s.encounter.until=s.tick;
 if(extractionOpen(s)&&input.use==='warp'&&s.warp>0){s.warp--;leaveOrbit(s);s.status='extracted';return s;}
 if(extractionOpen(s)&&s.loot>=SHARD_GATE&&s.tick>=EXTRACT_UNLOCK&&s.extract===null){
  if(input.extract)s.extract=s.tick;
 }
 const p=s.player;
 // A target is a steering command, never a claimed position. Each axis is still speed-limited.
 // A held fingertip must not silently cancel gravity every tick. Dragging
 // overrides drift, then a stationary ship is pulled off its aim point again.
 const t=input.target;
 if(!t||!s.aim||Math.hypot(t.x-s.aim.x,t.y-s.aim.y)>3)s.aim=t?{...t,at:s.tick}:null;
 const drifting=t&&s.tick-s.aim.at>12&&gravityCore(s)&&!gravityCore(s).warning;
 const dx=t?(drifting?0:clamp(t.x-p.width/2-p.x,-10,10)):input.dx*10;
 const dy=t?(drifting?0:clamp(t.y-p.height/2-p.y,-10,10)):input.dy*10;
 p.x=clamp(p.x+dx,0,WIDTH-p.width);p.y=clamp(p.y+dy,0,HEIGHT-p.height-FLOOR);
 expire(s);
 if(s.encounter?.wormholeUntil){
  const e=s.encounter;
  if(!wormholeOpen(s)){
   delete e.wormholeUntil;delete e.contactUntil;
  }else{
   const g=wormholeGate(s);
   if(!g.opening&&Math.hypot(p.x+p.width/2-g.x,p.y+p.height/2-g.y)<=g.radius)e.contactUntil=s.tick+15;
  }
 }
 if(s.encounter&&['intro','recovery','choice'].includes(s.encounter.phase)){
  s.beam=null;
  if(s.extract!==null&&s.tick-s.extract>=EXTRACT_TICKS){leaveOrbit(s);s.status='extracted';}
  if(!s.paired)resolveEncounter([s],0);
  return s;
 }
 shoot(s,input);launchMissiles(s,input);
 for(let i=s.bullets.length-1;i>=0;i--){const b=s.bullets[i];b.x+=b.vx;b.y+=b.vy;if(b.y+b.height<0||b.x+b.width<0||b.x>WIDTH)s.bullets.splice(i,1);}
 if(!follow&&(!s.encounter||s.encounter.phase==='wave')&&s.tick>=s.nextSpawn){spawnEnemy(s);s.nextSpawn=s.tick+stageAt(s.stage).spawn;}
 enemyStep(s,follow,pace);if(s.status!=='active')return s;
 laserStep(s);if(s.status!=='active')return s;
 missileStep(s);if(s.status!=='active')return s;
 const stage=stageAt(s.stage);
 if(!s.encounter&&!s.paired&&!stage.boss&&s.score-s.stageStart>=stage.quota){
  s.clear={kind:'stage',name:stage.name,seq:++s.clearSeq};
  s.remaining=Math.min(CLOCK.cap,s.remaining+CLOCK.quota);advance(s);
 }
 bossStep(s,follow);if(s.status!=='active')return s;
 if(!s.encounter||s.encounter.phase==='wave')gravity(s);if(s.status!=='active')return s;
 for(let i=s.enemyBullets.length-1;i>=0;i--){
  const b=s.enemyBullets[i];if(!follow){b.x+=b.vx*pace;b.y+=b.vy*pace;}
  if(b.until<=s.tick){s.enemyBullets.splice(i,1);continue;}
  if(intersects(p,b)){s.enemyBullets.splice(i,1);hurt(s);if(s.status!=='active')return s;}
  else if(b.x+b.width<0||b.x>WIDTH||b.y+b.height<0||b.y>HEIGHT)s.enemyBullets.splice(i,1);
 }
 supplyStep(s);if(s.status!=='active')return s;
 if(s.encounter&&!s.paired)resolveEncounter([s],s.score-s.stageStart);
 if(s.extract!==null&&s.tick-s.extract>=EXTRACT_TICKS){leaveOrbit(s);s.status='extracted';}
 return s;
}
// Shards are kept by extraction, a final victory or riding out the clock, and lost on death.
export function rewardPoints(s){
 if(s.status==='death')return s.score+(s.bonus||0);
 if(['extracted','completed','timeout'].includes(s.status))return s.score+s.loot+(s.bonus||0);
 return 0;
}
export const TERMINAL=Object.freeze(['death','timeout','completed','extracted']);
export function publicState(s){
 // Explicit allowlist; never expose seed, timers for future spawns, or mutable state references.
 const rect=e=>({x:e.x,y:e.y,width:e.width,height:e.height});
 const moving=(e,vx=0,vy=0)=>({...rect(e),...(Number.isSafeInteger(e.id)?{id:e.id}:{}),vx,vy});
 const left=until=>until>s.tick?Math.ceil((until-s.tick)/S):0;
 const stage=stageAt(s.stage),quota=s.encounter?quotaFor(s):stage.quota;
 const field=singularityField(s);
 const battle=s.encounter&&s.encounter.phase!=='wave';
 const copy=v=>v?structuredClone(v):null;
 return {...(s.encounter?{encounter:{...s.encounter,quota}}:{}),warpReady:extractionOpen(s),wear:s.wear||0,chargers:s.chargers||0,shieldReady:s.shieldReady||0,...(s.shieldUp?{shieldUp:{...s.shieldUp}}:{}),...(wormholeOpen(s)?{gate:wormholeGate(s)}:{}),power:s.stats.power,gear:s.gear,color:s.color,level:s.level,immune:s.immune,warp:s.warp,immuneSeconds:left(s.invincible),bonus:s.bonus,version:s.version,tick:s.tick,stage:s.stage,stageName:stage.name,core:battle?null:gravityCore(s),hazard:battle?null:stage.hazard||null,quota:quota&&!battle?{done:Math.min(quota,s.teamProgress??(s.score-s.stageStart)),of:quota}:null,
  ...(s.chrono&&s.status!=='death'?{chrono:true}:{}),
  ...(field?{drain:(s.chrono ? .8 : 1)+field.extra/100}:{}),
  ...(s.collapse?{collapse:(s.tick-s.collapse.start+1)/33}:{}),
  score:s.score,ammo:s.ammo,maxAmmo:s.maxAmmo,rarity:s.rarity,seconds:Math.ceil(s.remaining/S),status:s.status,
  loot:s.loot,lootLost:s.lootLost,kills:s.kills,shots:s.shots,hits:s.hits,bossesDown:s.bossesDown,
  player:{...rect(s.player),hp:s.player.hp,maxHP:s.player.maxHP,vx:s.player.vx,vy:s.player.vy,hurt:s.tick<s.player.hurtUntil},
  weapon:{kind:s.weapon.kind,level:s.weapon.level,seconds:s.weapon.kind==='blaster'?0:left(s.weapon.until)},
  buffs:{shield:left(s.buffs.shield),magnet:left(s.buffs.magnet),overdrive:left(s.buffs.overdrive),missiles:left(s.buffs.missiles)},shieldHits:s.shieldHits,missileLevel:s.missileLevel,
  bullets:s.bullets.map(e=>({...moving(e,e.vx,e.vy),kind:e.kind,level:e.level})),missiles:s.missiles.map(e=>moving(e,e.vx,e.vy)),
  enemies:s.enemies.map(e=>({...moving(e,e.vx,e.vy),asset:e.asset,hp:e.hp,role:e.role,rogue:e.rogue,...(e.blink?{blink:true}:{})})),
  enemyBullets:s.enemyBullets.map(e=>e.kind?{...moving(e,e.vx,e.vy),kind:e.kind,...(e.until?{until:e.until}:{})}:moving(e,e.vx,e.vy)),shards:s.shards.map(e=>({...moving(e,e.vx,e.vy),value:e.value})),
  ...(s.bossShard&&s.tick>=s.bossShard.reveal?{sheetShard:moving(s.bossShard,s.bossShard.vx,s.bossShard.vy)}:{}),
  ...(s.sheetPickup?{sheetPickup:s.sheetPickup}:{}),
  boss:s.boss?{...rect(s.boss),kind:s.boss.kind,name:(SENTINELS[s.boss.kind]||BOSSES[s.boss.kind]).name,
   ...(s.encounter?{major:s.boss.major,nodes:s.boss.nodes.map(n=>({...n})),segments:s.boss.segments.map(v=>({...v})),
    pulse:s.boss.pulse,echo:!!s.boss.echoAt,guarded:guarded(s.boss),open:exposed(s,s.boss),warning:copy(s.boss.warning),
    openUntil:s.boss.openUntil,stagger:copy(s.boss.stagger),staggered:!!s.boss.stagger&&s.tick<s.boss.stagger.until,enrageAt:s.boss.enrageAt,enraged:s.tick>=s.boss.enrageAt,
    cloaked:!!s.boss.cloaked,decoys:copy(s.boss.decoys),rings:copy(s.boss.rings),hazards:copy(s.boss.hazards),rifts:copy(s.boss.rifts),zone:copy(s.boss.zone),
    dark:copy(s.boss.dark),act:copy(s.boss.act),repair:copy(s.boss.repair)}:{}),art:bossArt(s.boss),hp:s.boss.hp,maxHP:s.boss.maxHP,phase:bossPhase(s.boss)}:null,
  powerups:s.powerups.map(u=>({...moving(u,0,u.vy),kind:u.kind})),beam:s.beam?{...s.beam}:null,
  extract:s.extract===null?null:{progress:Math.min(1,(s.tick-s.extract)/EXTRACT_TICKS),seconds:Math.max(0,(EXTRACT_TICKS-(s.tick-s.extract))/S)},extractReady:extractionOpen(s)&&s.tick>=EXTRACT_UNLOCK&&s.loot>=SHARD_GATE,
  pickup:s.pickup?{...s.pickup}:null,clear:s.clear?{...s.clear}:null,novaSeq:s.novaSeq,shardSeq:s.shardSeq,upgraded:s.weapon.kind!=='blaster'};
}

// A wing has one world clock. Alternate the lead for aiming and collision priority.
// Inventory, pickups, projectiles, damage and receipts belong to individual pilots.
function copyWorld(from,to){
 for(const key of ['enemies','enemyBullets','boss','nextSpawn','nextEntityId'])to[key]=from[key];
}
function creditWingBoss(winner,other){
 if(other.status!=='active')return;
 other.bossesDown++;
 other.clear={...winner.clear,seq:++other.clearSeq};
 const prize=other.clear.prize;
 if(prize==='bonus')other.bonus+=75;else other[prize]++;
 other.loot+=BOSSES[stageAt(other.stage).boss].bonus;
 advance(other);
}
export function stepWing(a,b,first,second){
 if(a.touring&&b.touring&&a.encounter?.phase==='choice'&&extractionOpen(a)&&
    (first.use==='continue'||second.use==='continue')&&a.extract===null&&b.extract===null){
  leaveOrbit(a);leaveOrbit(b)
 }
 if(a.tick%2){[a,b]=[b,a];[first,second]=[second,first];}
 const stage=a.stage,previous=a.teamProgress||0,total=a.score+b.score;
 a.paired=b.paired=true;
 // Shared projectiles must move the same distance regardless of which pilot
 // delivered the first packet. Only the equipped hull receives the clock bonus.
 const pace=(a.chrono||b.chrono) ? .72 : 1;
 stepSimulation(a,first,false,pace);
 copyWorld(a,b);
 stepSimulation(b,second,true,pace);
 copyWorld(b,a);
 if(a.touring&&b.touring&&wormholeOpen(a)!==wormholeOpen(b)){
  for(const s of [a,b])if(wormholeOpen(s))endRace(s,false)
 }
 let progress=previous+a.score+b.score-total;
 if(a.encounter){
  resolveEncounter([a,b],progress);
  if(a.encounter.phase!=='wave'||b.encounter.phase!=='wave')progress=0;
 }else if(a.stage!==stage||b.stage!==stage){
  if(a.stage!==stage)creditWingBoss(a,b);else creditWingBoss(b,a);
  progress=0;
 }else if(!stageAt(stage).boss&&progress>=stageAt(stage).quota){
  for(const s of [a,b])if(s.status==='active'){
   s.clear={kind:'stage',name:stageAt(stage).name,seq:++s.clearSeq};
   s.remaining=Math.min(CLOCK.cap,s.remaining+CLOCK.quota);advance(s);
  }
  progress=0;
 }
 a.teamProgress=b.teamProgress=progress;
}
export function continueAlone(s){
 if(!s.paired)return;
 s.stageStart=s.score-(s.teamProgress||0);
 delete s.teamProgress;delete s.paired;
}
