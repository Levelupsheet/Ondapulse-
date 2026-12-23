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
// Embedded race rivals: throttle at level 0, gain per level, loss per grid place, boost reluctance.
export const FIELD={gas:.915,perLevel:.022,ease:[0,.03,.11,.24,.36],boost:.26,lift:[.34,.5,.1],top:[.943,.007]}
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
  const use=!!p.stored&&(p.stored==='EMP'?g.cars.some(q=>q!==p&&q.s>=p.s&&q.s-p.s<265):p.stored==='Aegis'?danger&&d<430:sharp<.55)
  // Rivals ease off by a fixed amount each, so the field strings out instead of
  // arriving as one pack. The numbers come from the race's own tuning table.
  // They also lift into a sharp bend, more the further back they started, so a pilot
  // who holds the line gains through a technical section.
  const f=g.field||FIELD,pace=f.gas+f.perLevel*l-f.ease[(p.i+4)%5]-max(0,sharp-f.lift[0])*(f.lift[1]+f.lift[2]*((p.i+4)%5))
  return [steer,clamp(pace+.025*sin(t+p.i),.5,1),0,p.e>14&&sharp<.4&&sin(t*.88+p.i)>f.boost-l*.08,0,use]
 }
 return [steer,clamp(.63+l*.084+.041*sin(p.i*12+t*.5)-abs(near.k)*.18,.45,1),sharp>.71&&p.v>218?.52:0,p.e>21+p.i*2&&sharp<.32&&sin(t*1.2+p.i)> .52-l*.12,drift,0]
}
function hit(g,p,d){
 if(p.immune>0)return
 p.h-=d/specs[p.ship[0]-1][9];p.hits++;p.immune=.55;p.v*=.79
 if(p.h<=0){
  if(g.mode==='Survival'){p.out=g.t;return}
  p.x=p.dx=p.steer=p.turbo=0;p.h=54;p.immune=2;p.v=68
 }
}
export function tick(g,inputs=[]){
 const {c,cars}=g;g.t+=step
 for(let p of cars){
  if(p.done||p.out)continue
  let [a,gas,brake,boost,slide,recover]=inputs[p.i]||bot(g,p)
  let [top,acc,hand,drift,stab,cost,shield,repair,drag]=specs[p.ship[0]-1]
  p.immune-=step;p.turbo-=step
  if(g.wormhole){
   if(recover&&!p.recoverHeld&&p.stored){
    const kind=p.stored;p.stored=null;p.used=kind;p.usedAt=g.t
    if(kind==='Aegis'){p.immune=5;p.h=min(shield,p.h+25)}
    if(kind==='Hyperdrive'){p.turbo=3;p.e=100}
    if(kind==='EMP'){
     for(const rival of cars)if(rival!==p&&rival.immune<=0&&abs(rival.s-p.s)<300){
      rival.v*=.44;rival.turbo=0;rival.immune=1
     }
     p.e=min(100,p.e+35)
    }
   }
   const zone=c.zones[p.zone%20],d=zone.s-p.s
   if(zone.kind==='well'&&d>=0&&d<330&&p.immune<=0)
    p.dx+=Math.sign(zone.x-p.x)*step*125*(1-d/330)
  }
  if(!g.wormhole&&recover&&!p.recoverHeld&&p.immune<=0){p.x=p.dx=p.steer=0;p.v*=.45;p.immune=1;p.turbo=0}
  p.recoverHeld=!!recover
  p.fire=p.turbo>0||!!boost&&p.e>1&&gas>0&&brake<.1
  p.e=clamp(p.e+step*(p.fire&&p.turbo<=0?-cost:boost?0:3),0,100)
  let k=c.at(p.s).k
  if(g.wormhole&&!inputs[p.i]){const f=g.field||FIELD;top*=f.top[0]+g.level*f.top[1]}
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
   p.itemIndex=(p.itemIndex||0)+1
   if(!p.stored&&abs(p.x-item.x)<8){
    p.stored=p.pickup=item.kind;p.pickupAt=g.t
   }
  }
  let z=c.zones[p.zone%20],gate=z.s+floor(p.zone/20)*c.length
  if(before<gate&&p.s>=gate){
   p.zone++
   if(abs(p.x-z.x)<=z.b){
    if(z.kind==='pad'||z.kind==='warp')p.turbo=z.kind==='warp'?2:1.1
    if(z.kind==='heal'){p.h=min(shield,p.h+repair);p.e=min(100,p.e+42)}
    if(z.kind==='jump')p.jump=g.t+.94
    if(z.kind==='ice')p.ice=g.t+2
    if(z.kind==='well')hit(g,p,52)
    if(z.kind==='meteor')hit(g,p,33)
    if(z.kind==='danger'||z.kind==='beam'&&sin(g.t*2)>0)hit(g,p,24)
   }
  }
  if(!p.out&&p.s>=(p.lap+1)*c.length&&p.zone===(p.lap+1)*20){
   let finish=g.t-(p.s-(p.lap+1)*c.length)/max(1,p.v)
   p.last=finish-p.start;p.best=min(p.best||Infinity,p.last);p.start=finish
   if(++p.lap===g.laps&&g.mode!=='Practice')p.done=finish
  }
  // All cars advance first. Minimize relative separation over this tick to catch passes.
 }
 for(let p of cars)if(!p.out&&!p.done)for(let q of cars)if(q.i<p.i&&!q.out&&!q.done){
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
