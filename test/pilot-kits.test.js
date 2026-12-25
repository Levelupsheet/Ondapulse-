// Directive V2.0 package C: four pilots, four kits. The balance is held by test, not by feel.
import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {KITS,PILOT_IDS,ULT,HZ,kitOf,controls,expedition,stepExpedition,walkingRoute} from '../server/expedition-sim.js'
import {parseExpedition} from '../server/expedition.js'
import {visit as fly} from './ground-pilots.js'
import {PILOTS} from '../orbit/src/pilots.js'

const RUN='0f8fad5b-d9cb-469f-a165-70867728950e'
// One hostile that never acts or dies, kept `gap` metres from the pilot's reach.
function dummy(kit,gap,upgrades={}){
 const g=expedition(kit,1,upgrades);g.phase='active';g.spawnAt=0
 const e={stage:1,variant:0,id:++g.serial,type:'elite',x:0,z:g.player.z-gap-1.52,hp:1e9,max:1e9,phase:1,next:1e9,hit:0,warn:null,stun:1e9}
 g.enemies=[e]
 return {g,e,p:g.player}
}
const hold=(g,e,p,gap)=>{e.stun=1e9;e.next=1e9;e.x=p.x;e.z=p.z-gap-1.52}
function sustained(kit,gap,seconds=60,buttons=29){
 const {g,e,p}=dummy(kit,gap)
 for(let i=0;i<seconds*HZ;i++){hold(g,e,p,gap);stepExpedition(g,{x:0,z:0,buttons})}
 return (1e9-e.hp)/seconds
}
// Walk at the nearest hostile, step sideways out of anything marked, use what `buttons` allows.
function visit(kit,stage,buttons=29,evade=true){
 const s=expedition(kit,stage);s.phase='active'
 for(let i=0;i<300*HZ&&(s.phase==='active'||s.phase==='return');i++){
  const p=s.player,back=s.phase==='return',{next,length}=walkingRoute(p,s.shard||s.pad||s.enemies[0]||p)
  let x=next.x-p.x,z=next.z-p.z
  const d=Math.hypot(x,z)||1;x/=d;z/=d
  const marked=evade&&(s.enemies.flatMap(e=>e.warn?.areas||[]).some(a=>Math.hypot(a.x-p.x,a.z-p.z)<a.r+.4)||(s.shots||[]).some(o=>Math.hypot(o.x-p.x,o.z-p.z)<2.2))
  if(marked)stepExpedition(s,{x:z,z:-x,buttons:buttons|2})
  else stepExpedition(s,length<=(back?1:3)?{x:0,z:0,buttons:back?0:buttons}:{x,z,buttons:back?0:buttons})
 }
 return s
}

