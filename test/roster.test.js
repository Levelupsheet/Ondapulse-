// Directive V2.0 F-3: a roster that needs different answers. One golden run per type.
import test from 'node:test'
import assert from 'node:assert/strict'
import {ROSTER,KITS,HZ,REST,OUTPOST,wavesFor,worldFor,expedition,stepExpedition} from '../server/expedition-sim.js'

const HP={guard:58,sentry:46,elite:146,shieldbearer:92,lobber:50,stalker:60,swarmling:14,sapper:18,warder:72}
function arena(type,gap,kit='vanguard'){
 const g=expedition(kit,1);g.phase='active';g.spawnAt=0
 const p=g.player;p.x=0;p.z=5
 const e=unit(g,type,0,5-gap)
 g.enemies=[e]
 return {g,e,p}
}
function unit(g,type,x,z){
 const e={stage:1,variant:0,id:++g.serial,type,x,z,hp:HP[type],max:HP[type],phase:1,next:0,hit:0,warn:null}
 if(type==='shieldbearer'){e.shield=ROSTER.shieldbearer.shield;e.yaw=0}
 if(type==='stalker')e.cloak=1
 return e
}
const until=(g,done,input=REST,limit=400)=>{for(let i=0;i<limit&&!done();i++)stepExpedition(g,input);assert(done(),'state reached')}

test('stage 1 is the authored world; one new type arrives a stage, six kinds by stage 6',()=>{
 assert.deepEqual(wavesFor(1),OUTPOST.groups)
 const order=['swarmling','shieldbearer','lobber','stalker','sapper','warder'],seen=new Set()
 for(let stage=1;stage<=12;stage++){
  const waves=wavesFor(stage),kinds=waves.flat().map(([kind])=>kind)
  if(stage>=2&&stage<=7)assert(waves[0].some(([kind])=>kind===order[stage-2]),order[stage-2]+' arrives on stage '+stage)
  for(const k of kinds){assert(HP[k]||k==='keeper',k);if(stage<=6)seen.add(k)}
  for(const [,x,z] of waves.flat())assert(Math.abs(x)<=13&&Math.abs(z)<=20)
  assert.equal(waves.length,worldFor(stage).groups.length);assert(waves.at(-1).every(([kind])=>kind==='keeper'))
  assert.equal(wavesFor(stage),waves,'the same table every time')
 }
 seen.delete('keeper');assert(seen.size>=6,[...seen].join())
 assert.equal(wavesFor(2)[0].filter(([kind])=>kind==='swarmling').length,ROSTER.swarmling.pack)
})

test('shieldbearer: the shield soaks hits from the front, a hit from behind lands, a broken shield leaves it open',()=>{
 const S=ROSTER.shieldbearer
 let {g,e,p}=arena('shieldbearer',6);e.next=1e9
 const yaw=()=>Math.atan2(p.x-e.x,p.z-e.z)
 e.yaw=yaw();stepExpedition(g,{x:0,z:0,buttons:1})
 assert.equal(e.hp,e.max);assert.equal(e.shield,S.shield-KITS.vanguard.carbine.damage);assert(g.events.some(o=>o.kind==='block'))
 // Behind it: the same shot is damage.
 ;({g,e,p}=arena('shieldbearer',6));e.next=1e9;e.stun=0
 e.yaw=Math.atan2(p.x-e.x,p.z-e.z)+Math.PI;p.ready[0]=0
 stepExpedition(g,{x:0,z:0,buttons:1})
 assert.equal(e.max-e.hp,KITS.vanguard.carbine.damage)
 // Enough on the shield and it breaks; while it reels everything lands.
 ;({g,e,p}=arena('shieldbearer',6));e.next=1e9;e.shield=5;e.yaw=Math.atan2(p.x-e.x,p.z-e.z)
 stepExpedition(g,{x:0,z:0,buttons:1})
 assert.equal(e.shield,0);assert(e.stun>g.tick);assert(g.events.some(o=>o.kind==='shieldbreak'))
 p.ready[0]=0;stepExpedition(g,{x:0,z:0,buttons:1})
 assert(e.hp<e.max)
 // Burning ground is not stopped by a shield.
 ;({g,e,p}=arena('shieldbearer',6,'ember'));e.next=1e9;e.yaw=Math.atan2(p.x-e.x,p.z-e.z);p.ready[0]=1e9
 stepExpedition(g,{x:0,z:0,buttons:4})
 for(let i=0;i<KITS.ember.meteor.fall;i++){e.x=0;e.z=-1;stepExpedition(g,REST)}
 assert(e.hp<e.max);assert.equal(e.shield,S.shield)
 // Up close it bashes on a marked arc.
 ;({g,e,p}=arena('shieldbearer',2));p.max=p.hp=1e6
 until(g,()=>e.warn?.kind==='bash');until(g,()=>p.hp<1e6)
 assert.equal(1e6-p.hp,11)
})

