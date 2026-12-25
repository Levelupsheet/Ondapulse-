export const TAU=Math.PI*2, {sin,cos,abs,min,max,floor}=Math, clamp=(v,a,b)=>max(a,min(b,v))
export const tracks=['Quantum Gateway','Neon Singularity','Abyssal Horizon','Titan’s Descent','Pulsar Reactor','Frozen Expanse','Wormhole Velocity','TON 619: Ascension']
export const colors={blue:0x215bef,red:0xf22c43,green:0x00bd83,orange:0xff600a,purple:0x9b42ff}
export const rarity={blue:'Rare',red:'Common',green:'Uncommon',orange:'Epic',purple:'SHEET'}
export const specs=[
// top, acceleration, handling, drift, stability, efficiency, shield, repair, drag, toughness
[286,65,49,1.5,4,32,95,22,.066,1],
[269,78,56,1.7,5,30,86,26,.085,.96],
[279,72,45,1.4,4.6,27,112,20,.075,1.14]]
// Sections of a flagship wormhole route: [from, to, waves, sideways reach in metres,
// crest height in metres, where the crest peaks]. Fractions are of the base lap.
export const FLAGSHIP=Object.freeze({0:Object.freeze([
 [.045,.2,2.5,112,0,0],   // banked S-curves
 [.2,.44,0,0,290,.26],    // crest, then the long descending sweep
 [.76,.935,5,60,0,0]      // technical section before the run to the exit
])})
export function random(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
export function course(id,seed=619+id,extended=false){
 const rng=random(seed),phase=rng()*TAU,w=[32,25,24,28,21,26,25,23][id]
 const points=[],zones=[]
 let length=0
 for(let j=0;j<=2048;j++){
  let u=j/2048,a=u*TAU,r=1+.015*sin(5*a+phase)
  let [x,y,z]=[
   [1450*cos(a),75*sin(2*a),-1120*sin(a)+120*sin(2*a)],
   [1370*cos(a)+270*cos(3*a),220*sin(3*a),-1300*sin(a)+160*sin(4*a)],
   [1550*cos(a)+195*cos(4*a),285*sin(2*a),-1470*sin(a)-150*cos(3*a)],
   [1800*cos(a),550*sin(a+.6)+155*sin(3*a),-1120*sin(a)+330*cos(2*a)],
   [1450*cos(a)+220*sin(4*a),200*cos(5*a),-1500*sin(a)-200*sin(3*a)],
   [1630*cos(a)+300*sin(2*a),140*sin(4*a),-1090*sin(a)+185*cos(3*a)],
   [2080*cos(a),360*sin(3*a),-1380*sin(a)+450*cos(2*a)],
   [2300*cos(a)+360*cos(3*a),550*sin(2*a),-1830*sin(a)+220*cos(4*a)]
  ][id]
  x*=r;z*=r
  if(!extended&&id===7&&abs(u-.5)<.145){
   let t=u-.5,blend=clamp((abs(t)-.055)/.09,0,1)
   blend=blend*blend*(3-2*blend)
   let b=clamp((t+.05)*10,0,1)*TAU
   x=x*blend+(-2600+1800*t)*(1-blend)
   y=y*blend+450*(1-cos(b))*(1-blend)
   z=z*blend+(12000*t+470*sin(b))*(1-blend)
  }
  if(extended){
   const scale=id<2?2.35:1.88
   x*=scale;z*=scale;y*=scale
   if(id<6)y+=125*sin(5*a)+42*sin(9*a)
   if(id===0){x+=118*sin(6*a);z+=115*cos(4*a)}
  }
  let p=points[j-1]
  if(p)length+=Math.hypot(x-p.x,y-p.y,z-p.z)
  points.push({x,y,z,s:length,u})
 }
 if(extended&&FLAGSHIP[id]){
  // The flagship route is shaped in sections on top of the base loop: a readable
  // opening, banked S-curves, a crest onto a long descending sweep, a technical
  // section, and a straight run to the exit. Offsets follow the base curve's normal.
  const base=points.map(p=>({x:p.x,z:p.z})),bump=(u,a,b)=>u<=a||u>=b?0:sin(Math.PI*(u-a)/(b-a))**2
  for(let j=0;j<=2048;j++){
   const p=points[j],b=base[max(0,j-1)],n=base[min(2048,j+1)],d=Math.hypot(n.x-b.x,n.z-b.z)
   let off=0
   for(const [a,e,waves,reach,lift,peak] of FLAGSHIP[id]){
    const t=(p.u-a)/(e-a)
    if(t<=0||t>=1)continue
    off+=reach*bump(p.u,a,e)*sin(TAU*waves*t)
    // A crest rises quickly to its peak and falls away slowly beyond it.
    if(lift)p.y+=lift*(t<peak?sin(Math.PI/2*t/peak)**2:cos(Math.PI/2*(t-peak)/(1-peak))**2)
   }
   p.x-=(n.z-b.z)/d*off;p.z+=(n.x-b.x)/d*off
  }
  length=0
  for(let j=1;j<=2048;j++){
   const p=points[j],b=points[j-1]
   p.s=length+=Math.hypot(p.x-b.x,p.y-b.y,p.z-b.z)
  }
 }
 if(extended){
  // Feed an inclined vertical loop into the course along its local tangent.
  // A helical offset separates the entry from the exit by two track widths.
  let start=600,cost=Infinity
  for(let i=490;i<1520;i++){
   const p=points[i],b=points[i-1],n=points[i+1]
   const slope=abs(n.y-b.y)/(n.s-b.s)+Math.hypot(n.x+b.x-2*p.x,n.z+b.z-2*p.z)*.04
   if(slope<cost){start=i;cost=slope}
  }
  const end=start+1,A=points[start],B=points[end]
  const scale=Math.hypot(B.x-A.x,B.z-A.z),dx=(B.x-A.x)/scale,dz=(B.z-A.z)/scale
  for(let j=-90;j<=91;j++){
   const p=points[start+j],offset=(j<=0?-1:1)*60*(1+cos(Math.PI*min(abs(j),abs(j-1))/90))
   p.x-=dz*offset;p.z+=dx*offset
  }
  const rad=385+id*12
  const arc=Array.from({length:257},(_,i)=>{
   const t=i/256,a=t*TAU,along=rad*sin(a),off=240*(t*t*(3-2*t)-t)
   return {x:A.x+t*(B.x-A.x)+dx*along-dz*off,z:A.z+t*(B.z-A.z)+dz*along+dx*off,
    y:A.y+t*(B.y-A.y)+rad*(1-cos(a)),loop:true}
  })
  const curve=[...points.slice(0,start),...arc,...points.slice(end+1)]
  length=0
  for(let i=1;i<curve.length;i++){
   let p=curve[i],b=curve[i-1]
   p.s=length+=Math.hypot(p.x-b.x,p.y-b.y,p.z-b.z)
  }
  let j=1
  for(let i=0;i<=2048;i++){
   let s=length*i/2048
   while(j<curve.length-1&&curve[j].s<s)j++
   const p=curve[j-1],n=curve[j],t=(s-p.s)/(n.s-p.s)
   points[i]={x:p.x+(n.x-p.x)*t,y:p.y+(n.y-p.y)*t,z:p.z+(n.z-p.z)*t,s,u:i/2048,loop:!!p.loop}
  }
 }
 for(let i=0;i<2048;i++){
  let p=points[i],b=points[(i+2047)%2048],n=points[i+1]
  let dx=n.x-b.x,dz=n.z-b.z
  p.heading=Math.atan2(dx,-dz)
  if(!extended&&id===7&&abs(p.u-.5)<.055)p.heading=Math.PI
 }
 for(let i=0;i<2048;i++){
  let p=points[i],turn=points[(i+14)%2048].heading-points[(i+2034)%2048].heading
  p.k=clamp(Math.atan2(sin(turn),cos(turn))*.79,-.95,.95)
  if(p.loop)p.k=0
  p.bank=p.k+(extended?.36*sin(p.u*TAU*3):0)+[.12,.24,1.02,.33,.55,.33,.65,.73][id]*sin(p.u*TAU*4)
  if(id>=6)for(let start of [.1,.64]){
   let t=clamp((p.u-start)/.145,0,1);p.bank+=TAU*t*t*(3-2*t)
  }
 }
 for(let pass=0;pass<3;pass++){
  let banks=points.map(p=>p.bank)
  for(let i=18;i<2030;i++){
   let sum=0
   for(let j=-12;j<=12;j++)sum+=banks[i+j]
   points[i].bank=sum/25
  }
 }
 Object.assign(points[2048],points[0],{s:length,u:1})
 for(let i=0;i<20;i++){
  let kind=['pad','gate','heal','pad','danger'][i%5]
  if([3,6,7].includes(id)&&i===6)kind='jump'
  if(id===0&&kind==='danger')kind='heal'
  if(id===6&&kind==='gate')kind='warp'
  if(id===5&&kind==='danger')kind='ice'
  if(id===4&&kind==='danger')kind='beam'
  if(extended)kind=({1:'jump',3:'meteor',4:'well',8:'beam',11:'jump',13:'well',14:'meteor',17:'beam',19:'well'})[i]||kind
  zones.push({s:length*(i+.52)/20,kind,x:['gate','warp','ice','jump'].includes(kind)?0:((i+id)%3-1)*w*.54,b:['gate','warp','ice','jump'].includes(kind)?w:8})
 }
 function at(s){
  s=(s%length+length)%length
  let i=0,h=2048
  while(h-i>1){let m=i+h>>1;if(points[m].s<=s)i=m;else h=m}
  let p=points[i],n=points[h],t=(s-p.s)/(n.s-p.s)
  return {x:p.x+(n.x-p.x)*t,y:p.y+(n.y-p.y)*t,z:p.z+(n.z-p.z)*t,k:p.k+(n.k-p.k)*t,bank:p.bank+(n.bank-p.bank)*t,heading:p.heading}
 }
 if(!Number.isFinite(length)||points.some((p,i)=>i&&p.s<=points[i-1].s)||zones.some(z=>abs(z.x)+z.b>w+.01))throw Error('Invalid course')
 // Sample centerline clearance and bend radius before admitting a generated route.
 const cells=new Map(),size=w*2+18
 for(let s=0;s<length;s+=10){
  let p=at(s),q=at(s-10),r=at(s+10)
  if(Math.hypot(q.x+r.x-2*p.x,q.y+r.y-2*p.y,q.z+r.z-2*p.z)>100/(w+17))throw Error('Bend too tight')
  let x=floor(p.x/size),z=floor(p.z/size)
  for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++){
   let peers=cells.get(i*1000+j)
   if(peers)for(let a of peers)if(min(s-a.s,length-s+a.s)>size*1.5&&Math.hypot(a.x-p.x,a.y-p.y,a.z-p.z)<size)throw Error('Insufficient track clearance')
  }
  let key=x*1000+z;if(!cells.has(key))cells.set(key,[])
  cells.get(key).push({...p,s})
 }
 return {at,w,id,length,points,zones}
}
export function race(id,laps,mode,level,ships){
 let c=course(id),cars=Array.from({length:['Time Trial','Practice'].includes(mode)?1:6},(_,i)=>{
  let ship=ships[i]||[i%3+1,Object.keys(colors)[i%5]]
  return {i,ship,s:-floor(i/2)*32,x:mode==='Time Trial'?0:i%2?6:-6,v:0,dx:0,h:specs[ship[0]-1][6],e:70,immune:0,turbo:0,lap:0,start:0,best:0,zone:0,hits:0}
 })
 return {c,cars,laps,mode,level,t:0}
}
// The race rules have a version. The server re-runs every wormhole race from the pilot's inputs,
// so a cached page on older rules must not be allowed to disagree with it: the page sends this
// with its inputs and the server refuses another version (server/wormhole.js). Bump it in the
// same change as any edit that alters what tick(), race() or the course produce.
export const RACE_RULES='wormhole-race-v3'
// Wormhole race tuning (directive V2.0 G-2, G-4). Everything here applies only when g.wormhole.
// A jump-well is a ramp across the full width with a black hole under the gap. A racer who is
// boosting at the lip, or is above `speed` times its hull's top speed, clears it; any other
// falls, and is set down at rest on the far lip.
export const JUMP=Object.freeze({
 warn:400,          // m: callout and charging strip begin
 charge:[400,60],   // the strip refills boost between these distances from the lip
 refill:34,         // boost a second on the strip
 speed:1.2,         // times the hull's top speed: only a boosted ship is this fast
 air:1.5,           // s in the air when cleared
 bonus:1.04,        // speed kept on a clean jump
 gap:160,           // m from the lip to where a fallen racer is set down
 fall:[1.25,.55],   // s in the hole; the second is with an Aegis up
 launch:.9,         // s of catapult from rest after the reset
 immune:1,          // s of immunity after the reset
 miss:[.5,.13]      // a rival misjudges with this chance, less this per level (v2: .24, .07)
})
export const BOOST=Object.freeze({refill:6,near:12,nearBy:7,clean:15,draft:5,draftBehind:[6,42],draftAside:5})
// Clean driving raises top speed: `top` more at full flow, which takes `build` s without a hit.
export const FLOW=Object.freeze({top:.12,build:10})
// Nobody is struck by a seeker, mine or EMP inside the last metres before the exit.
export const FINAL_GUARD=300
const jumpMiss=(g,p)=>{
 let h=Math.imul((g.layout|0)^Math.imul(p.i+1,40503)^Math.imul(p.zone+1,2246822519),2654435761)>>>0
 h=Math.imul(h^h>>>15,2246822519)>>>0
 return ((h^h>>>13)>>>0)%1000/1000<max(0,JUMP.miss[0]-JUMP.miss[1]*g.level)
}
// Rival pace (rules v3, issue W-61). A rival's top speed is its hull's times a factor read from
// this table by its seat in the field (0 the front runner .. 4 the back marker) and the stage's
// level: one row of `pace` for each entry of `levels`, a straight line between rows. `boost` is
// how readily a rival burns boost on a straight: seldom at the first levels, freely at the last.
// Some races have an ace: the rival in seat `ace.seat` runs at `ace.pace` instead of its row. Which
// races is settled by the layout alone, with chance `ace.chance` at each level, so the page and
// the server agree and a race can be told from the next. No factor is above 1: the ace of the last
// stages has exactly the hull the pilot has, never more. Nothing here looks at where the pilot
// is: there is no catch-up.
export const FIELD=Object.freeze({gas:.985,boost:[.74,.176],lift:[.34,.5,.1],levels:[1.7,2.08,2.84,3.6,5],pace:[
 [.855,.84,.82,.79,.765],
 [.865,.845,.82,.79,.765],
 [.885,.86,.805,.78,.76],
 [.885,.86,.80,.775,.755],
 [.885,.86,.84,.79,.755]],
 ace:{seat:1,chance:[0,0,.25,.45,.65],pace:[.9,.9,.95,.97,1]}})