test('the server\'s kits and the pilot list name the same four pilots',()=>{
 assert.deepEqual(PILOT_IDS,['vanguard','bulwark','wraith','ember'])
 assert.deepEqual(PILOTS.map(p=>p.id),PILOT_IDS)
 const other=new URL('../../SheeT/src/pilots.js',import.meta.url)
 // The hangar's copy lives in the other repository; it is compared when both are checked out.
 if(existsSync(other))assert.deepEqual([...readFileSync(other,'utf8').matchAll(/\{id:'(\w+)'/g)].map(m=>m[1]),PILOT_IDS)
 for(const id of PILOT_IDS){const p=expedition(id).player;assert.equal(p.kit,id);assert.equal(p.max,KITS[id].hp);assert.equal(p.ready.length,5)}
})

test('an older page still lands: two loadouts map to the first two pilots, three input fields are accepted',()=>{
 assert.equal(kitOf('scout'),'vanguard');assert.equal(kitOf('warden'),'bulwark');assert.equal(kitOf('nobody'),'vanguard')
 assert.equal(expedition('warden').player.max,155)
 const land=extra=>parseExpedition({action:'planet',runId:RUN,op:'land',stage:1,...extra})
 assert(land({loadout:'scout'}));assert(land({pilot:'ember'}))
 assert.equal(land({pilot:'ember',loadout:'scout'}),null);assert.equal(land({pilot:'mage'}),null);assert.equal(land({}),null)
 assert.deepEqual(controls({x:0,z:1,buttons:15}),{x:0,z:1,buttons:15})
 assert.deepEqual(controls({x:0,z:1,buttons:31,aim:255}),{x:0,z:1,buttons:31,aim:255})
 for(const bad of [{x:0,z:0,buttons:32},{x:0,z:0,buttons:1,aim:256},{x:0,z:0,buttons:1,aim:1.5},{x:0,z:0,buttons:1,aim:-1},{x:0,z:0,buttons:1,extra:1},{x:0,z:0,buttons:1,aim:1,extra:1}])assert.equal(controls(bad),null)
})

test('sustained damage on one target is within 10% across the four kits, each at its own range',()=>{
 const each={vanguard:sustained('vanguard',7),bulwark:sustained('bulwark',1.2),wraith:sustained('wraith',1.2),ember:(sustained('ember',1.2)+sustained('ember',7))/2}
 const mean=Object.values(each).reduce((a,b)=>a+b)/4
 for(const [kit,dps] of Object.entries(each))assert(Math.abs(dps-mean)<=mean*.1,kit+' '+dps.toFixed(1)+' against a mean of '+mean.toFixed(1))
})

test('every kit clears every world with its whole kit; none clears Kestrel IX on one held button',()=>{
 for(const kit of PILOT_IDS){
  {const s=visit(kit,1);assert.equal(s.phase,'extracted',kit+' stage 1');assert(s.tick<75*HZ,kit+' took '+s.tick/HZ+' s')}
  // The Marshal and the Matriarch (ground-v3) are not beaten by walking at them and stepping
  // sideways: these two worlds are flown by the competent script of test/ground-pilots.js.
  for(const stage of [2,3]){const s=fly(kit,stage,1,3);assert.equal(s.phase,'extracted',kit+' stage '+stage);assert(s.tick<180*HZ,kit+' took '+s.tick/HZ+' s')}
  for(const button of [1,2,4,8,16])assert.notEqual(visit(kit,1,button,false).phase,'extracted',kit+' on button '+button)
 }
})

test('the ultimate needs a full charge, charges from damage dealt and taken, and empties when used',()=>{
 for(const kit of PILOT_IDS){
  const {g,e,p}=dummy(kit,1.2)
  hold(g,e,p,1.2);stepExpedition(g,{x:0,z:0,buttons:16})
  assert.equal(g.zones?.length||0,0,kit);assert(!p.siege&&!p.flurry,kit)
  for(let i=0;i<40;i++){hold(g,e,p,1.2);stepExpedition(g,{x:0,z:0,buttons:1})}
  assert(p.ult>0&&p.ult<ULT,kit)
  p.ult=ULT;hold(g,e,p,1.2);stepExpedition(g,{x:0,z:0,buttons:16})
  assert(p.ult<ULT,kit+' spent it')
 }
 const g=expedition('vanguard',1);g.phase='active';g.spawnAt=0
 g.enemies=[{stage:1,variant:0,id:++g.serial,type:'sentry',x:0,z:6,hp:46,max:46,phase:1,next:0,hit:0,warn:{kind:'mortar',at:g.tick+1,areas:[{x:g.player.x,z:g.player.z,r:3}]}}]
 stepExpedition(g,{x:0,z:0,buttons:0})
 assert.equal(g.player.ult,3*(g.player.max-g.player.hp))
})

test('Vanguard: a frag lands after its flight, the drone marks, the lance strikes its painted line',()=>{
 const V=KITS.vanguard
 let {g,e,p}=dummy('vanguard',6)
 stepExpedition(g,{x:0,z:0,buttons:4})
 const at=1e9-e.hp
 assert.equal(at,0);assert(g.events.some(o=>o.kind==='frag'&&o.from))
 for(let i=0;i<V.frag.flight;i++){hold(g,e,p,6);stepExpedition(g,{x:0,z:0,buttons:0})}
 assert.equal(1e9-e.hp,V.frag.damage);assert(g.events.some(o=>o.kind==='blast'))
 ;({g,e,p}=dummy('vanguard',6))
 stepExpedition(g,{x:0,z:0,buttons:8})
 for(let i=0;i<V.drone.every;i++){hold(g,e,p,6);stepExpedition(g,{x:0,z:0,buttons:0})}
 assert(e.marked>g.tick);assert.equal(1e9-e.hp,V.drone.damage)
 const hp=e.hp;p.ready[0]=0;hold(g,e,p,6);stepExpedition(g,{x:0,z:0,buttons:1})
 assert.equal(hp-e.hp,Math.round(V.carbine.damage*V.drone.bonus),'a marked target takes more')
 ;({g,e,p}=dummy('vanguard',6));p.ult=ULT
 const side={...e,id:++g.serial,x:9.5,z:p.z};g.enemies.push(side)
 stepExpedition(g,{x:0,z:0,buttons:16})
 assert(g.events.some(o=>o.kind==='lancepaint'));assert.equal(e.hp,1e9)
 for(let i=0;i<V.lance.paint;i++)stepExpedition(g,{x:0,z:0,buttons:0})
 assert.equal(1e9-e.hp,V.lance.damage);assert.equal(side.hp,1e9,'only the painted line is struck')
})

test('Bulwark: bashes up close, a bastion stops bolts, the slam winds up, siege takes less damage',()=>{
 const B=KITS.bulwark
 let {g,e,p}=dummy('bulwark',1)
 stepExpedition(g,{x:0,z:0,buttons:1})
 assert.equal(1e9-e.hp,B.bash.damage);assert(g.events.some(o=>o.kind==='bash'))
 ;({g,e,p}=dummy('bulwark',6))
 stepExpedition(g,{x:0,z:0,buttons:4})
 assert(g.zones.some(z=>z.kind==='bastion'))
 g.shots=[{id:++g.serial,x:p.x,z:p.z-4,vx:0,vz:.5,end:g.tick+60,source:'sentry'}]
 const before=p.hp
 for(let i=0;i<20;i++){hold(g,e,p,6);stepExpedition(g,{x:0,z:0,buttons:0})}
 assert.equal(p.hp,before,'the bolt never arrives');assert.equal(g.shots.length,0)
 ;({g,e,p}=dummy('bulwark',1))
 p.ready[0]=1e9;stepExpedition(g,{x:0,z:0,buttons:8})
 assert(p.wind);assert.equal(e.hp,1e9)
 const z=p.z
 for(let i=0;i<B.slam.lead;i++){hold(g,e,p,1);stepExpedition(g,{x:1,z:0,buttons:0})}
 assert.equal(p.x,0,'rooted while it winds up');assert.equal(p.z,z);assert.equal(1e9-e.hp,B.slam.damage);assert.equal(p.wind,null)
 ;({g,e,p}=dummy('bulwark',6));p.ult=ULT
 stepExpedition(g,{x:0,z:0,buttons:16})
 assert(p.siege>g.tick)
 e.warn={kind:'mortar',at:g.tick+1,areas:[{x:p.x,z:p.z,r:3}]};e.stun=0;e.next=0;e.type='sentry'
 const full=p.hp;stepExpedition(g,{x:0,z:0,buttons:0})
 assert.equal(full-p.hp,Math.ceil(8*B.siege.taken))
})

test('Wraith: two blink charges that recharge, a veil that hides and doubles the next hit, a flurry of dashes',()=>{
 const W=KITS.wraith
 let {g,e,p}=dummy('wraith',6)
 p.ready[0]=1e9
 stepExpedition(g,{x:0,z:0,buttons:4})
 assert.equal(1e9-e.hp,W.blink.damage);assert.equal(p.charges,1);assert(Math.hypot(p.x-e.x,p.z-e.z)<3)
 for(let i=0;i<W.blink.gap;i++)stepExpedition(g,{x:0,z:0,buttons:0})
 stepExpedition(g,{x:0,z:0,buttons:4})
 assert.equal(p.charges,0);assert.equal(1e9-e.hp,2*W.blink.damage)
 for(let i=0;i<W.blink.gap+2;i++)stepExpedition(g,{x:0,z:0,buttons:4})
 assert.equal(1e9-e.hp,2*W.blink.damage,'no third blink')
 for(let i=0;i<W.blink.recharge;i++)stepExpedition(g,{x:0,z:0,buttons:0})
 assert(p.charges>=1)
 // A guard in charge range does nothing while the pilot is unseen; the next hit lands double.
 const s=expedition('wraith',1);s.phase='active';s.spawnAt=0
 const guard={stage:1,variant:0,id:++s.serial,type:'guard',x:0,z:s.player.z-4,hp:58,max:58,phase:1,next:0,hit:0,warn:null}
 s.enemies=[guard];s.player.ready[0]=1e9
 stepExpedition(s,{x:0,z:0,buttons:8})
 for(let i=0;i<W.veil.life-2;i++)stepExpedition(s,{x:0,z:0,buttons:0})
 assert.equal(guard.warn,null,'no attack starts on an unseen pilot')
 s.player.ready[0]=0;stepExpedition(s,{x:0,z:0,buttons:1})
 assert.equal(58-guard.hp,2*W.blade.hits[0]);assert.equal(s.player.veil,0)
 ;({g,e,p}=dummy('wraith',1.2));p.ult=ULT;p.ready[0]=1e9
 const hp=e.hp
 for(let i=0;i<W.flurry.dashes*W.flurry.every+2;i++)stepExpedition(g,{x:0,z:0,buttons:16})
 assert.equal(hp-e.hp,Math.round(W.flurry.damage)+(W.flurry.dashes-1)*Math.round(W.flurry.damage*W.flurry.repeat));assert.equal(p.flurry,null)
})

test('Ember: the flame cone burns and overheats, a meteor leaves burning ground, the wall slows, the nova spreads',()=>{
 const E=KITS.ember
 let {g,e,p}=dummy('ember',1.2)
 for(let i=0;i<E.flame.limit;i++){hold(g,e,p,1.2);stepExpedition(g,{x:0,z:0,buttons:1})}
 assert(p.overheat>g.tick);assert(e.burn>g.tick);assert(g.events.some(o=>o.kind==='overheat'))
 const hp=e.hp;p.ready[0]=0;hold(g,e,p,1.2);stepExpedition(g,{x:0,z:0,buttons:1})
 assert(g.events.some(o=>o.kind==='cinder'),'bolts while the gauntlet cools');assert(hp-e.hp>=E.bolt.damage)
 ;({g,e,p}=dummy('ember',6))
 stepExpedition(g,{x:0,z:0,buttons:4})
 for(let i=0;i<E.meteor.fall;i++){hold(g,e,p,6);stepExpedition(g,{x:0,z:0,buttons:0})}
 assert.equal(1e9-e.hp,E.meteor.damage);assert(g.zones.some(z=>z.kind==='burn'))
 for(let i=0;i<E.meteor.life;i++){hold(g,e,p,6);stepExpedition(g,{x:0,z:0,buttons:0})}
 assert.equal(1e9-e.hp,E.meteor.damage+E.meteor.dps*E.meteor.life/HZ);assert(!g.zones.some(z=>z.kind==='burn'))
 // The same guard walks the same distance with and without a wall in its way.
 const walked=wall=>{
  const s=expedition('ember',1);s.phase='active';s.spawnAt=0
  const guard={stage:1,variant:0,id:++s.serial,type:'guard',x:0,z:s.player.z-12,hp:1e9,max:1e9,phase:1,next:1e9,hit:0,warn:null}
  s.enemies=[guard];s.player.ready[0]=1e9
  if(wall)s.zones=[{id:1,kind:'firewall',owner:0,x:-6,z:guard.z+1.2,x2:6,z2:guard.z+1.2,w:3,until:1e9,dps:0,slow:1}]
  const from=guard.z
  for(let i=0;i<30;i++)stepExpedition(s,{x:0,z:0,buttons:0})
  return guard.z-from
 }
 assert(walked(true)<walked(false)*.8&&walked(true)>0)
 ;({g,e,p}=dummy('ember',5));p.ult=ULT
 stepExpedition(g,{x:0,z:0,buttons:16})
 assert.equal(e.hp,1e9,'the ring has not reached it yet')
 for(let i=0;i<E.nova.spread;i++){hold(g,e,p,5);stepExpedition(g,{x:0,z:0,buttons:0})}
 assert(1e9-e.hp>=E.nova.damage)
})

test('workshop upgrades keep their worth for every kit; a sent aim decides what is struck',()=>{
 for(const kit of PILOT_IDS){
  assert.equal(expedition(kit,1,{suit:2}).player.max,KITS[kit].hp+24,kit)
  const one=(up,buttons,ticks)=>{const {g,e,p}=dummy(kit,kit==='vanguard'||kit==='ember'?7:1.2,up);for(let i=0;i<ticks;i++){hold(g,e,p,kit==='vanguard'||kit==='ember'?7:1.2);stepExpedition(g,{x:0,z:0,buttons})}return 1e9-e.hp}
  assert(one({rifle:2},1,90)>one({},1,90)*1.25,kit+' weapon')
  if(kit!=='bulwark')assert(one({pulse:2},4,40)>one({},4,40)*1.25,kit+' skill one')
 }
 // Two hostiles; the nearer is ahead, the aim is at the one to the side.
 const g=expedition('vanguard',1);g.phase='active';g.spawnAt=0
 const p=g.player,mk=(x,z)=>({stage:1,variant:0,id:++g.serial,type:'elite',x,z,hp:1e9,max:1e9,phase:1,next:1e9,hit:0,warn:null,stun:1e9})
 const ahead=mk(p.x,p.z-4),side=mk(p.x+6,p.z)
 g.enemies=[ahead,side]
 stepExpedition(g,{x:0,z:0,buttons:1,aim:64})
 assert.equal(ahead.hp,1e9);assert(side.hp<1e9)
 p.ready[0]=0;stepExpedition(g,{x:0,z:0,buttons:1})
 assert(ahead.hp<1e9,'without an aim the nearest in sight is struck')
})
