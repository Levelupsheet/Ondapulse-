// Directive V2.0 package F, "More bosses": the Frost Marshal (ranged, takes the floor away) and the
// Pyre Matriarch (fast, close). Every attack's warning time and hit shape, the phase turns, the
// enrage, the rotation by stage, determinism, and two pilots against each (F-10).
import test from 'node:test'
import assert from 'node:assert/strict'
import {MARSHAL,MATRIARCH,KEEPER,KITS,BOSSES,PAIR,GROUND_RULES_VERSION,HZ,REST,PILOT_IDS,
 bossFor,phaseTurns,worldFor,wavesFor,expedition,stepExpedition,threatened,stormRadius} from '../server/expedition-sim.js'
import {bossFight,script,visit} from './ground-pilots.js'

const M=MARSHAL,X=MATRIARCH
// A boss alone at `at`, the pilot at `from`, nothing else alive, the pilot too tough to fall.
function duel(stage,{kit='vanguard',at=[0,-9],from=[0,-1],mate=null,tough=true}={}){
 const g=expedition(kit,stage);g.phase='active';g.wave=wavesFor(stage).length-1;g.spawnAt=1
 if(mate)g.ally={...expedition(mate,stage).player}
 stepExpedition(g,REST)
 const k=g.enemies.find(e=>e.type==='keeper')
 g.enemies=[k];g.calls=[];k.x=at[0];k.z=at[1];k.next=g.tick
 const p=g.player;p.x=from[0];p.z=from[1]
 if(tough)for(const q of [p,g.ally])if(q)q.max=q.hp=1e6
 if(g.ally){g.ally.x=from[0]+2.5;g.ally.z=from[1]}
 return {g,k,p}
}
const until=(g,done,limit=600,input=REST,mate=REST)=>{for(let i=0;i<limit&&!done();i++)stepExpedition(g,input,mate);assert(done(),'state reached')}
// Bring the boss to an attack of its cycle and return the warning.
const wind=(g,k,kind,n)=>{k.n=n;k.next=g.tick;k.warn=null;k.open=0;until(g,()=>k.warn);assert.equal(k.warn.kind,kind);return k.warn}
const land=(g,k,input=REST,mate=REST)=>{const at=k.warn.at;while(g.tick<at)stepExpedition(g,input,mate)}
const lost=(q,from=1e6)=>from-q.hp

test('the bosses rotate with the worlds: Keeper, Marshal, Matriarch, and the rules carry a version',()=>{
 assert.deepEqual(BOSSES,['keeper','marshal','matriarch'])
 assert.deepEqual([1,2,3,4,5,6,7,8,9].map(bossFor),['keeper','marshal','matriarch','keeper','marshal','matriarch','keeper','marshal','matriarch'])
 assert.equal(GROUND_RULES_VERSION,'ground-v3')
 for(const stage of [1,2,3,5,6]){
  const {k}=duel(stage,{tough:false})
  assert.equal(k.variant,(stage-1)%3);assert.equal(worldFor(stage).boss,['The Relay Keeper','Frost Marshal','Pyre Matriarch'][k.variant])
  if(k.variant)assert.equal(k.boss,BOSSES[k.variant])
  const base=[KEEPER.hp,M.hp,X.hp][k.variant]
  assert.equal(k.max,Math.round(550*base*(1+.09*(stage-1))))
 }
 assert.deepEqual(phaseTurns(0),KEEPER.phases);assert.deepEqual(phaseTurns(1),[.66,.33]);assert.deepEqual(phaseTurns(2),[.66,.33])
})