const byLevel=(f,l,row)=>{
 const n=f.levels.length-1
 let i=0;while(i<n-1&&l>=f.levels[i+1])i++
 const u=clamp((l-f.levels[i])/(f.levels[i+1]-f.levels[i]),0,1)
 return row(i)+(row(i+1)-row(i))*u
}
export const rivalAce=g=>{
 const f=g.field||FIELD
 let h=Math.imul((g.layout|0)^0x5bd1e995,2654435761)>>>0
 h=Math.imul(h^h>>>15,2246822519)>>>0
 return ((h^h>>>13)>>>0)%1000/1000<byLevel(f,g.level,i=>f.ace.chance[i])
}
export const rivalPace=(g,p)=>{
 const f=g.field||FIELD,j=(p.i+4)%5,pace=byLevel(f,g.level,i=>f.pace[i][j])
 return j===f.ace.seat&&rivalAce(g)?max(pace,byLevel(f,g.level,i=>f.ace.pace[i])):pace
}
export const step=1/60
export function bot(g,p){
 let {c,level:l,t}=g,near=c.at(p.s+48+p.v*(.13+l*.022)),z=c.zones[p.zone%20],d=(z.s-p.s%c.length+c.length)%c.length
 let target=near.k*(8+p.i%3)+sin(p.i*5+t*(.56+p.i*.051))*(6-l),danger=['danger','beam','meteor','well'].includes(z.kind)
 if(d<180+l*13)target=danger?(z.x>=0?-12:12):z.kind==='heal'&&p.h>76?target:z.x
 const urgent=d<106&&danger
 for(let q of g.cars)if(q!==p&&!q.out&&!q.done&&q.s>p.s&&q.s-p.s<38+l*4&&abs(q.x-target)<6&&!urgent){
  const offset=q.x>0?-8:8
  target=clamp(q.x+offset,5-c.w,c.w-5)
 }
 let sharp=max(abs(near.k),abs(c.at(p.s+68+p.v*.43).k))
 let drift=sharp>.53&&p.v>176&&abs(target-p.x)>7&&l>1?Math.sign(target-p.x)*.29:0
 let steer=clamp((target-p.x)*(.09+l*.018)-p.dx*.019+near.k*.6,-1,1)
 if(g.wormhole){
  const pod=c.items[p.itemIndex||0]
  if(pod&&!p.stored&&pod.s-p.s<210&&d>260)target=pod.x
  if(danger&&d<230)target=z.x>=0?-c.w*.52:c.w*.52
  steer=clamp((target-p.x)*(.116+l*.018)-p.dx*.024+near.k*.75,-1,1)
  const ahead=range=>g.cars.some(q=>q!==p&&!q.done&&!q.out&&q.s>p.s&&q.s-p.s<range)
  const use=!!p.stored&&(p.stored==='EMP'?ahead(265):p.stored==='Aegis'?danger&&d<430:
   p.stored==='Seeker'?ahead(520)&&sharp<.6:p.stored==='Mine'?g.cars.some(q=>q!==p&&!q.done&&!q.out&&q.s<p.s&&p.s-q.s<150):sharp<.55)
  // Each rival has its own top speed (rivalPace, applied in tick), so the field strings out
  // instead of arriving as one pack. They also lift into a sharp bend, more the further back
  // they started, so a pilot who holds the line gains through a technical section.
  const f=g.field||FIELD,pace=f.gas-max(0,sharp-f.lift[0])*(f.lift[1]+f.lift[2]*((p.i+4)%5))
  // A rival judges a jump-well from its boost: it saves the last of it on the approach and
  // lights it for the lip. At lower levels it often misjudges and does not. On a straight it
  // burns boost in spells, short at the first levels and long at the last (FIELD.boost).
  const jumping=z.kind==='jumpwell'&&d<JUMP.warn
  const boost=jumping?d<210&&!jumpMiss(g,p):p.e>14&&sharp<.4&&sin(t*.88+p.i)>f.boost[0]-l*f.boost[1]
  return [steer,clamp(pace+.025*sin(t+p.i),.5,1),0,boost,0,use]
 }
 return [steer,clamp(.63+l*.084+.041*sin(p.i*12+t*.5)-abs(near.k)*.18,.45,1),sharp>.71&&p.v>218?.52:0,p.e>21+p.i*2&&sharp<.32&&sin(t*1.2+p.i)> .52-l*.12,drift,0]
}
function hit(g,p,d){
 if(p.immune>0)return
 p.h-=d/specs[p.ship[0]-1][9];p.hits++;p.immune=.55;p.v*=.79;p.flow=0
 if(p.h<=0){
  if(g.mode==='Survival'){p.out=g.t;return}
  p.x=p.dx=p.steer=p.turbo=0;p.h=54;p.immune=2;p.v=68
 }
}
// Race power-ups (rolling wormhole race). Five kinds; a second pod while one is held, or any
// pod collected in the back third of the field, overcharges the held item (charge 2).
export const POWERS=Object.freeze({
 Hyperdrive:{turbo:[3,4.6]},
 Aegis:{immune:[5,7],repair:[25,45]},
 EMP:{range:[300,460],jam:[1.6,2.6]},
 Seeker:{shots:[1,2],reach:900,damage:22,slow:.5},
 Mine:{count:[1,3],damage:26,slow:.5,arm:.6,life:25}
})
// A pod is taken by the first racer through it and returns after POD_RESPAWN seconds, so the
// field cannot all arm from one pod. A racer struck by a seeker, mine or EMP cannot be struck
// by another for STRUCK_GUARD seconds.
export const POD_RESPAWN=1.2,STRUCK_GUARD=3
// One line per thing that happened, for the HUD and the track art. Kept short and bounded.
function mark(g,e){(g.fx||=[]).push({...e,t:g.t});if(g.fx.length>16)g.fx.shift()}
function fireSeeker(g,p){
 const target=g.cars.filter(q=>q!==p&&!q.done&&!q.out&&q.s>p.s&&q.s-p.s<POWERS.Seeker.reach).sort((a,b)=>a.s-b.s)[0]
 ;(g.shots||=[]).push({s:p.s+6,x:p.x,v:max(p.v,150)+165,by:p.i,to:target?target.i:-1,life:4})
}
function struck(g,q,by,kind,damage,slow){
 if(q.guard>g.t)return
 if(q.s>=g.c.length-FINAL_GUARD){mark(g,{kind,by,to:q.i,blocked:true,final:true,s:q.s,x:q.x});return}
 if(q.immune>0){mark(g,{kind,by,to:q.i,blocked:true,s:q.s,x:q.x});return}
 q.v*=slow;q.turbo=0;q.spin=g.t+.8;q.guard=g.t+STRUCK_GUARD;hit(g,q,damage)
 mark(g,{kind,by,to:q.i,s:q.s,x:q.x})
}
function ordnance(g){
 const live=q=>!q.done&&!q.out
 if(g.shots?.length){
  for(const shot of g.shots){
   const q=g.cars[shot.to],before=shot.s
   shot.s+=shot.v*step;shot.life-=step
   if(q&&live(q)){
    shot.x+=clamp(q.x-shot.x,-70*step,70*step)
    // Closing speed is high: test the whole step, not only where the shot ends up.
    if(before<=q.s+4&&shot.s>=q.s-4&&abs(shot.x-q.x)<6){struck(g,q,shot.by,'Seeker',POWERS.Seeker.damage,POWERS.Seeker.slow);shot.life=0}
   }
  }
  g.shots=g.shots.filter(shot=>shot.life>0)
 }
 if(g.mines?.length){
  for(const mine of g.mines){
   mine.life-=step
   if(g.t<mine.arm)continue
   for(const q of g.cars){
    if(!live(q)||(q.i===mine.by&&g.t<mine.arm+1.5))continue
    const was=q.s-q.v*step
    if(was<=mine.s&&q.s>=mine.s&&abs(q.x-mine.x)<mine.r){struck(g,q,mine.by,'Mine',POWERS.Mine.damage,POWERS.Mine.slow);mine.life=0;break}
   }
  }
  g.mines=g.mines.filter(mine=>mine.life>0)
 }
 for(const p of g.cars)if(p.volley&&g.t>=p.volley&&live(p)){p.volley=0;fireSeeker(g,p)}
}
export function tick(g,inputs=[]){
 const {c,cars}=g;g.t+=step
 for(let p of cars){
  if(p.done||p.out)continue
  if(p.fall){
   // In the hole. Nothing the pilot does matters until the reset.
   if(g.t<p.fall.until)continue
   p.s=p.fall.to;p.x=p.dx=p.steer=p.v=0;p.turbo=JUMP.launch;p.immune=JUMP.immune;p.falls=(p.falls||0)+1
   while(c.items?.[p.itemIndex||0]?.s<=p.s)p.itemIndex=(p.itemIndex||0)+1
   mark(g,{kind:'jump-reset',by:p.i,to:p.i,s:p.s,x:0});p.fall=null
  }
  let [a,gas,brake,boost,slide,recover]=inputs[p.i]||bot(g,p)
  let [top,acc,hand,drift,stab,cost,shield,repair,drag]=specs[p.ship[0]-1]
  p.immune-=step;p.turbo-=step
  if(g.wormhole){
   if(recover&&!p.recoverHeld&&p.stored){
    const kind=p.stored,n=p.charge===2?1:0;p.stored=null;p.charge=0;p.used=kind;p.usedAt=g.t;p.usedCharge=n+1
    // `active` tells the HUD how long the effect it just started will last.
    p.active=null
    if(kind==='Aegis'){p.immune=POWERS.Aegis.immune[n];p.h=min(shield,p.h+POWERS.Aegis.repair[n]);p.active={kind,until:g.t+p.immune,span:p.immune}}
    if(kind==='Hyperdrive'){p.turbo=POWERS.Hyperdrive.turbo[n];p.e=100;p.active={kind,until:g.t+p.turbo,span:p.turbo}}
    if(kind==='EMP'){
     let caught=0
     for(const rival of cars)if(rival!==p&&!rival.done&&!rival.out&&abs(rival.s-p.s)<POWERS.EMP.range[n]){
      if(rival.guard>g.t)continue
      if(rival.s>=c.length-FINAL_GUARD){mark(g,{kind,by:p.i,to:rival.i,blocked:true,final:true,s:rival.s,x:rival.x});continue}
      if(rival.immune>0){mark(g,{kind,by:p.i,to:rival.i,blocked:true,s:rival.s,x:rival.x});continue}
      rival.v*=.44;rival.turbo=0;rival.immune=1;rival.jam=g.t+POWERS.EMP.jam[n];rival.guard=g.t+STRUCK_GUARD;caught++
      mark(g,{kind,by:p.i,to:rival.i,s:rival.s,x:rival.x})
     }
     p.e=min(100,p.e+35);p.caught=caught
     mark(g,{kind:'EMP-wave',by:p.i,to:-1,s:p.s,x:p.x,range:POWERS.EMP.range[n]})
    }
    if(kind==='Seeker'){fireSeeker(g,p);if(POWERS.Seeker.shots[n]>1)p.volley=g.t+.35}
    if(kind==='Mine'){
     const r=5.5
     for(let j=0;j<POWERS.Mine.count[n];j++){
      const x=clamp(p.x+(j?j===1?-11:11:0),-c.w+4,c.w-4)
      ;(g.mines||=[]).push({s:p.s-9,x,by:p.i,r,arm:g.t+POWERS.Mine.arm,life:POWERS.Mine.life})
     }
    }
   }
   const zone=c.zones[p.zone%20],d=zone.s-p.s
   if(zone.kind==='well'&&d>=0&&d<330&&p.immune<=0)
    p.dx+=Math.sign(zone.x-p.x)*step*125*(1-d/330)
   // The charging strip before a jump-well refills the drive and clears a jam, so that nobody
   // reaches the lip without the means to clear it.
   if(zone.kind==='jumpwell'&&d<=JUMP.charge[0]&&d>=JUMP.charge[1]){p.e=min(100,p.e+step*JUMP.refill);p.jam=0}
   // Slipstream: close behind a rival, in its line, the drive recovers.
   const [near,far]=BOOST.draftBehind
   p.draft=cars.some(q=>q!==p&&!q.done&&!q.out&&!q.fall&&q.s-p.s>near&&q.s-p.s<far&&abs(q.x-p.x)<BOOST.draftAside)
   if(p.draft)p.e=min(100,p.e+step*BOOST.draft)
   p.flow=min(1,(p.flow||0)+step/FLOW.build)
  }
  if(!g.wormhole&&recover&&!p.recoverHeld&&p.immune<=0){p.x=p.dx=p.steer=0;p.v*=.45;p.immune=1;p.turbo=0}
  p.recoverHeld=!!recover
  // A jammed drive (EMP) cannot boost until it recovers.
  p.fire=p.turbo>0||!!boost&&p.e>1&&gas>0&&brake<.1&&!(p.jam>g.t)
  p.e=clamp(p.e+step*(p.fire&&p.turbo<=0?-cost:boost?0:g.wormhole?BOOST.refill:3),0,100)
  let k=c.at(p.s).k
  if(g.wormhole&&!inputs[p.i])top*=rivalPace(g,p)
  if(g.wormhole)top*=1+FLOW.top*(p.flow||0)
  let cap=top*(p.fire?1.54:1)*(.46+.54*gas)-abs(slide)*24
  // Ease into the limiter, retaining momentum as the boost fades.
  const launch=1+.19*max(0,1-p.v/165)
  const drive=gas*acc*launch*(p.fire?2.7:1)*(1-.82*brake)
  const resistance=drag*p.v+(gas?0:22)+abs(slide)*15
  const fall=p.v>cap?min(214,(p.v-cap)*6+drive):0
  p.v=clamp(p.v+step*(drive-brake*181-resistance-fall),0,cap+max(0,p.v-cap))
  if(p.v>cap&&p.v<cap+3)p.v=cap
  const request=clamp(a+slide*.8,-1,1)
  let steer=p.steer=(p.steer||0)+(request-(p.steer||0))*step*(slide?31:request?20:30)
  p.dx+=(steer*hand*(1+abs(slide)*(drift-1))-k*min(58,p.v*p.v*.00048)-p.dx)*step*stab*(p.ice>g.t?.38:1)
  p.x+=p.dx*step*min(1,p.v*.04)
  if(abs(p.x)>c.w-2.8){p.x=Math.sign(p.x)*(c.w-2.95);p.dx*=-.55;hit(g,p,14)}
  let before=p.s;p.s+=p.v*step
  const item=c.items?.[p.itemIndex||0]
  if(item&&before<item.s&&p.s>=item.s){
   const index=p.itemIndex||0
   p.itemIndex=index+1
   if(abs(p.x-item.x)<8&&!((g.taken||={})[index]>g.t)){
    g.taken[index]=g.t+POD_RESPAWN
    // No pod is wasted: an empty bay takes the item, a full bay is overcharged and topped up.
    const behind=cars.filter(q=>!q.out&&q.s>p.s).length,trailing=cars.length>=4&&behind>=cars.length-Math.ceil(cars.length/3)
    if(!p.stored){p.stored=p.pickup=item.kind;p.charge=trailing?2:1}
    else{p.charge=2;p.e=min(100,p.e+30);p.pickup='Overcharge'}
    p.pickupAt=g.t
   }
  }
  let z=c.zones[p.zone%20],gate=z.s+floor(p.zone/20)*c.length
  if(before<gate&&p.s>=gate){
   p.zone++
   if(abs(p.x-z.x)<=z.b){
    if(z.kind==='pad'||z.kind==='warp')p.turbo=z.kind==='warp'?2:1.1
    if(z.kind==='heal'){p.h=min(shield,p.h+repair);p.e=min(100,p.e+42)}
    if(z.kind==='jump'){p.jump=g.t+.94;p.air=.94}
    if(z.kind==='jumpwell'){
     if(p.fire||p.v>=specs[p.ship[0]-1][0]*JUMP.speed){
      p.jump=g.t+JUMP.air;p.air=JUMP.air;p.v*=JUMP.bonus;p.e=min(100,p.e+BOOST.clean);p.cleared=(p.cleared||0)+1
      mark(g,{kind:'jump-clear',by:p.i,to:p.i,s:p.s,x:p.x})
     }else{
      const shielded=p.active?.kind==='Aegis'&&p.active.until>g.t
      p.fall={at:g.t,until:g.t+JUMP.fall[+shielded],to:gate+JUMP.gap,x:p.x};p.guard=p.fall.until+JUMP.immune
      p.s=gate;p.v=0;p.turbo=0;p.flow=0
      mark(g,{kind:'jump-fall',by:p.i,to:p.i,s:gate,x:p.x})
     }
    }
    if(z.kind==='ice')p.ice=g.t+2
    if(z.kind==='well')hit(g,p,52)
    if(z.kind==='meteor')hit(g,p,33)
    if(z.kind==='danger'||z.kind==='beam'&&sin(g.t*2)>0)hit(g,p,24)
   }else if(g.wormhole&&['well','meteor','danger','beam'].includes(z.kind)&&abs(p.x-z.x)<=z.b+BOOST.nearBy){
    // A near miss: past a hazard by a ship's width, untouched.
    p.e=min(100,p.e+BOOST.near);p.near=g.t;mark(g,{kind:'near',by:p.i,to:p.i,s:p.s,x:p.x})
   }
  }
  if(!p.out&&p.s>=(p.lap+1)*c.length&&p.zone===(p.lap+1)*20){
   let finish=g.t-(p.s-(p.lap+1)*c.length)/max(1,p.v)
   p.last=finish-p.start;p.best=min(p.best||Infinity,p.last);p.start=finish
   if(++p.lap===g.laps&&g.mode!=='Practice')p.done=finish
  }
  // All cars advance first. Minimize relative separation over this tick to catch passes.
 }
 if(g.wormhole)ordnance(g)
 for(let p of cars)if(!p.out&&!p.done&&!p.fall)for(let q of cars)if(q.i<p.i&&!q.out&&!q.done&&!q.fall){
   const ds=p.s-q.s,dv=p.v-q.v,back=clamp(ds*dv/(dv*dv+.000001),0,step)
   if(abs(ds-back*dv)>=6||abs(p.x-q.x-back*(p.dx-q.dx))>=4.4)continue
   let n=p.x>=q.x?1:-1;p.dx=23*n;q.dx=-23*n
   if(p.immune<=0&&q.immune<=0){hit(g,p,5);hit(g,q,5)}
  }
}
// A rolling wormhole lap is optional. Once every rival is home, a pilot who has not
// finished within the grace period is classified last so the flight can continue.
export const FIELD_GRACE=45
export function fieldHome(g,me=0,grace=FIELD_GRACE){
 const p=g.cars[me],rivals=g.cars.filter(c=>c!==p)
 if(!rivals.length||p.done||p.out||rivals.some(c=>!c.done&&!c.out))return false
 return g.t>=max(...rivals.map(c=>c.done||c.out))+grace
}
export function order(g){return [...g.cars].sort((a,b)=>a.out||b.out?(b.out||Infinity)-(a.out||Infinity):a.done||b.done?(a.done||Infinity)-(b.done||Infinity):b.s-a.s)}
