// Scripted flight pilots for the boss rules (directive V2.0, D-4). They read the same
// state a player sees (warnings, marked columns, rings, hazards, bullets) and answer
// through the public step function only. The same file is kept in SheeT/tests as
// flight-pilots.mjs; pass the simulation module in, so it runs against either copy.
//   a  reads the fight: dodges, lines up, and fires only when the shot will land in an
//      exposed window, or on a part or a drone that is in its line of fire
//   b  holds fire and never moves
//   c  holds fire and only dodges: it never lines up on the boss or a part
//   d  (for the record, not a requirement) flies like a and holds fire throughout
const W=720,H=1280,PW=84,PH=84,SPEED=10,HORIZON=28;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function makePilots(S){
 const hit=(px,py,q,k,pad)=>{
  const bx=q.x+(q.vx||0)*k,by=q.y+(q.vy||0)*k;
  return bx<px+PW+pad&&bx+q.width>px-pad&&by<py+PH+pad&&by+q.height>py-pad;
 };
 // Where a shot fired straight up from column x arrives, after the Leviathan's rifts.
 function column(s,x,fromY){
  const b=s.boss;
  if(b?.zone&&fromY>b.zone.y){
   // The void zone swings on a fixed period: lead it by the shot's flight to it.
   const z=S.SENTINEL_SHEETS.void.zone,at=s.tick+(fromY-z.y-z.height)/11;
   const zx=b.x+b.width/2-z.width/2+z.swing*Math.sin(at*z.rate);
   if(x>zx-10&&x<zx+z.width+10)return null;
  }
  if(b?.rifts)for(const [k,r] of b.rifts.entries())if(Math.abs(x-r.x)<r.radius-4&&fromY>r.y)return x+b.rifts[1-k].x-r.x;
  return x;
 }
 const over=(x,t,pad=-8)=>x!==null&&x>t.x-pad&&x<t.x+t.width+pad;
 const guarded=b=>b.kind==='void'&&b.attackIndex%2===1&&b.guardBroken!==b.attackIndex;
 const openNow=(s,b=s.boss)=>!guarded(b)&&!b.cloaked&&(s.tick<b.openUntil||b.kind==='void');
 // Where the boss will be k ticks from now: it crosses to its station during a warning.
 function later(s,k){
  const b=s.boss,w=b.warning,sheet=S.SENTINEL_SHEETS[b.kind];
  if(!w||b.kind==='rift'||w.mode==='dash'||w.sub||w.mode==='decoy'&&w.pulse<2||!(sheet.strafe||!w.fired))return b;
  const station=w.mode==='feint'&&w.feint===1&&s.tick+k>=w.at?-b.station:b.station;
  const to=clamp(W/2+station*180-b.width/2,22,W-b.width-22),step=S.SENTINELS[b.kind].speed*(1+.14*(b.phaseSeen-1));
  return {x:b.x+clamp(to-b.x,-step*k,step*k),width:b.width,y:b.y,height:b.height};
 }
 // The tick the current attack ends, as the sheet states it: a window opens then (or a guard changes).
 function endsAt(s){
  const b=s.boss,w=b.warning,sheet=S.SENTINEL_SHEETS[b.kind];
  if(b.act)return b.act.end;
  if(!w||w.sub)return null;
  if(w.tailed)return w.at;
  let at=w.at+(w.pulses-1-w.pulse)*w.every+(w.tail||0);
  if(w.mode==='feint'&&w.feint===1)at+=40;
  if(w.mode==='decoy'&&w.pulse<2)at=w.at+(1-w.pulse)*w.every+sheet.decoy.warning;
  if(w.mode==='dash')at+=sheet.dash.ticks;
  if(w.mode==='molten')at+=sheet.molten.ticks;
  if(w.mode==='collapse')at+=sheet.collapse.ticks;
  if(w.mode==='eclipse')at+=sheet.eclipse.dark+70;
  return at;
 }
 // Will a shot that arrives at tick `at` find the boss exposed?
 function landsOpen(s,at){
  const b=s.boss,end=endsAt(s),sheet=S.SENTINEL_SHEETS[b.kind];
  if(b.kind==='void'){
   if(end===null)return !guarded(b);
   return guarded(b)?at>=end:at<end;
  }
  if(at<b.openUntil)return true;
  if(end===null)return false;
  const w=b.warning,exposure=w?.exposure||(w?.mode==='dash'||b.act?.mode==='dash'?sheet.dash.exposure:w?.mode==='flare'?sheet.flare.exposure:b.act?.mode==='eclipse'?sheet.eclipse.exposure:sheet.exposure);
  return at>=end&&at<end+exposure;
 }
 function plan(s,goal,avoid){
  const p=s.player,b=s.boss,core=S.gravityCore(s);
  // Nothing on the field to read: go straight there.
  if(!core&&!s.enemyBullets.length&&!s.enemies.length&&!(b&&(b.warning||b.act||b.rings.length||b.hazards.length||b.kind==='graviton'||b.pulse&&s.tick-b.pulse.at<60)))
   return {x:clamp(goal.x+(s.tick%2?3:-3),0,W),y:clamp(goal.y,0,H)};
  let best=null,bestScore=Infinity;
  const w=b?.warning,lead=w?w.at-s.tick:0;
  const virtual=[];
  if(b&&w){
   // Bolts that are marked but not yet fired, from where the boss is now.
   const aimed={fan:2,pass:w.pulse===w.pulses-1?2:0,feint:2,swarm:1,bays:1,ring:w.pulse?0:-1,rings:w.pulse===2?0:-1,decoy:w.pulse===2?1:-1}[w.mode];
   if(aimed>=0&&!(w.mode==='feint'&&w.feint===1)){
    const mx=b.x+b.width/2,my=b.y+b.height*.83,aim=Math.atan2(w.y-my,w.x-mx),v=5.65+.36*3;
    for(let i=-aimed;i<=aimed;i++)virtual.push({x:mx-7,y:my,width:14,height:25,vx:Math.cos(aim+i*.19)*v,vy:Math.sin(aim+i*.19)*v,from:lead});
   }
  }
  const ys=avoid?.ys||[1090,960,830,1160];
  for(const ty of ys)for(let tx=42;tx<=678;tx+=36){
   let x=p.x,y=p.y,danger=0;
   for(let k=1;k<=HORIZON;k++){
    x=clamp(x+clamp(tx-PW/2-x,-SPEED,SPEED),0,W-PW);y=clamp(y+clamp(ty-PH/2-y,-SPEED,SPEED),0,H-PH-28);
    const cx=x+PW/2,cy=y+PH/2,now=s.tick+k;
    let struck=false;
    for(const q of s.enemyBullets){if(q.until&&q.until<=now)continue;if(hit(x,y,q,k,10)){struck=true;break;}}
    if(!struck)for(const q of virtual)if(k>q.from&&hit(x,y,q,k-q.from,12)){struck=true;break;}
    if(!struck&&k%2===0)for(const e of s.enemies)if(hit(x,y,e,k,8)){struck=true;break;}
    if(struck)danger+=k<10?6:2;
    if(b){
     if(w&&w.lanes.length&&w.mode!=='sweep'&&k>=lead-2)for(const lane of w.lanes)if(Math.abs(cx-lane)<49+12){danger+=5;break;}
     if(b.pulse?.mode==='well'&&now-b.pulse.at<50&&now>=b.pulse.at)for(const lane of b.pulse.lanes)if(Math.abs(cx-lane)<45+PW/2+12){danger+=5;break;}
     for(const r of b.rings){
      const age=now-r.at;
      if(age>=0&&age<=92&&Math.abs(Math.hypot(r.x-cx,r.y-cy)-(132+age*r.speed))<24+16&&Math.abs(cx-r.gapX)>r.gap-8)danger+=6;
     }
     for(const h of b.hazards){
      if(now<h.from||now>=h.until)continue;
      const inside=r=>cx>=r.x-6&&cx<r.x+r.width+6&&cy>=r.y-6&&cy<r.y+r.height+6;
      const safe=r=>cx>=r.x+8&&cx<r.x+r.width-8&&cy>=r.y+8&&cy<r.y+r.height-8;
      if(h.safe?!h.safe.some(safe):inside(h))danger+=8;
     }
     if((w?.mode==='dash'&&k>=lead-1)||b.act?.mode==='dash'){
      const band=w?.band||{y:b.y-8,height:b.height+16};
      if(cy>band.y-PH/2-14&&cy<band.y+band.height+PH/2+14)danger+=6;
     }
     if(b.kind==='graviton'){const d=Math.hypot(b.x+b.width/2-cx,b.y+b.height/2-cy);if(d<340)danger+=d<230?40:6;}
    }
    if(core){const d=Math.hypot(core.x-cx,core.y-cy);if(d<core.radius+230)danger+=core.warning?1:d<core.radius+120?60:12;}
   }
   const cx=x+PW/2,cy=y+PH/2;
   // Where it ends up against what is marked but still to come.
   if(b){
    for(const h of b.hazards){
     if(h.from<=s.tick+HORIZON||h.from>s.tick+140)continue;
     const inside=r=>cx>=r.x-10&&cx<r.x+r.width+10&&cy>=r.y-10&&cy<r.y+r.height+10;
     const safe=r=>cx>=r.x+12&&cx<r.x+r.width-12&&cy>=r.y+12&&cy<r.y+r.height-12;
     if(h.safe?!h.safe.some(safe):inside(h))danger+=h.from-s.tick<70?3:1;
    }
    if(w?.lanes.length&&w.mode!=='sweep')for(const lane of w.lanes)if(Math.abs(cx-lane)<49+12){danger+=1;break;}
   }
   const score=danger*1000+Math.abs(cx-goal.x)+Math.abs(cy-goal.y)*.35+(tx===best?.x?0:.01);
   if(score<bestScore){bestScore=score;best={x:tx,y:ty};}
  }
  return {x:clamp(best.x+(s.tick%2?3:-3),0,W),y:best.y};
 }
 // Where pilot a wants to be: under the boss when it is or will soon be open, under a part otherwise.
 function aimPoint(s){
  const b=s.boss,p=s.player,px=p.x+PW/2;
  if(!b||!b.entered)return {x:b?b.x+b.width/2:W/2,y:1090};
  const y=1090,w=b.warning;
  const ring=b.rings.find(r=>s.tick-r.at<=92&&132+(s.tick-r.at)*r.speed<Math.hypot(r.x-px,r.y-p.y-PH/2)+30);
  if(ring)return {x:ring.gapX,y};
  if(w&&(w.mode==='ring'&&w.pulse===0||w.mode==='rings'&&!w.tailed))return {x:w.gaps?w.gaps[w.pulse]:later(s,200).x+b.width/2,y};
  if(w?.mode==='collapse'||b.act?.mode==='collapse')return {x:b.x+b.width/2,y:1168};
  const flare=b.hazards.find(h=>h.kind==='flare'&&h.from>=s.tick);
  if(flare){
   const r=flare.safe.reduce((a,v)=>Math.abs(v.x+v.width/2-px)<Math.abs(a.x+a.width/2-px)?v:a);
   return {x:r.x+r.width/2,y:r.y+r.height/2};
  }
  const travel=Math.max(0,p.y-b.y-b.height)/11;
  const opening=landsOpen(s,s.tick+travel)||landsOpen(s,s.tick+travel+60);
  const parts=b.nodes.filter(n=>n.hp>0&&n.y>0);
  let targets=[];
  if(!opening&&parts.length)targets=parts.map(n=>({x:n.x,width:n.width,pad:-6}));
  if(!targets.length)targets=[{x:later(s,200).x,width:b.width,pad:-14}];
  let best=null;
  for(const t of targets)for(let x=42;x<=678;x+=6){
   const lands=column(s,x,p.y);
   if(!over(lands,t,t.pad))continue;
   if(best===null||Math.abs(x-px)<Math.abs(best-px))best=x;
  }
  return {x:best??b.x+b.width/2,y};
 }
 function shouldFire(s){
  const b=s.boss,p=s.player,px=p.x+PW/2;
  for(const e of s.enemies)if(e.y+e.height<p.y&&e.y>0&&px>e.x-6&&px<e.x+e.width+6)return true;
  if(!b||!b.entered)return false;
  const lands=column(s,px,p.y);
  for(const n of b.nodes)if(n.hp>0&&n.y+n.height<p.y&&over(lands,n,4))return true;
  const travel=Math.max(0,p.y-b.y-b.height)/11;
  return over(lands,later(s,travel),-2)&&landsOpen(s,s.tick+travel);
 }
 const a=s=>{
  const goal=aimPoint(s);
  return {dx:0,dy:0,fire:shouldFire(s),target:plan(s,goal)};
 };
 const d=s=>({...a(s),fire:true});
 const still=()=>({dx:0,dy:0,fire:true});
 const c=s=>{
  const p=s.player;
  return {dx:0,dy:0,fire:true,target:plan(s,{x:p.x+PW/2,y:p.y+PH/2},{ys:[p.y+PH/2,1090,960,830,1160]})};
 };
 // A wave pilot for the stage clock: flies at the nearest target and holds fire, dodging on the way.
 const wave=s=>{
  const e=s.enemies.filter(e=>e.y<990&&e.y+e.height>0).sort((m,n)=>n.y-m.y)[0];
  return {dx:0,dy:0,fire:true,target:plan(s,{x:e?e.x+e.width/2:360+200*Math.sin(s.tick/45),y:1090})};
 };
 // One boss, from the end of its intro to its end or the pilot's. clock: 'arrival' sets the
 // guaranteed minimum as the boss arrives; 'free' keeps the clock from ending the fight.
 function fight({stage,major=false,pilot,seed=123,color='red',level=Math.max(1,S.recommendedPower(stage)),gear=0,clock='arrival',limit=240,chargers=0,hp=0}){
  const s=S.enableEncounters(S.createSimulation(seed,color,stage,level,gear));
  s.chargers=chargers;
  if(major)Object.assign(s.encounter,{phase:'recovery',until:1});
  else s.score=S.publicState(s).quota.of;
  const idle={dx:0,dy:0,fire:false};
  while(!s.boss&&s.status==='active'&&s.tick<600)S.stepSimulation(s,idle);
  const b=s.boss,start=s.tick,hull=s.player.hp;
  if(hp)b.hp=b.maxHP=hp; // tuning only
  if(clock==='arrival')s.remaining=major?S.CLOCK.major:S.CLOCK.guardian;
  let lost=0,half=null,least=hull,phases=new Set(),modes=new Set(),shots=0;
  while(s.status==='active'&&s.boss===b&&b.hp>0&&s.tick-start<limit*S.TICK_HZ){
   if(clock==='free')s.remaining=Math.max(s.remaining,30*S.TICK_HZ);
   const hp=s.player.hp,fired=s.shots;
   S.stepSimulation(s,pilot(s));
   lost+=Math.max(0,hp-s.player.hp);least=Math.min(least,s.player.hp);shots+=s.shots-fired;
   if(b.warning)modes.add(b.warning.mode);if(b.act)modes.add(b.act.mode);
   phases.add(b.phaseSeen);
   if(half===null&&b.hp<=b.maxHP/2)half=(s.tick-start)/S.TICK_HZ;
  }
  const won=s.status==='active'&&b.hp<=0;
  return {kind:b.kind,stage,level,won,status:won?'won':s.status==='active'?'unfinished':s.status,seconds:+((s.tick-start)/S.TICK_HZ).toFixed(1),
   hull,lost,least,half,left:+(b.hp/b.maxHP).toFixed(2),clock:+(s.remaining/S.TICK_HZ).toFixed(1),bossHP:b.maxHP,shots,
   phases:[...phases],modes:[...modes]};
 }
 // One whole stage at an ordinary pace: the wave with the wave pilot, the guardian with pilot a.
 function stage({stage:n,seed=123,color='red',level=Math.max(1,S.recommendedPower(n)),gear=0}){
  const s=S.enableEncounters(S.createSimulation(seed,color,n,level,gear));
  let arrival=null,arrivalTick=0;
  while(s.status==='active'&&s.encounter.phase!=='choice'&&s.encounter.phase!=='recovery'&&s.tick<300*S.TICK_HZ){
   if(s.boss&&arrival===null){arrival=s.remaining/S.TICK_HZ;arrivalTick=s.tick;}
   S.stepSimulation(s,s.encounter.phase==='wave'?wave(s):a(s));
  }
  const cleared=s.status==='active';
  return {stage:n,level,status:cleared?'cleared':s.status,wave:+(arrivalTick/S.TICK_HZ).toFixed(1),arrival:arrival===null?null:+arrival.toFixed(1),
   inHand:+(s.remaining/S.TICK_HZ).toFixed(1),hull:s.player.hp+'/'+s.player.maxHP,total:+(s.tick/S.TICK_HZ).toFixed(1)};
 }
 return {a,b:still,c,d,wave,fight,stage,FIRST:{lancer:[1,false],foundry:[2,false],mantle:[3,false],veil:[4,false],graviton:[4,true],rift:[8,true],solar:[12,true],void:[16,true]}};
}