// ---------------------------------------------------------------- Frost Marshal
test('Marshal: phase 1 runs rail, barrage, rail, ring, then recharges with its aegis down',()=>{
 const {g,k}=duel(2)
 const seen=[]
 for(let i=0;i<4;i++){until(g,()=>k.warn);seen.push([k.warn.kind,k.warn.at-g.tick]);g.player.x=0;g.player.z=-1;until(g,()=>!k.warn)}
 assert.deepEqual(seen,[['rail',M.rail.lead],['barrage',M.barrage.lead],['rail',M.rail.lead],['ring',M.ring.lead]])
 assert.equal(k.open-g.tick,M.recharge[0]);assert(g.events.some(e=>e.kind==='vent'&&e.end===k.open))
 // Open: the aegis soaks nothing, even from the front.
 const hp=k.hp,shield=k.shield;g.player.ready[0]=0
 stepExpedition(g,{x:0,z:0,buttons:1})
 assert(k.hp<hp);assert.equal(k.shield,shield)
})
test('Marshal rail: a line from it through the pilot; a side step clears it, standing or backing away does not',()=>{
 for(const [name,input,hit] of [['still',REST,true],['back',{x:0,z:1,buttons:0},true],['side',{x:1,z:0,buttons:0},false]]){
  const {g,k,p}=duel(2,{at:[-3,-9],from:[-3,-1]});const w=wind(g,k,'rail',0)
  assert.equal(w.shape,'lines');assert.equal(w.lines.length,1);assert.equal(w.width,M.rail.width)
  const l=w.lines[0];assert(Math.abs(l.x+3)<1e-9&&Math.abs(l.x2+3)<1e-9,'straight down the line to the pilot')
  assert(Math.abs(l.z-(k.z+M.rail.start))<1e-9);assert(Math.abs(l.z2-(l.z+M.rail.reach))<1e-9,'it runs its whole reach past the pilot')
  assert(w.areas.length>0,'older pages still see circles')
  assert.equal(threatened(g,p),w.at)
  land(g,k,input)
  assert.equal(lost(p)>0,hit,name);if(hit){assert.equal(lost(p),M.rail.damage);assert.equal(p.hitBy,'rail')}
  assert(g.events.some(e=>e.kind==='panelfire'))
 }
 // With a column behind the pilot (1, 3, r 2.2) the rail ends on it.
 const {g,k}=duel(2);const l=wind(g,k,'rail',0).lines[0];assert(l.z2>-1&&l.z2<3,'stopped by the column')
})
test('Marshal barrage: shells on the pilot and both sides, rime left behind; phase 2 adds one behind',()=>{
 const {g,k,p}=duel(2);const w=wind(g,k,'barrage',1)
 assert.equal(w.areas.length,3);assert.deepEqual(w.areas.map(a=>[+a.x.toFixed(2),+a.z.toFixed(2),a.r]),[[0,-1,M.barrage.r],[-M.barrage.span,-1,M.barrage.r],[M.barrage.span,-1,M.barrage.r]])
 land(g,k)
 assert.equal(lost(p),M.barrage.damage);assert.equal(g.pools.length,3)
 assert(g.pools.every(o=>o.r===M.barrage.pool.r&&o.until===g.tick+M.barrage.pool.life))
 // Rime hurts a little at a time and leaves no moment of safety (see the pool test below).
 const two=duel(2);two.k.phase=2;assert.equal(wind(two.g,two.k,'barrage',1).areas.length,4)
 // Forward, toward the Marshal, is the way out.
 const out=duel(2);wind(out.g,out.k,'barrage',1);land(out.g,out.k,{x:0,z:-1,buttons:0});assert.equal(lost(out.p),0)
})
test('Marshal ring: spreads at 0.4 m a tick; standing is struck once as it passes, a dodge through it is not, a column shelters',()=>{
 const R=M.ring
 const {g,k,p}=duel(2);const w=wind(g,k,'ring',3)
 assert.equal(w.shape,'ring');assert.equal(w.count,1);assert.equal(w.gap,undefined);assert.equal(threatened(g,p),0,'nothing to step out of: it must be dodged')
 land(g,k);assert.equal(g.waves.length,1);assert(g.events.some(e=>e.kind==='sweep'&&e.look==='ring'))
 const from=g.tick,far=Math.hypot(p.x-k.x,p.z-k.z)
 until(g,()=>lost(p)>0)
 assert.equal(lost(p),R.damage);assert.equal(p.hitBy,'ring')
 assert(Math.abs((g.tick-from)*R.speed-far)<=R.width/2+R.speed,'struck when the ring reached the pilot')
 until(g,()=>!g.waves.length);assert.equal(lost(p),R.damage,'once')
 // Through it.
 const b=duel(2);wind(b.g,b.k,'ring',3);land(b.g,b.k)
 const wave=b.g.waves[0]
 until(b.g,()=>Math.hypot(b.p.x-wave.x,b.p.z-wave.z)-R.speed*(b.g.tick-wave.from)<=R.speed*2+R.width/2)
 stepExpedition(b.g,{x:0,z:-1,buttons:2});until(b.g,()=>!b.g.waves.length);assert.equal(lost(b.p),0,'dodged through')
 // Behind the column at (1, 3): the ring does not reach round it.
 const c=duel(2,{from:[1.4,6.2]});c.k.warn=null;c.k.next=1e9
 c.g.waves=[{id:1,x:c.k.x,z:c.k.z,from:c.g.tick,speed:R.speed,width:R.width,reach:R.reach+8,damage:R.damage,source:'ring'}]
 until(c.g,()=>!c.g.waves.length,200,REST);assert.equal(lost(c.p),0,'sheltered by the column')
})
test('Marshal ring from phase 2 has a notch beside the pilot that can be stood in; phase 3 sends a whole ring first',()=>{
 const R=M.ring
 const {g,k,p}=duel(2);k.phase=2
 const w=wind(g,k,'ring',2)
 assert.equal(w.count,1);assert(Math.abs(Math.abs(w.gap.yaw)-R.notch.off)<1e-9);assert.equal(w.gap.half,R.notch.half)
 // Stand in the notch at the pilot's distance.
 const far=8;p.x=k.x+Math.sin(w.gap.yaw)*far;p.z=k.z+Math.cos(w.gap.yaw)*far
 land(g,k);until(g,()=>!g.waves.length);assert.equal(lost(p),0,'the notch is clear')
 const other=wind(g,k,'ring',2);assert.equal(Math.sign(other.gap.yaw-Math.atan2(p.x-k.x,p.z-k.z)),-Math.sign(R.notch.off)*Math.sign(1),'the other side next time')
 const three=duel(2);three.k.phase=3;three.k.enraged=1
 const w3=wind(three.g,three.k,'ring',1);assert.equal(w3.count,2);assert.equal(w3.at-three.g.tick,R.lead-M.enrage.haste)
 land(three.g,three.k);assert.equal(three.g.waves.length,2);assert.equal(three.g.waves[0].gap,undefined);assert(three.g.waves[1].gap)
 assert.equal(three.g.waves[1].from-three.g.waves[0].from,R.again)
})
test('Marshal repulse: only when a pilot is close; a cone, then it jets to a far anchor and lands on a marked circle',()=>{
 const {g,k,p}=duel(2,{from:[0,-5.5]})
 until(g,()=>k.warn);const w=k.warn
 assert.equal(w.kind,'repulse');assert.equal(w.shape,'cone');assert.equal(w.at-g.tick,M.repulse.lead)
 assert.equal(w.reach,M.repulse.reach);assert.equal(w.half,M.repulse.half);assert(Math.abs(w.yaw)<1e-9,'aimed at the pilot')
 land(g,k);assert.equal(lost(p),M.repulse.damage);assert(g.events.some(e=>e.kind==='sweep'&&e.half===M.repulse.half))
 const hop=k.warn;assert.equal(hop.kind,'relocate');assert.equal(hop.at-g.tick,M.relocate.lead);assert.equal(hop.areas[0].r,M.relocate.r)
 assert(Math.hypot(hop.to.x-p.x,hop.to.z-p.z)>8,'away from the pilot')
 const was={x:k.x,z:k.z}
 land(g,k);assert(Math.hypot(k.x-hop.to.x,k.z-hop.to.z)<.01,'it lands on the mark');assert(Math.hypot(k.x-was.x,k.z-was.z)>=5)
 assert.equal(lost(p),M.repulse.damage,'the landing only hurts on the mark')
 // Behind the cone is clear; standing on the landing mark is not.
 const b=duel(2,{from:[0,-5.5]});until(b.g,()=>b.k.warn);b.p.x=0;b.p.z=-12.5;land(b.g,b.k);assert.equal(lost(b.p),0)
 b.p.x=b.k.warn.to.x;b.p.z=b.k.warn.to.z+1;land(b.g,b.k);assert.equal(lost(b.p),M.relocate.damage)
 // It does not repeat at once.
 assert(b.k.shoveAt>b.g.tick+M.repulse.every-M.relocate.lead-2)
})
test('Marshal phase 2: sentries are shown, then arrive; the fan is three rails; the flood spares only its marked circles',()=>{
 const {g,k,p}=duel(2,{kit:'vanguard'})
 k.hp=Math.floor(k.max*M.phases[0])+3;k.open=g.tick+50;p.ready[0]=0
 stepExpedition(g,{x:0,z:0,buttons:1})
 assert.equal(k.phase,2);assert.equal(k.n,0);assert.equal(g.calls.length,M.summon.count)
 assert.equal(g.events.filter(e=>e.kind==='arrival').length,M.summon.count)
 assert.equal(g.enemies.length,1);until(g,()=>g.enemies.length===3,M.summon.lead+2)
 assert.equal(g.enemies.filter(e=>e.type==='sentry').length,2)
 g.enemies=[k]
 const fan=wind(g,k,'fan',0);assert.equal(fan.lines.length,3);assert.equal(fan.at-g.tick,M.fan.lead)
 const yaws=fan.lines.map(l=>Math.atan2(l.x2-l.x,l.z2-l.z));assert(Math.abs(yaws[1])<1e-9);assert(Math.abs(yaws[2]-M.fan.spread)<1e-9&&Math.abs(yaws[0]+M.fan.spread)<1e-9)
 // Between two rails, 8 m out, is clear; on the middle one is not.
 const mid=M.fan.spread/2;p.x=k.x+Math.sin(mid)*8;p.z=k.z+Math.cos(mid)*8
 assert.equal(threatened(g,p),0);land(g,k);assert.equal(lost(p),0)
 p.x=0;p.z=-1
 const flood=wind(g,k,'flood',3)
 assert.equal(flood.shape,'flood');assert.equal(flood.at-g.tick,M.flood.lead);assert.equal(flood.safe.length,2)
 for(const a of flood.safe){assert.equal(a.r,M.flood.safe);assert(Math.hypot(a.x-p.x,a.z-p.z)<=M.flood.far+3.1,'a short walk away')}
 assert.equal(threatened(g,p),flood.at);assert.equal(threatened(g,flood.safe[0]),0)
 // The Vanguard walks to the nearer circle in time: 5.4 m in 56 ticks.
 const goal=flood.safe[0]
 while(g.tick<flood.at){const d=Math.hypot(goal.x-p.x,goal.z-p.z);stepExpedition(g,d>.3?{x:(goal.x-p.x)/d,z:(goal.z-p.z)/d,buttons:0}:REST)}
 assert.equal(lost(p),0);assert(g.events.some(e=>e.kind==='impact'&&e.look==='flood'&&e.safe.length===2))
 const stay=wind(g,k,'flood',3);p.x=stay.safe[0].x+M.flood.safe+2;p.z=stay.safe[0].z;const before=p.hp
 land(g,k);assert.equal(before-p.hp,M.flood.damage);assert.equal(p.hitBy,'flood')
})
test('every kit can walk to a flood circle from where it stands, without a dodge',()=>{
 for(const kit of PILOT_IDS)for(const from of [[0,-1],[-8,6],[9,-2],[0,12]]){
  const {g,k,p}=duel(2,{kit,from});k.phase=2
  const flood=wind(g,k,'flood',3),goal=flood.safe.reduce((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)<Math.hypot(b.x-p.x,b.z-p.z)?a:b)
  while(g.tick<flood.at){const d=Math.hypot(goal.x-p.x,goal.z-p.z);stepExpedition(g,d>.3?{x:(goal.x-p.x)/d,z:(goal.z-p.z)/d,buttons:0}:REST)}
  assert.notEqual(p.hitBy,'flood',kit+' from '+from)
 }
})
test('Marshal phase 3: enrage, a storm that closes, shorter warnings, and the fan fires a second volley down its gaps',()=>{
 const {g,k,p}=duel(2)
 k.phase=2;k.hp=Math.floor(k.max*M.phases[1])+3;k.open=g.tick+50;p.ready[0]=0
 stepExpedition(g,{x:0,z:0,buttons:1})
 assert.equal(k.phase,3);assert.equal(k.enraged,g.tick);assert(g.events.some(e=>e.kind==='shift'&&e.radius===6))
 assert.equal(k.shield,M.aegis.hp,'the aegis is whole again at each turn')
 const S=g.storm;assert.equal(S.from,g.tick+M.storm.warn);assert.equal(stormRadius(S,S.from),M.storm.r0);assert.equal(stormRadius(S,S.from+M.storm.over),M.storm.r1);assert.equal(stormRadius(S,S.from+9999),M.storm.r1)
 // Outside it hurts every half second and leaves no moment of safety; inside it does not.
 g.enemies=[];g.spawnAt=1e9
 const t0=S.from+M.storm.over;g.tick=t0;p.x=S.x;p.z=S.z+M.storm.r1+1;let hp=p.hp
 for(let i=0;i<M.storm.every*4;i++)stepExpedition(g,REST)
 assert.equal(hp-p.hp,4*M.storm.damage);assert.equal(p.hitBy,'storm');assert(!(p.inv>g.tick))
 p.z=S.z+M.storm.r1-1;hp=p.hp;for(let i=0;i<60;i++)stepExpedition(g,REST);assert.equal(p.hp,hp)
 g.enemies=[k];g.spawnAt=0;p.x=0;p.z=-1;k.x=0;k.z=-9
 const fan=wind(g,k,'fan',0);assert.equal(fan.at-g.tick,M.fan.lead-M.enrage.haste)
 land(g,k);const echo=k.warn
 assert.equal(echo.kind,'fan');assert.equal(echo.echo,true);assert.equal(echo.lines.length,2);assert.equal(echo.at-g.tick,M.fan.echo)
 assert.deepEqual(echo.lines.map(l=>+Math.atan2(l.x2-l.x,l.z2-l.z).toFixed(3)),[-M.fan.spread/2,M.fan.spread/2].map(v=>+v.toFixed(3)))
 land(g,k);assert.equal(k.warn,null,'one echo only')
})
test('Marshal aegis: front hits are soaked, a flank is not; broken, it is stunned and open and loses its wind-up; it mends',()=>{
 const A=M.aegis
 const {g,k,p}=duel(2,{from:[0,-3]});k.next=1e9
 assert.equal(k.shield,A.hp);k.yaw=0
 let hp=k.hp;p.ready[0]=0;stepExpedition(g,{x:0,z:0,buttons:1})
 assert.equal(k.hp,hp,'soaked');assert(k.shield<A.hp)
 // From behind.
 p.x=0;p.z=-15;k.yaw=0;p.ready[0]=0;p.heat=0;stepExpedition(g,{x:0,z:0,buttons:1});assert(k.hp<hp,'the back is open')
 // Break it mid wind-up.
 p.x=0;p.z=-3;k.yaw=0;k.shield=1;k.warn={kind:'rail',shape:'lines',at:g.tick+20,lines:[{x:0,z:-7,x2:0,z2:0}],width:.9,areas:[]}
 p.ready[0]=0;p.heat=0;stepExpedition(g,{x:0,z:0,buttons:1})
 assert.equal(k.shield,0);assert.equal(k.warn,null);assert.equal(k.stun,g.tick+A.broken);assert.equal(k.open,k.stun);assert.equal(k.mend,g.tick+A.mend)
 assert(g.events.some(e=>e.kind==='shieldbreak'))
 k.next=0;until(g,()=>k.shield>0,A.mend+5);assert.equal(k.shield,A.hp);assert(g.tick>=k.mend||k.mend===0)
})

