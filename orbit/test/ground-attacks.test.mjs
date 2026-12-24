import test from 'node:test'
import assert from 'node:assert/strict'
import {HOSTILE,PILOT,KITS,KEEPER,REST,OUTPOST,worldFor,expedition,stepExpedition} from '../../server/expedition-sim.js'

// One hostile `gap` metres north of the pilot on the open centre lane of Kestrel IX.
function arena(type,gap,kit='wraith',stage=1){
 const g=expedition(kit,stage);g.phase='active';g.spawnAt=0
 g.player.x=0;g.player.z=5
 const max=type==='elite'?146:type==='guard'?58:46
 const e={stage,variant:(stage-1)%3,id:++g.serial,type,x:0,z:5-gap,hp:max,max,phase:1,next:0,hit:0,warn:null}
 g.enemies=[e]
 return {g,e,p:g.player}
}
const run=(g,input,done,limit=400)=>{for(let i=0;i<limit&&!done();i++)stepExpedition(g,typeof input==='function'?input():input);assert(done(),'state reached')}

test('every regular wave mixes at least two kinds of hostile, on every world',()=>{
 for(const stage of [1,2,3])for(const group of worldFor(stage).groups){
  if(group.some(([kind])=>kind==='keeper'))continue
  assert(new Set(group.map(([kind])=>kind)).size>=2,worldFor(stage).id)
 }
})

test('guard: a marked lane, a charge that a side step clears, then an exposed recovery',()=>{
 const C=HOSTILE.charge
 let {g,e,p}=arena('guard',5)
 run(g,REST,()=>e.warn)
 assert.equal(e.warn.kind,'charge');assert.equal(e.warn.at-g.tick,C.lead)
 assert(e.warn.areas.length>=4&&e.warn.areas.every(a=>a.r===C.lane))
 assert(Math.abs(e.warn.length-(5+C.over))<1e-9)
 const lane={...e.warn.to}
 run(g,REST,()=>e.open>g.tick)
 assert.equal(p.hp,p.max-9,'standing in the lane is hit once')
 assert(Math.hypot(e.x-lane.x,e.z-lane.z)<2.6,'the charge ends near the marked end')
 assert.equal(e.open-g.tick,C.rest)
 const hp=e.hp;p.ready[0]=0;p.x=e.x;p.z=e.z+6;stepExpedition(g,{x:0,z:0,buttons:1})
 assert.equal(hp-e.hp,Math.round(KITS.wraith.knife.damage*KEEPER.exposed),'recovering guards take the exposed bonus')
 ;({g,e,p}=arena('guard',5))
 run(g,REST,()=>e.warn)
 run(g,{x:1,z:0,buttons:0},()=>e.open>g.tick)
 assert.equal(p.hp,p.max,'walking out of the lane avoids the charge')
})

test('sentry: three aimed bolts, stopped by a column, and a mortar on every third attack',()=>{
 const B=HOSTILE.burst
 let {g,e,p}=arena('sentry',6)
 run(g,REST,()=>e.warn)
 assert.equal(e.warn.kind,'burst');assert.equal(e.warn.at-g.tick,B.lead);assert.deepEqual(e.warn.areas,[])
 let fired=0,seen=new Set()
 run(g,()=>{for(const b of g.shots||[])seen.add(b.id);return REST},()=>!e.warn&&!e.volley&&!(g.shots||[]).length&&seen.size>0)
 fired=seen.size
 assert.equal(fired,B.bolts)
 assert.equal(p.max-p.hp,2*B.damage,'a pilot who stands still takes the first and third bolt')
 ;({g,e,p}=arena('sentry',6))
 run(g,REST,()=>e.warn)
 run(g,{x:1,z:0,buttons:0},()=>!e.warn&&!e.volley&&!(g.shots||[]).length&&g.tick>60)
 assert.equal(p.hp,p.max,'strafing across the line of fire avoids every bolt')
 // A bolt flying into a refinery column is removed there.
 ;({g,e,p}=arena('sentry',6))
 const [ox,oz,r]=OUTPOST.obstacles[2]
 g.shots=[{id:99,x:ox-r-2,z:oz,vx:B.speed,vz:0,end:g.tick+B.life,source:'sentry'}]
 p.x=ox+r+1.2;p.z=oz;e.next=1e9
 for(let i=0;i<B.life;i++)stepExpedition(g,REST)
 assert.equal(g.shots.length,0);assert.equal(p.hp,p.max,'cover stops bolts')
 // Third attack.
 ;({g,e,p}=arena('sentry',6));p.max=p.hp=1e6
 const kinds=[]
 for(let i=0;i<3;i++){run(g,REST,()=>e.warn);kinds.push(e.warn.kind);run(g,REST,()=>!e.warn&&!e.volley)}
 assert.deepEqual(kinds,['burst','burst','mortar'])
})