test('lobber: keeps its distance and lobs a canister that leaves caustic ground',()=>{
 const L=ROSTER.lobber
 const {g,e,p}=arena('lobber',7);p.max=p.hp=1e6
 until(g,()=>e.warn?.kind==='lob')
 const mark=e.warn.areas[0];assert.equal(mark.r,L.lob.r);assert.deepEqual([mark.x,mark.z],[p.x,p.z])
 until(g,()=>g.pools?.length===1)
 assert.equal(1e6-p.hp,8,'the canister itself');assert(g.events.some(o=>o.kind==='pool'))
 const before=p.hp;e.next=1e9
 for(let i=0;i<L.pool.every*3;i++)stepExpedition(g,REST)
 assert(before-p.hp>=L.pool.damage,'standing in it keeps hurting')
 for(let i=0;i<L.pool.life;i++)stepExpedition(g,REST)
 assert.equal(g.pools.length,0)
 const near=arena('lobber',2.5);near.e.next=1e9
 const gap=Math.hypot(near.p.x-near.e.x,near.p.z-near.e.z)
 for(let i=0;i<20;i++)stepExpedition(near.g,REST)
 assert(Math.hypot(near.p.x-near.e.x,near.p.z-near.e.z)>gap,'it backs away')
})

test('stalker: cloaked from auto-aim, pounces on a short warning, any damage reveals it',()=>{
 const R=ROSTER.stalker
 let {g,e,p}=arena('stalker',3.5);e.next=1e9;p.max=p.hp=1e6
 stepExpedition(g,{x:0,z:0,buttons:1})
 assert.equal(e.cloak,1);assert.equal(e.hp,e.max,'nothing to aim at')
 e.next=0;until(g,()=>e.warn?.kind==='pounce')
 assert.equal(e.cloak,0);assert.equal(e.warn.at-g.tick,R.pounce.lead)
 until(g,()=>p.hp<1e6);assert.equal(1e6-p.hp,13);assert(e.open>g.tick)
 // An area skill finds it while it is unseen.
 ;({g,e,p}=arena('stalker',3,'ember'));e.next=1e9;p.ult=900;e.hp=e.max=500
 stepExpedition(g,{x:0,z:0,buttons:16})
 for(let i=0;i<KITS.ember.nova.spread;i++)stepExpedition(g,REST)
 assert(e.hp<e.max);assert.equal(e.cloak,0)
})

test('swarmlings lunge and are weak alone; a sapper arms, explodes and catches its own side',()=>{
 let {g,e,p}=arena('swarmling',1.6);p.max=p.hp=1e6
 until(g,()=>e.warn?.kind==='lunge');until(g,()=>p.hp<1e6)
 assert.equal(1e6-p.hp,4)
 p.ready[0]=0;e.warn=null;e.next=1e9
 stepExpedition(g,{x:0,z:0,buttons:1});stepExpedition(g,REST)
 p.ready[0]=0;stepExpedition(g,{x:0,z:0,buttons:1})
 assert.equal(g.enemies.length,0,'two carbine rounds')
 // Sapper: flies straight over a column, arms beside the pilot, and its blast hurts a guard.
 ;({g,e,p}=arena('sapper',8));p.max=p.hp=1e6
 p.x=-8;p.z=8;e.x=-8;e.z=16      // the column at (-8,12) is between them
 const guard=unit(g,'guard',-8,8+1.2);guard.next=1e9;guard.stun=1e9;g.enemies.push(guard)
 until(g,()=>e.warn?.kind==='arm')
 assert(Math.hypot(e.x-p.x,e.z-p.z)<=ROSTER.sapper.arm.inside+.01)
 until(g,()=>!g.enemies.includes(e))
 assert.equal(1e6-p.hp,16);assert.equal(guard.max-guard.hp,ROSTER.sapper.arm.friendly);assert(g.events.some(o=>o.kind==='blast'))
 // Shot down first, it does nothing.
 ;({g,e,p}=arena('sapper',6));p.max=p.hp=1e6
 for(let i=0;i<40&&g.enemies.length;i++){stepExpedition(g,{x:0,z:0,buttons:1})}
 assert.equal(g.enemies.length,0);assert.equal(p.hp,1e6)
})