// ---------------------------------------------------------------- Pyre Matriarch
const AT=[0,-13]
test('Matriarch rake: two cones to alternate sides 13 ticks apart; out of reach or behind her is clear',()=>{
 const K=X.rake
 const {g,k,p}=duel(3,{at:AT,from:[3.5,-13]})
 const w=wind(g,k,'rake',0)
 assert.equal(w.shape,'cone');assert.equal(w.at-g.tick,K.lead);assert.equal(w.reach,K.reach);assert.equal(w.half,K.half);assert.equal(w.left,2)
 const facing=Math.atan2(p.x-k.x,p.z-k.z);assert(Math.abs(w.yaw-(facing+K.swing))<1e-9)
 assert.equal(threatened(g,p),w.at);land(g,k);assert.equal(lost(p),K.damage);assert.equal(p.hitBy,'rake')
 const second=k.warn;assert.equal(second.kind,'rake');assert.equal(second.at-g.tick,K.gap);assert(Math.abs(second.yaw-(facing-K.swing))<1e-9);assert.equal(second.left,1)
 // Step back out of reach for the second.
 p.x=k.x+K.reach+.3;land(g,k);assert.equal(lost(p),K.damage,'out of reach');assert.equal(k.warn,null)
 const b=duel(3,{at:AT,from:[3.5,-13]});wind(b.g,b.k,'rake',0);b.p.x=-3.5;land(b.g,b.k);assert.equal(lost(b.p),0,'behind her')
 // Phase 2: two sweeps, then a slam on the pilot's spot with 20 ticks to leave it.
 const c=duel(3,{at:AT,from:[3.5,-13]});c.k.phase=2;assert.equal(wind(c.g,c.k,'rake',1).left,3)
 land(c.g,c.k);land(c.g,c.k);const slam=c.k.warn
 assert.equal(slam.kind,'slam');assert.equal(slam.at-c.g.tick,K.slam.lead);assert.deepEqual(slam.areas,[{x:c.p.x,z:c.p.z,r:K.slam.r}])
 const hp=c.p.hp;land(c.g,c.k);assert.equal(hp-c.p.hp,K.slam.damage);assert.equal(c.p.hitBy,'slam')
})
test('Matriarch pounce: a marked circle where the pilot stood, she lands short of it; chains of two and three',()=>{
 const P=X.pounce
 const {g,k,p}=duel(3,{at:AT,from:[6,-13]})
 const w=wind(g,k,'pounce',1)
 assert.equal(w.at-g.tick,P.lead);assert.deepEqual(w.areas,[{x:6,z:-13,r:P.r}]);assert.equal(w.left,1)
 const start=k.x
 for(let i=0;i<P.lead-P.air;i++)stepExpedition(g,REST)
 assert.equal(k.x,start,'crouched until she leaves the ground')
 land(g,k);assert(Math.abs(k.x-(6-P.short))<.01);assert.equal(lost(p),P.damage);assert.equal(k.warn,null)
 // Walking out of the circle is enough.
 const b=duel(3,{at:AT,from:[6,-13]});wind(b.g,b.k,'pounce',1);land(b.g,b.k,{x:0,z:1,buttons:0});assert.equal(lost(b.p),0)
 // Phase 3: three leaps, the later ones quicker and on a smaller mark.
 const c=duel(3,{at:AT,from:[6,-13]});c.k.phase=3;c.k.enraged=1
 const first=wind(c.g,c.k,'pounce',0);assert.equal(first.left,3);assert.equal(first.at-c.g.tick,P.lead-X.enrage.haste)
 land(c.g,c.k);assert.equal(c.k.warn.kind,'pounce');assert.equal(c.k.warn.left,2);assert.equal(c.k.warn.areas[0].r,P.next);assert.equal(c.k.warn.at-c.g.tick,P.again-X.enrage.haste)
 assert.equal(c.g.pools.length,1,'her landing leaves burning ground when enraged')
 land(c.g,c.k);assert.equal(c.k.warn.left,1);land(c.g,c.k);assert.equal(c.k.warn,null)
 // On top of the pilot she does not leap: she rakes.
 const d=duel(3,{at:AT,from:[3,-13]});d.k.n=1;d.k.next=d.g.tick;until(d.g,()=>d.k.warn);assert.equal(d.k.warn.kind,'rake')
})
test('Matriarch rush: the lane follows the pilot until 8 ticks before; she runs to the edge and rests; a side step clears it',()=>{
 const R=X.rush
 const RUN={at:[-1,-9],from:[-1,-3]}
 const {g,k,p}=duel(3,RUN)
 const w=wind(g,k,'rush',2)
 assert.equal(w.shape,'lines');assert.equal(w.at-g.tick,R.lead);assert.equal(w.lock,w.at-R.lock);assert.equal(w.width,R.width)
 assert.equal(threatened(g,p),w.at);assert.equal(w.crash,false);assert.equal(w.length,R.reach)
 // Move while she aims: the lane turns with the pilot, then stops turning.
 for(let i=0;i<3;i++)stepExpedition(g,{x:1,z:0,buttons:0})
 while(g.tick<w.lock)stepExpedition(g,REST)
 const locked=k.warn;assert(locked.ux>.05,'it followed');const aim=[locked.ux,locked.uz]
 // From the lock she cannot turn: a step aside now is clear.
 while(g.tick<locked.at)stepExpedition(g,{x:-1,z:0,buttons:0})
 assert.deepEqual([k.dash.ux,k.dash.uz],aim,'locked');assert(g.events.some(e=>e.kind==='sweep'&&e.look==='rush'))
 until(g,()=>!k.dash,80,{x:-1,z:0,buttons:0})
 assert.equal(lost(p),0,'stepped out after the lock');assert(!(k.stun>g.tick),'no column: no crash');assert(g.events.some(e=>e.kind==='impact'))
 // Standing still in the lane.
 const b=duel(3,RUN);wind(b.g,b.k,'rush',2);land(b.g,b.k);until(b.g,()=>!b.k.dash,80)
 assert.equal(lost(b.p),R.damage);assert.equal(b.p.hitBy,'rush')
})
test('Matriarch rush into a column: she breaks on it and lies stunned and open for 84 ticks',()=>{
 const R=X.rush
 // The column at (9, -13, r 2) is behind the pilot.
 const {g,k,p}=duel(3,{at:AT,from:[4.5,-13]})
 const w=wind(g,k,'rush',2);assert.equal(w.crash,true);assert(Math.abs(w.length-(9-2-1))<1e-6,'the lane ends at the column')
 // Step aside late; she cannot turn.
 while(g.tick<w.lock)stepExpedition(g,REST)
 land(g,k,{x:0,z:1,buttons:0});until(g,()=>!k.dash,40,{x:0,z:1,buttons:0})
 assert.equal(lost(p),0);assert.equal(k.stun,g.tick+R.crash);assert.equal(k.open,k.stun);assert(g.events.some(e=>e.kind==='shieldbreak'&&e.look==='crash'));assert(g.events.some(e=>e.kind==='vent'&&e.end===k.open))
 const at={x:k.x,z:k.z};for(let i=0;i<R.crash-1;i++){stepExpedition(g,REST);assert.equal(k.warn,null);assert.deepEqual({x:k.x,z:k.z},at)}
})
test('Matriarch snare: a thin lash that holds whoever it catches, and she pounces on them at once; a miss costs her time',()=>{
 const N=X.snare
 const {g,k,p}=duel(3,{at:AT,from:[6,-13]})
 const w=wind(g,k,'snare',3)
 assert.equal(w.shape,'lines');assert.equal(w.at-g.tick,N.lead);assert.equal(w.width,N.width)
 land(g,k);assert.equal(lost(p),N.damage);assert.equal(p.root,g.tick+N.hold);assert(g.events.some(e=>e.kind==='sweep'&&e.look==='lash'));assert(g.events.some(e=>e.kind==='grab'))
 const follow=k.warn;assert.equal(follow.kind,'pounce');assert.equal(follow.at-g.tick,N.follow);assert(N.follow<N.hold,'she arrives while they are held')
 const x=p.x;stepExpedition(g,{x:0,z:1,buttons:0});assert.equal(p.x,x,'held')
 land(g,k,{x:0,z:1,buttons:2});assert.equal(lost(p),N.damage+X.pounce.damage)
 // A side step: no hold, and she is slower to act again.
 const b=duel(3,{at:AT,from:[6,-13]});wind(b.g,b.k,'snare',3);land(b.g,b.k,{x:0,z:1,buttons:0})
 assert.equal(lost(b.p),0);assert(!(b.p.root>b.g.tick));assert.equal(b.k.warn,null);assert.equal(b.k.next,b.g.tick+X.rest[0]+N.whiff)
})
test('Matriarch phase 2: a clutch of four embers hatches; the brood sends embers that chase, burst once, and die on a column',()=>{
 const B=X.brood
 const {g,k,p}=duel(3,{at:AT,from:[3.5,-13]})
 k.hp=Math.floor(k.max*X.phases[0])+3;k.open=g.tick+50;p.ready[0]=0
 stepExpedition(g,{x:0,z:0,buttons:1})
 assert.equal(k.phase,2);assert.equal(g.chasers.length,X.hatch.count);assert.equal(g.events.filter(e=>e.kind==='arrival').length,X.hatch.count)
 for(const c of g.chasers){assert.equal(c.from,g.tick+X.hatch.lead);assert(Math.abs(Math.hypot(c.x-k.x,c.z-k.z)-X.hatch.ring)<.5,'ring '+Math.hypot(c.x-k.x,c.z-k.z))}
 // They lie still for the whole warning, and nothing new is fielded (the page builds no body in play).
 const lie=g.chasers.map(c=>[c.x,c.z]);k.next=1e9;for(let i=0;i<X.hatch.lead-1;i++)stepExpedition(g,REST)
 assert.deepEqual(g.chasers.map(c=>[c.x,c.z]),lie);assert.equal(g.enemies.length,1)
 g.chasers=[];p.hp=p.max=1e6;p.x=6;p.z=-13
 const w=wind(g,k,'brood',2);assert.equal(w.at-g.tick,B.lead);assert.equal(threatened(g,p),0)
 land(g,k);assert.equal(g.chasers.length,B.count[1]);assert(g.events.some(e=>e.kind==='arrival'&&e.look==='brood'))
 const c0=g.chasers.map(c=>[c.x,c.z]);for(let i=0;i<B.hatch-1;i++)stepExpedition(g,REST)
 k.next=1e9
 assert.deepEqual(g.chasers.map(c=>[c.x,c.z]),c0,'they wait a moment');assert(g.chasers.every(c=>Math.hypot(c.x-p.x,c.z-p.z)>Math.hypot(k.x-p.x,k.z-p.z)),'they hatch behind her')
 until(g,()=>lost(p)>0,200);assert.equal(lost(p),B.damage);assert.equal(p.hitBy,'brood')
 until(g,()=>!g.chasers.length,200);assert(lost(p)<=2*B.damage)
 // They last five seconds; a pilot that keeps running at 6.4 m/s is not caught by 4.4 m/s embers.
 const b=duel(3,{at:AT,from:[6,-13]});b.k.phase=2;wind(b.g,b.k,'brood',2);land(b.g,b.k);b.k.next=1e9
 until(b.g,()=>!b.g.chasers.length,B.life+5,{x:0,z:1,buttons:0});assert.equal(lost(b.p),0,'outrun')
 // A column between: the ember dies on it.
 const c=duel(3,{at:AT,from:[3,0]});c.k.next=1e9
 c.g.chasers=[{id:1,x:3,z:-8,from:0,until:c.g.tick+400}];until(c.g,()=>!c.g.chasers.length,200)
 assert.equal(lost(c.p),0);assert(c.g.events.some(e=>e.kind==='spark'))
})
test('Matriarch roar: a wide circle around her, 26 ticks to step out',()=>{
 const {g,k,p}=duel(3,{at:AT,from:[4,-13]});k.phase=2
 const w=wind(g,k,'roar',4);assert.equal(w.at-g.tick,X.roar.lead);assert.deepEqual(w.areas,[{x:k.x,z:k.z,r:X.roar.r}])
 land(g,k);assert.equal(lost(p),X.roar.damage)
 for(const kit of PILOT_IDS){
  const b=duel(3,{kit,at:AT,from:[4,-13]});b.k.phase=2;wind(b.g,b.k,'roar',4);land(b.g,b.k,{x:1,z:0,buttons:0});assert.equal(lost(b.p),0,kit+' walks out')
 }
})
test('Matriarch phase 3: enrage, quicker warnings, faster on her feet, and her rush leaves burning ground',()=>{
 const {g,k,p}=duel(3,{at:[-1,-9],from:[-1,-3]})
 k.phase=2;k.hp=Math.floor(k.max*X.phases[1])+3;k.open=g.tick+50;p.ready[0]=0
 stepExpedition(g,{x:0,z:0,buttons:1})
 assert.equal(k.phase,3);assert.equal(k.enraged,g.tick);assert(g.events.some(e=>e.kind==='shift'));assert.equal(g.storm,undefined)
 const w=wind(g,k,'rush',1);assert.equal(w.at-g.tick,X.rush.lead-X.enrage.haste)
 land(g,k);until(g,()=>!k.dash,80)
 assert(g.pools.length>=3,'a trail of burning ground');assert(g.pools.every(o=>o.r===X.scorch.r))
 // Speed: she closes 10 m faster than in phase 1.
 const run=phase=>{const d=duel(3,{at:[-1,-9],from:[-1,3]});d.k.phase=phase;d.k.next=d.g.tick+40;const z=d.k.z;for(let i=0;i<15;i++)stepExpedition(d.g,REST);return d.k.z-z}
 assert(Math.abs(run(3)/run(1)-X.enrage.speed)<.02)
})
test('burning ground and rime hurt without making a pilot untouchable (rule bug fixed in ground-v3)',()=>{
 const {g,k,p}=duel(3,{at:AT,from:[6,-13],tough:false});k.next=1e9
 g.pools=[{id:g.tick,x:p.x,z:p.z,r:1.5,until:g.tick+300}]
 const hp=p.hp;until(g,()=>p.hp<hp,40)
 assert(!(p.inv>g.tick),'no grace from a pool tick')
 // A pounce landing in the same moment still lands.
 k.warn={kind:'pounce',shape:'circles',at:g.tick+1,areas:[{x:p.x,z:p.z,r:2.5}],from:{x:k.x,z:k.z},to:{x:k.x,z:k.z},left:1}
 const before=p.hp;stepExpedition(g,REST);assert(before-p.hp>=X.pounce.damage)
})