test('elite: leaps onto a marked circle from range, sweeps a marked arc up close, and recovers exposed after a leap',()=>{
 const L=HOSTILE.leap,S=HOSTILE.sweep
 let {g,e,p}=arena('elite',7)
 run(g,REST,()=>e.warn)
 assert.equal(e.warn.kind,'leap');assert.equal(e.warn.at-g.tick,L.lead)
 assert.deepEqual(e.warn.areas,[{x:p.x,z:p.z,r:L.r}])
 const from={x:e.x,z:e.z}
 run(g,REST,()=>g.tick===e.warn.at-L.air)
 assert.deepEqual({x:e.x,z:e.z},from,'on the ground until the jump')
 run(g,REST,()=>!e.warn)
 assert(Math.hypot(e.x-p.x,e.z-p.z)<L.r,'lands inside the marked circle')
 assert.equal(p.hp,p.max-15);assert.equal(e.open-g.tick,L.rest)
 ;({g,e,p}=arena('elite',7))
 run(g,REST,()=>e.warn)
 run(g,{x:1,z:0,buttons:0},()=>!e.warn)
 assert.equal(p.hp,p.max,'leaving the circle avoids the slam')
 ;({g,e,p}=arena('elite',3))
 run(g,REST,()=>e.warn)
 assert.equal(e.warn.kind,'sweep');assert.equal(e.warn.at-g.tick,S.lead);assert.equal(e.warn.reach,S.reach)
 run(g,REST,()=>!e.warn)
 assert.equal(p.hp,p.max-15,'in front and in reach is hit')
 assert(g.events.some(o=>o.kind==='sweep'&&o.hit&&o.half===S.half))
 ;({g,e,p}=arena('elite',3))
 run(g,REST,()=>e.warn)
 p.x=e.x;p.z=e.z-3;p.inv=0  // behind the arc when it lands
 run(g,REST,()=>!e.warn)
 assert.equal(p.hp,p.max,'behind the elite is safe')
})

