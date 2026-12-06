import {shipLoadout} from './abyss-loadout.js';
// Server-only deterministic version of the original six-stage Abyss campaign.
// The client must never receive RNG state or supply score, health, collisions or tick count.
export const RULES_VERSION='abyss-fixed-step-v5';
export const TICK_HZ=60;
export const WIDTH=720,HEIGHT=1000;
export const MAX_TICKS=45*60*TICK_HZ;
const PLAYER_SIZE=80;
const MAX_ENTITIES=1024;
const stages=[
 [['meteorBrown_small2.png',2],['meteorBrown_big2.png',4]],
 [['meteorGrey_med2.png',3],['meteorGrey_small2.png',3],['meteorGrey_big1.png',4]],
 [['meteorBrown_med3.png',4],['meteorBrown_big2.png',4]],
 [['enemyGreen2.png',4],['enemyBlack3.png',4]],
 [['rogue-optimized.gif',6],['enemyBlack4.png',4]],
 [['rogue-optimized.gif',6]]
];
const shooters=new Set(['enemyGreen2.png','enemyBlack3.png','enemyBlack4.png']);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const intersects=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
export const NEUTRAL_INPUT=Object.freeze({dx:0,dy:0,fire:false});
export function parseInput(input){
 if(!input||Array.isArray(input)||typeof input!=='object'||![3,4].includes(Object.keys(input).length)||
 ![-1,0,1].includes(input.dx)||![-1,0,1].includes(input.dy)||typeof input.fire!=='boolean')return null;
 const keys=Object.keys(input);
 if(keys.some(k=>!['dx','dy','fire','target'].includes(k)))return null;
 if(keys.length===4){const t=input.target;if(!t||typeof t!=='object'||Array.isArray(t)||Object.keys(t).length!==2||!Number.isFinite(t.x)||!Number.isFinite(t.y)||t.x<0||t.x>WIDTH||t.y<0||t.y>HEIGHT||input.dx!==0||input.dy!==0)return null;return {dx:0,dy:0,fire:input.fire,target:{x:t.x,y:t.y}};}
 return {dx:input.dx,dy:input.dy,fire:input.fire};
}
function random(s){
 let n=s.rng>>>0;n^=n<<13;n^=n>>>17;n^=n<<5;s.rng=n>>>0;
 return s.rng/4294967296;
}
const range=(s,min,max)=>min+random(s)*(max-min);
const time=(s,min,max)=>s.tick+Math.floor(range(s,min,max)*TICK_HZ);
export function createSimulation(seed,color='blue'){
 if(!Number.isInteger(seed)||seed<1||seed>0xffffffff)throw Error('Invalid server seed');
 const loadout=shipLoadout(color);
 const s={version:RULES_VERSION,rng:seed>>>0,tick:0,nextEntityId:1,stage:1,score:0,ammo:loadout.ammo,maxAmmo:loadout.ammo,rarity:loadout.rarity,remaining:100*TICK_HZ,status:'active',
 player:{x:(WIDTH-PLAYER_SIZE)/2,y:HEIGHT-PLAYER_SIZE-40,width:PLAYER_SIZE,height:PLAYER_SIZE,hp:loadout.armor,maxHP:loadout.armor,vx:0,vy:0,burnSince:null},
 bullets:[],enemies:[],enemyBullets:[],boss:null,upgradedUntil:0,nextFire:0,nextSpawn:TICK_HZ,timeSpawns:0,powerups:[]};
 s.powerups=[newPowerup(s,'ammo',10,20),newPowerup(s,'time',20,35)];
 return s;
}
function newPowerup(s,kind,min,max){return {id:s.nextEntityId++,kind,active:false,spawn:time(s,min,max),x:0,y:-50,width:32,height:32};}
function append(s,list,item){if(list.length<MAX_ENTITIES)list.push({...item,id:s.nextEntityId++});}
function spawnEnemy(s){
 const set=stages[s.stage-1], [asset,baseHp]=set[Math.floor(random(s)*set.length)];
 let size=range(s,30,70),x=range(s,0,WIDTH-size),y=-size,vx=0,vy=range(s,1,4),rogue=false;
 if(s.stage>=3&&random(s)<.1){
  rogue=true;size*=1.5;
  const corner=Math.floor(random(s)*4);
  x=corner%2?WIDTH-size:0;y=corner>=2?HEIGHT-size:0;
  vx=corner%2?-2.5:2.5;vy=corner>=2?-2.5:2.5;
 }
 append(s,s.enemies,{asset:rogue?'rogue-optimized.gif':asset,baseHp,hp:baseHp+s.stage-1,x,y,width:size,height:size,vx,vy,rogue,lastShot:s.tick});
}
function fragment(s,e){
 if(e.rogue||!['meteorGrey_big1.png','meteorBrown_big2.png'].includes(e.asset))return;
 for(let i=0;i<3;i++){const a=range(s,0,2*Math.PI),v=range(s,1,3);
  append(s,s.enemies,{asset:e.asset.includes('Grey')?'meteorGrey_tiny1.png':'meteorBrown_tiny1.png',baseHp:1,hp:1,x:e.x,y:e.y,width:25,height:25,vx:Math.cos(a)*v,vy:Math.sin(a)*v,rogue:false,lastShot:s.tick});
 }
}
function damage(s){s.player.hp=Math.max(0,s.player.hp-1);if(s.player.hp===0)s.status='death';}
function gravity(s){
 const p=s.player,dx=WIDTH/2-(p.x+p.width/2),dy=HEIGHT/2-(p.y+p.height/2),dist=Math.hypot(dx,dy);
 let burning=false,rate=TICK_HZ;
 if(s.stage===3||s.stage===6){
  if(dist>0){const pull=Math.min((s.stage===6?.00045:.00025)*dist,.5);p.vx=clamp((p.vx+dx/dist*pull)*.9,-3,3);p.vy=clamp((p.vy+dy/dist*pull)*.9,-3,3);}
  p.x+=p.vx;p.y+=p.vy;burning=dist<(s.stage===6?160:140);
 }else if(s.stage===4){
  p.vx=Math.min((p.vx+Math.min(.035*Math.abs(WIDTH-(p.x+p.width/2)),1)*.012)*.96,1.2);
  p.x+=p.vx;if(p.x>WIDTH-p.width)p.vx=0;
  burning=p.x+p.width/2>=WIDTH*.82;rate=3*TICK_HZ;
 }else{p.vx=p.vy=0;}
 if(burning){if(p.burnSince===null)p.burnSince=s.tick;if(s.tick-p.burnSince>=rate){damage(s);p.burnSince=s.tick;}}else p.burnSince=null;
 p.x=clamp(p.x,0,WIDTH-p.width);p.y=clamp(p.y,0,HEIGHT-p.height-28);
}
function shoot(s,input){
 if(!input.fire||s.tick<s.nextFire||s.ammo<=0)return;
 const p=s.player,upgraded=s.tick<s.upgradedUntil;
 // Bounded automatic firing, one volley per six ticks; two actual projectiles consume three ammo as in legacy game.
 const offsets=upgraded?[-15,15]:[-5],cost=upgraded?3:1;
 if(s.ammo<cost)return;
 for(const offset of offsets)append(s,s.bullets,{x:p.x+p.width/2+offset,y:p.y,width:10,height:20});
 s.ammo-=cost;s.nextFire=s.tick+6;
}
function enemyFire(s,e){
 const p=s.player,dx=p.x+p.width/2-(e.x+e.width/2),dy=p.y+p.height/2-(e.y+e.height),dist=Math.hypot(dx,dy);
 if(!dist)return;
 append(s,s.enemyBullets,{x:e.x+e.width/2-4,y:e.y+e.height,width:8,height:16,vx:dx/dist*4,vy:dy/dist*4});
}
function enemyStep(s){
 for(let i=s.enemies.length-1;i>=0;i--){
  const e=s.enemies[i];e.x+=e.vx;e.y+=e.vy;
  if(e.x+e.width<0||e.x>WIDTH||e.y+e.height<0||e.y>HEIGHT){s.enemies.splice(i,1);continue;}
  if(intersects(s.player,e)){s.enemies.splice(i,1);damage(s);if(s.status!=='active')return;continue;}
  if(s.stage>=4&&shooters.has(e.asset)&&s.tick-e.lastShot>=120){enemyFire(s,e);e.lastShot=s.tick;}
  for(let j=s.bullets.length-1;j>=0;j--){
   if(!intersects(s.bullets[j],e))continue;
   s.bullets.splice(j,1);e.hp--;
   if(e.hp<=0){s.enemies.splice(i,1);s.score+=e.rogue?15:e.baseHp>3?10:e.baseHp>2?5:2;fragment(s,e);}
   break;
  }
 }
}
function bossStep(s){
 if(s.stage!==6)return;
 if(!s.boss)s.boss={x:WIDTH/2-100,y:50,width:200,height:120,hp:300,dx:2,lastShot:s.tick};
 const b=s.boss;b.x+=b.dx;
 if(b.x<0||b.x+b.width>WIDTH){b.x=clamp(b.x,0,WIDTH-b.width);b.dx*=-1;}
 if(s.tick-b.lastShot>=60){enemyFire(s,b);b.lastShot=s.tick;}
 for(let i=s.bullets.length-1;i>=0;i--){
  if(!intersects(s.bullets[i],b))continue;
  s.bullets.splice(i,1);b.hp--;s.score++;
  if(b.hp<=0){s.status='completed';return;}
 }
}
function powerupStep(s){
 for(let i=0;i<s.powerups.length;i++){
  const u=s.powerups[i];
  if(!u.active&&s.tick>=u.spawn&&(u.kind!=='time'||s.timeSpawns<3)){
   u.active=true;u.x=range(s,0,WIDTH-u.width);u.y=-50;
   if(u.kind==='time')s.timeSpawns++;
  }
  if(!u.active)continue;
  u.y+=u.kind==='ammo'?2:4;
  if(intersects(s.player,u)){
   if(u.kind==='ammo'){s.ammo=Math.min(s.maxAmmo,s.ammo+200);s.upgradedUntil=s.tick+600;}
   else{s.remaining=Math.min(999*TICK_HZ,s.remaining+25*TICK_HZ);s.player.hp=Math.min(s.player.maxHP,s.player.hp+4);}
   s.powerups[i]=newPowerup(s,u.kind,10,20);
  }else if(u.y>HEIGHT)s.powerups[i]=newPowerup(s,u.kind,10,20);
 }
}
export function stepSimulation(s,rawInput){
 const input=parseInput(rawInput);if(!input)throw Error('Invalid input');
 if(s.version!==RULES_VERSION)throw Error('Rules version mismatch');
 if(s.status!=='active')return s;
 s.tick++;s.remaining--;
 if(s.remaining<=0||s.tick>=MAX_TICKS){s.remaining=Math.max(0,s.remaining);s.status='timeout';return s;}
 const p=s.player;
 // A target is a steering command, never a claimed position. Each axis is still server speed-limited.
 const dx=input.target?clamp(input.target.x-p.width/2-p.x,-10,10):input.dx*10;
 const dy=input.target?clamp(input.target.y-p.height/2-p.y,-10,10):input.dy*10;
 p.x=clamp(p.x+dx,0,WIDTH-p.width);p.y=clamp(p.y+dy,0,HEIGHT-p.height-28);
 shoot(s,input);
 for(let i=s.bullets.length-1;i>=0;i--){const b=s.bullets[i];b.y-=8;if(b.y+b.height<0)s.bullets.splice(i,1);}
 if(s.tick>=s.nextSpawn){spawnEnemy(s);s.nextSpawn=s.tick+60;}
 enemyStep(s);if(s.status!=='active')return s;
 if(s.stage<6&&s.score>=s.stage*100){s.stage++;s.timeSpawns=0;const u=s.powerups.find(p=>p.kind==='time');if(!u.active)u.spawn=time(s,10,15);}
 bossStep(s);if(s.status!=='active')return s;
 gravity(s);if(s.status!=='active')return s;
 for(let i=s.enemyBullets.length-1;i>=0;i--){
  const b=s.enemyBullets[i];b.x+=b.vx;b.y+=b.vy;
  if(intersects(p,b)){s.enemyBullets.splice(i,1);damage(s);if(s.status!=='active')return s;}
  else if(b.x+b.width<0||b.x>WIDTH||b.y+b.height<0||b.y>HEIGHT)s.enemyBullets.splice(i,1);
 }
 powerupStep(s);return s;
}
export function publicState(s){
 // Explicit allowlist; never expose seed, timers for future spawns, or mutable state references.
 const rect=e=>({x:e.x,y:e.y,width:e.width,height:e.height});
 const moving=(e,vx=0,vy=0)=>({...rect(e),...(Number.isSafeInteger(e.id)?{id:e.id}:{}),vx,vy});
 return {version:s.version,tick:s.tick,stage:s.stage,score:s.score,ammo:s.ammo,maxAmmo:s.maxAmmo,rarity:s.rarity,seconds:Math.ceil(s.remaining/TICK_HZ),status:s.status,
  player:{...rect(s.player),hp:s.player.hp,maxHP:s.player.maxHP},bullets:s.bullets.map(e=>moving(e,0,-8)),enemies:s.enemies.map(e=>({...moving(e,e.vx,e.vy),asset:e.asset,hp:e.hp})),
  enemyBullets:s.enemyBullets.map(e=>moving(e,e.vx,e.vy)),boss:s.boss?{...rect(s.boss),hp:s.boss.hp}:null,
  powerups:s.powerups.filter(u=>u.active).map(u=>({...moving(u,0,u.kind==='ammo'?2:4),kind:u.kind})),upgraded:s.tick<s.upgradedUntil};
}