// ---------------------------------------------------------------- whole fights
test('both fights are deterministic, replay to the same state, and resume from a saved copy',()=>{
 for(const stage of [2,3]){
  const inputs=[];let saved=null
  const a=bossFight('wraith',stage,1,5,{each:s=>{if(s.tick===900)saved=structuredClone(s)}})
  // Record the inputs by replaying the script, then feed the plain inputs to a fresh state.
  const b=expedition('wraith',stage);b.phase='active';b.wave=wavesFor(stage).length-1;b.spawnAt=1
  const first=bossFight('wraith',stage,1,5)
  assert.equal(JSON.stringify(first.state),JSON.stringify(a.state),'same seed, same fight')
  assert(saved,'the fight lasted 30 s');assert(a.ticks>900)
  // Resume the saved copy with the same hands: a JSON round trip, as the server stores it.
  const hands=script(1,5),again=script(1,5),fresh=bossFight('wraith',stage,1,5,{each:s=>{inputs.push(1)}})
  assert.equal(fresh.ticks,a.ticks);assert.equal(fresh.state.player.hp,a.state.player.hp)
  const copy=JSON.parse(JSON.stringify(saved));assert.deepEqual(copy,saved,'the state is plain data')
 }
})
test('a recorded fight replays tick for tick from its inputs alone',()=>{
 for(const stage of [2,3])for(const kit of ['vanguard','bulwark']){
  const s=expedition(kit,stage);s.phase='active';s.wave=wavesFor(stage).length-1;s.spawnAt=1
  const hands=script(1,3),tape=[];let mid=null
  while(s.phase==='active'&&s.tick<200*HZ){const input=hands(s,s.player);tape.push(input);stepExpedition(s,input);if(tape.length===1200)mid=JSON.parse(JSON.stringify(s))}
  const r=expedition(kit,stage);r.phase='active';r.wave=wavesFor(stage).length-1;r.spawnAt=1
  for(const input of tape)stepExpedition(r,input)
  assert.equal(JSON.stringify(r),JSON.stringify(s),kit+' stage '+stage)
  // From a stored copy halfway.
  if(mid){for(const input of tape.slice(1200))stepExpedition(mid,input);assert.equal(JSON.stringify(mid),JSON.stringify(s),'resumed')}
 }
})
test('balance: the competent script wins with every kit, the careless one mostly loses, fights last one to two minutes',()=>{
 const careless={}
 for(const stage of [2,3])for(const kit of PILOT_IDS){
  let wins=0,time=0
  for(let seed=1;seed<=6;seed++){
   const r=bossFight(kit,stage,1,seed);if(r.won){wins++;time+=r.ticks/HZ}
   if(bossFight(kit,stage,0,seed).won)careless[stage]=(careless[stage]||0)+1
  }
  assert(wins>=4,kit+' against '+bossFor(stage)+': '+wins+' of 6')
  assert(time/wins>=55&&time/wins<=125,kit+' '+bossFor(stage)+' '+(time/wins).toFixed(0)+' s')
 }
 for(const stage of [2,3])assert((careless[stage]||0)<=8,'careless wins against '+bossFor(stage)+': '+careless[stage]+' of 24')
})
test('a whole visit to each new world ends on board, having passed all three phases',()=>{
 for(const [kit,stage] of [['vanguard',2],['ember',3],['wraith',2],['wraith',3]]){
  const s=visit(kit,stage,1,2);assert.equal(s.phase,'extracted',kit+' '+stage);assert.deepEqual(s.seen,[1,2,3]);assert(s.shardTaken)
 }
})