test('pilots: the Wraith\'s blade chain, the Vanguard\'s rail shot every fifth round, the Bulwark\'s shoulder charge',()=>{
 const K=KITS.wraith.blade,R=PILOT.rail,C=KITS.vanguard.carbine.damage
 // Blade: 10, 12, then 22 with a stagger. Hostiles are held so only the pilot acts.
 let {g,e,p}=arena('elite',2.6);e.next=1e9;e.stun=1e9
 const hit=()=>{const hp=e.hp;run(g,{x:0,z:0,buttons:1},()=>e.hp<hp,40);return hp-e.hp}
 assert.deepEqual([hit(),hit(),hit()],K.hits)
 assert.deepEqual(g.events.filter(o=>o.kind==='slash').map(o=>o.step).slice(-1),[3])
 assert.equal(p.chain,0)
 // The finisher cleaves a second hostile in the arc and breaks its wind-up.
 ;({g,e,p}=arena('elite',2.6));e.next=1e9;e.stun=1e9
 const other={...e,id:++g.serial,type:'sentry',x:1.6,z:3.2,hp:46,max:46,stun:0,next:1e9,warn:{kind:'mortar',at:1e9,areas:[]}}
 g.enemies.push(other);p.chain=2;p.chainAt=g.tick+K.keep
 stepExpedition(g,{x:0,z:0,buttons:1})
 assert.equal(other.hp,46-22);assert.equal(other.warn,null);assert(other.stun>g.tick)
 // Rail: rounds 1-4 are ordinary, the fifth doubles and passes through the line.
 ;({g,e,p}=arena('sentry',8,'vanguard'));e.next=1e9;e.stun=1e9;e.hp=e.max=1000
 const behind={...e,id:++g.serial,z:e.z-2,hp:1000,max:1000};g.enemies.push(behind)
 const shots=[]
 for(let i=0;i<5;i++){const hp=e.hp;run(g,{x:0,z:0,buttons:1},()=>e.hp<hp,40);shots.push(hp-e.hp)}
 assert.deepEqual(shots,[C,C,C,C,C*R.damage])
 assert.equal(1000-behind.hp,C*R.damage,'the rail passes through to the hostile behind')
 assert(g.events.some(o=>o.kind==='rail'&&o.from))
 // An older page's 'warden' loadout is the Bulwark: slugs at range, every one the same.
 ;({g,e,p}=arena('sentry',8,'warden'));e.next=1e9;e.stun=1e9;e.hp=e.max=1000
 assert.equal(p.kit,'bulwark')
 const heavy=[]
 for(let i=0;i<3;i++){const hp=e.hp;run(g,{x:0,z:0,buttons:1},()=>e.hp<hp,40);heavy.push(hp-e.hp)}
 assert.deepEqual(heavy,Array(3).fill(KITS.bulwark.slug.damage))
 // Shoulder charge: the Bulwark's dodge strikes and staggers what it crosses.
 ;({g,e,p}=arena('guard',2.2,'bulwark'));e.next=1e9;e.warn={kind:'charge',at:1e9,areas:[],ux:0,uz:1,length:3,from:{x:0,z:0},to:{x:0,z:3}}
 p.ready[0]=1e9
 const hp=e.hp
 stepExpedition(g,{x:0,z:-1,buttons:2})
 assert.equal(hp-e.hp,KITS.bulwark.dodge.damage);assert.equal(e.warn,null,'the wind-up is broken')
 assert(g.events.some(o=>o.kind==='dashstrike'))
 // Every other pilot's dodge does no damage.
 ;({g,e,p}=arena('guard',2.2,'vanguard'));e.next=1e9
 stepExpedition(g,{x:0,z:-1,buttons:2})
 assert.equal(e.hp,e.max)
})

test('the Keeper cannot be staggered and keeps its own cycle',()=>{
 const g=expedition('scout',1);g.phase='active';g.wave=2;g.spawnAt=1
 stepExpedition(g,REST)
 const k=g.enemies.find(e=>e.type==='keeper');g.enemies=[k];k.x=0;k.z=-10;k.next=g.tick
 g.player.x=0;g.player.z=-5;g.player.max=g.player.hp=1e6
 run(g,REST,()=>k.warn)
 const warn=k.warn
 g.player.chain=2;g.player.chainAt=g.tick+99;g.player.ready[0]=0
 stepExpedition(g,{x:0,z:0,buttons:1})
 assert.equal(k.warn,warn);assert.equal(k.stun,undefined)
})

test('a visit saved by an older build resumes: plain wind-ups resolve as announced and a mid-fight save replays identically',()=>{
 // Old shape: no kind on the warning, no shots, no chain or heat on the pilot.
 const {g,e,p}=arena('guard',1.5)
 e.warn={at:g.tick+10,areas:[{x:p.x,z:p.z,r:1.52}]}
 for(let i=0;i<10;i++)stepExpedition(g,REST)
 assert.equal(e.warn,null);assert.equal(p.hp,p.max-9);assert.equal(e.dash,undefined)
 // Round trip through JSON at every tenth tick of a whole fight.
 const drive=s=>{const q=s.player,t=s.enemies[0]||q,x=t.x-q.x,z=t.z-q.z,d=Math.hypot(x,z),m=d>3?1/d:0;return {x:x*m,z:z*m,buttons:15}}
 for(const stage of [1,2,3]){
  let a=expedition('scout',stage),b=expedition('scout',stage);a.phase=b.phase='active'
  for(let i=0;i<1500&&a.phase==='active';i++){
   stepExpedition(a,drive(a));stepExpedition(b,drive(b))
   if(i%10===0)b=JSON.parse(JSON.stringify(b))
  }
  assert.deepEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)),'stage '+stage)
 }
})