test('warder: its tether makes another hostile hard to hurt until the warder is staggered; it fires a slow orb',()=>{
 const T=ROSTER.warder.tether
 const {g,e,p}=arena('warder',9);p.max=p.hp=1e6;e.next=1e9
 const guard=unit(g,'guard',0,p.z-5);guard.next=1e9;guard.stun=1e9;g.enemies.push(guard)
 stepExpedition(g,REST)
 assert.equal(e.tether,guard.id);assert(guard.guarded>g.tick)
 p.ready[0]=0;stepExpedition(g,{x:0,z:0,buttons:1})
 assert.equal(guard.max-guard.hp,Math.round(KITS.vanguard.carbine.damage*T.guard))
 for(let i=0;i<T.every*2;i++)stepExpedition(g,REST)
 assert.equal(guard.hp,guard.max,'it heals what it guards')
 e.stun=g.tick+60;stepExpedition(g,REST);stepExpedition(g,REST)
 p.ready[0]=0;p.heat=0;stepExpedition(g,{x:0,z:0,buttons:1})
 assert.equal(guard.max-guard.hp,KITS.vanguard.carbine.damage,'a staggered warder guards nothing')
 e.stun=0;e.next=0;guard.hp=0;g.enemies=[e]
 until(g,()=>e.warn?.kind==='orb');until(g,()=>g.shots?.length===1)
 const orb=g.shots[0];assert.equal(Math.hypot(orb.vx,orb.vz).toFixed(2),ROSTER.warder.orb.speed.toFixed(2))
 until(g,()=>p.hp<1e6);assert.equal(1e6-p.hp,9)
})

test('a guard swipes at contact, an elite\'s grab holds a pilot in place, a sentry shifts after firing',()=>{
 let {g,e,p}=arena('guard',1.6);p.max=p.hp=1e6
 until(g,()=>e.warn);assert.equal(e.warn.kind,'sweep');assert.equal(e.warn.at-g.tick,ROSTER.swipe.lead)
 until(g,()=>p.hp<1e6);assert.equal(1e6-p.hp,Math.round(9*ROSTER.swipe.scale))
 ;({g,e,p}=arena('elite',2.6));p.max=p.hp=1e6;e.n=ROSTER.grab.every-1
 until(g,()=>e.warn);assert.equal(e.warn.kind,'grab')
 until(g,()=>p.root>g.tick)
 assert.equal(1e6-p.hp,ROSTER.grab.damage);assert(g.events.some(o=>o.kind==='grab'&&o.hit))
 const at={x:p.x,z:p.z};e.next=1e9;e.warn=null
 stepExpedition(g,{x:1,z:0,buttons:2})
 assert.deepEqual({x:p.x,z:p.z},at,'held: no step and no dodge')
 // A dodge on the tell avoids it.
 ;({g,e,p}=arena('elite',2.6));p.max=p.hp=1e6;e.n=ROSTER.grab.every-1
 until(g,()=>e.warn?.kind==='grab');until(g,()=>e.warn.at-g.tick===1)
 stepExpedition(g,{x:1,z:0,buttons:2})
 assert.equal(p.hp,1e6);assert(!(p.root>g.tick))
 ;({g,e,p}=arena('sentry',6));p.max=p.hp=1e6
 until(g,()=>e.volley);until(g,()=>!e.volley)
 const x=e.x;for(let i=0;i<20;i++)stepExpedition(g,REST)
 assert(Math.abs(e.x-x)>.5,'it moved sideways')
})

test('every fourth kill drops a health orb that a hurt pilot picks up',()=>{
 const g=expedition('vanguard',1);g.phase='active';g.spawnAt=0
 const p=g.player;p.hp=50
 g.enemies=[0,1,2,3].map(i=>{const e=unit(g,'guard',p.x+i-1.5,p.z-5);e.next=1e9;e.stun=1e9;e.hp=1;return e})
 g.enemies.push(Object.assign(unit(g,'elite',0,-10),{next:1e9,stun:1e9}))
 for(let i=0;i<80&&g.enemies.length>1;i++)stepExpedition(g,{x:0,z:0,buttons:1})
 assert.equal(g.kills,4);assert.equal(g.orbs.length,1)
 const orb=g.orbs[0];p.x=orb.x;p.z=orb.z;p.regenAt=1e9
 const hp=p.hp;stepExpedition(g,REST)
 assert.equal(p.hp,hp+ROSTER.orb.heal);assert.equal(g.orbs.length,0)
 assert.equal(HZ,30)
})