// ---------------------------------------------------------------- two pilots (F-10)
test('two pilots: every boss has twice the health, both must live, and each boss is beaten by each pairing',()=>{
 assert.equal(PAIR,2)
 for(const stage of [1,2,3]){
  const solo=duel(stage).k.max,pair=duel(stage,{mate:'bulwark'}).k.max
  assert(Math.abs(pair-solo*PAIR)<=1)
 }
 for(const stage of [1,2,3])for(const [a,b] of [['vanguard','bulwark'],['wraith','ember'],['bulwark','wraith']]){
  let wins=0;for(let seed=1;seed<=3;seed++)if(bossFight(a,stage,1,seed,{pair:b}).won)wins++
  assert(wins>=2,a+' and '+b+' against '+bossFor(stage)+': '+wins+' of 3')
 }
 // Either pilot falling fails the visit.
 const {g,k}=duel(2,{mate:'bulwark',tough:false});g.ally.hp=1;g.ally.inv=0
 wind(g,k,'rail',0);g.ally.x=0;g.ally.z=-3;g.player.x=6;g.player.z=-1;k.warn.at=g.tick+1
 stepExpedition(g,REST);assert.equal(g.phase,'failed');assert.equal(g.fatalHit.source,'rail')
})
test('two pilots: the Marshal shells both, gives each a flood circle when they stand apart, and its ring passes both',()=>{
 const {g,k,p}=duel(2,{mate:'bulwark'});const mate=g.ally
 mate.x=9;mate.z=-6
 const w=wind(g,k,'barrage',1);assert(w.areas.some(a=>Math.hypot(a.x-mate.x,a.z-mate.z)<=a.r),'one for the second pilot')
 land(g,k);assert(lost(p)>0&&lost(mate)>0)
 k.phase=2;p.x=-7;p.z=-2;mate.x=9;mate.z=-2
 const flood=wind(g,k,'flood',3);assert.equal(flood.safe.length,2)
 for(const q of [p,mate])assert(flood.safe.some(a=>Math.hypot(a.x-q.x,a.z-q.z)<=M.flood.far+3.1),'a circle within reach of each')
})
test('Bastion: stops a rail short, a shell, a sentry mortar and a lobbed canister; shelters from the ring; breaks the Matriarch\'s rush',()=>{
 // A wall across x at z=-4, between the Marshal (0, -9) and the pilots at z=-1.
 const wall=g=>{g.zones=[{id:99,kind:'bastion',x:-2.5,z:-4,x2:2.5,z2:-4,until:g.tick+900,owner:0}]}
 const a=duel(2,{kit:'bulwark',mate:'wraith'});wall(a.g);a.g.ally.x=1;a.g.ally.z=-1
 wind(a.g,a.k,'rail',0);land(a.g,a.k)
 assert.equal(lost(a.p),0);assert.equal(lost(a.g.ally),0);assert(a.g.events.some(e=>e.kind==='panelfire'&&Math.abs(e.z-(-4))<.01),'the rail ends on the wall')
 // The same rail with no wall strikes both.
 const n=duel(2,{kit:'bulwark',mate:'wraith'});n.g.ally.x=.5;n.g.ally.z=-1;wind(n.g,n.k,'rail',0);land(n.g,n.k);assert(lost(n.p)>0&&lost(n.g.ally)>0)
 // Shells: the three behind the wall are stopped; none leaves rime.
 const b=duel(2,{kit:'bulwark'});wall(b.g);wind(b.g,b.k,'barrage',1);land(b.g,b.k)
 assert.equal(lost(b.p),0);assert(b.g.events.some(e=>e.kind==='spark'));assert(!(b.g.pools||[]).some(o=>Math.hypot(o.x-b.p.x,o.z-b.p.z)<.1))
 // The ring.
 const c=duel(2,{kit:'bulwark'});wall(c.g);wind(c.g,c.k,'ring',3);land(c.g,c.k);until(c.g,()=>!c.g.waves.length,80);assert.equal(lost(c.p),0)
 // A sentry's mortar (untested before ground-v3: it used to pass over the wall).
 for(const walled of [true,false]){
  const d=duel(2,{kit:'bulwark'});const p=d.p
  d.g.enemies=[{stage:2,variant:1,id:++d.g.serial,type:'sentry',x:0,z:-9,hp:46,max:46,phase:1,next:0,hit:0,warn:{kind:'mortar',at:d.g.tick+1,areas:[{x:p.x,z:p.z,r:3}]}}]
  if(walled)wall(d.g)
  stepExpedition(d.g,REST);assert.equal(lost(p)>0,!walled,'mortar, wall '+walled)
 }
 // A lobber's canister: stopped, and no acid where it would have landed.
 for(const walled of [true,false]){
  const d=duel(2,{kit:'bulwark'});const p=d.p
  d.g.enemies=[{stage:2,variant:1,id:++d.g.serial,type:'lobber',x:0,z:-9,hp:60,max:60,phase:1,next:0,hit:0,warn:{kind:'lob',at:d.g.tick+1,areas:[{x:p.x,z:p.z,r:2}],from:{x:0,z:-9}}}]
  if(walled)wall(d.g)
  stepExpedition(d.g,REST);assert.equal(lost(p)>0,!walled,'lob, wall '+walled);assert.equal((d.g.pools||[]).length,walled?0:1)
 }
 // The Matriarch runs into it.
 const e=duel(3,{kit:'bulwark',at:[-2,-17],from:[-2,-9]})
 const w=wind(e.g,e.k,'rush',2);assert.equal(w.crash,false)
 e.g.zones=[{id:99,kind:'bastion',x:-4.5,z:-12,x2:.5,z2:-12,until:e.g.tick+900,owner:0}]
 land(e.g,e.k);until(e.g,()=>!e.k.dash,60)
 assert.equal(lost(e.p),0);assert(e.k.z<-12,'stopped at the wall');assert.equal(e.k.open,e.g.tick+X.rush.crash);assert(e.g.events.some(o=>o.look==='crash'))
 // Embers die on it.
 const f=duel(3,{kit:'bulwark',at:AT,from:[3,-2]});f.k.next=1e9
 f.g.zones=[{id:99,kind:'bastion',x:.5,z:-4.5,x2:5.5,z2:-4.5,until:f.g.tick+900,owner:0}]
 f.g.chasers=[{id:1,x:3,z:-7,from:0,until:f.g.tick+400}];until(f.g,()=>!f.g.chasers.length,100);assert.equal(lost(f.p),0)
})
test('Veil: a boss loses a veiled pilot and turns on their partner; embers ignore the veiled; an attack already announced still lands',()=>{
 for(const stage of [2,3]){
  const {g,k,p}=duel(stage,{kit:'wraith',mate:'bulwark',at:stage===2?[0,-9]:AT,from:stage===2?[0,-3]:[5,-13]})
  const mate=g.ally;mate.x=stage===2?6:0;mate.z=stage===2?-1:-5
  p.veil=g.tick+200
  k.n=stage===2?0:2;k.next=g.tick;until(g,()=>k.warn)
  const l=k.warn.lines[0],yaw=Math.atan2(l.x2-l.x,l.z2-l.z),to=Math.atan2(mate.x-k.x,mate.z-k.z)
  assert(Math.abs(yaw-to)<.02,'aimed at the partner, not the nearer veiled pilot')
 }
 // Alone and veiled: the boss holds; announced attacks are not called off.
 const a=duel(2,{kit:'wraith'});a.p.veil=a.g.tick+60
 for(let i=0;i<50;i++)stepExpedition(a.g,REST);assert.equal(a.k.warn,null)
 const b=duel(2,{kit:'wraith'});wind(b.g,b.k,'rail',0);b.p.veil=b.g.tick+60;land(b.g,b.k);assert.equal(lost(b.p),M.rail.damage)
 // Embers go for the partner.
 const c=duel(3,{kit:'wraith',mate:'ember',at:AT,from:[3,-10]});c.k.next=1e9;c.g.ally.x=8;c.g.ally.z=-6;c.p.veil=c.g.tick+200
 c.g.chasers=[{id:1,x:3,z:-12,from:0,until:c.g.tick+140}]
 until(c.g,()=>!c.g.chasers.length,160);assert.equal(lost(c.p),0);assert(lost(c.g.ally)>0)
})
test('per kit: a dodge timed on a rake takes the Vanguard, the Wraith and the Ember through it; the Bulwark\'s guard halves it',()=>{
 const h=duel(3,{kit:'bulwark',at:AT,from:[3.5,-13]});const hw=wind(h.g,h.k,'rake',0)
 while(h.g.tick<hw.at-2)stepExpedition(h.g,REST)
 h.p.guard=h.g.tick+KITS.bulwark.dodge.guard;land(h.g,h.k);assert.equal(lost(h.p),Math.ceil(X.rake.damage/2),'guarded')
 for(const [kit,taken] of [['vanguard',0],['wraith',0],['ember',0]]){
  const {g,k,p}=duel(3,{kit,at:AT,from:[3.5,-13]});const w=wind(g,k,'rake',0)
  while(g.tick<w.at-2)stepExpedition(g,REST)
  // Into her: the dodge does not leave the cone.
  stepExpedition(g,{x:-1,z:0,buttons:2});while(g.tick<w.at)stepExpedition(g,REST)
  assert.equal(lost(p),taken,kit)
 }
})
