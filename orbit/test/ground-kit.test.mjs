import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {KITS,PILOT_IDS,ULT,ROSTER,controls,expedition,stepExpedition,wavesFor} from '../../server/expedition-sim.js'
import {BITS,KEYS,MOUSE,PAD,MOVES,EVENT_KINDS,PILOT_COLOURS,pilotFromAddress,quantiseAim,aimHeading,aimFrom,keyButtons,padButtons,packInput,
 movesFor,coolSpan,hudState,hudView} from '../src/ground-kit.js'
import {GROUND_EFFECTS,GROUND_OWN} from '../src/ground-effects.js'
import {validateAll,fit,TIER_NAMES,cost,budget} from '../src/fx/defs.js'

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const query=text=>new URLSearchParams(text)

test('pilot: the address wins, then an older loadout, then the stored choice',()=>{
 for(const id of PILOT_IDS)assert.equal(pilotFromAddress(query('pilot='+id),'vanguard'),id)
 assert.equal(pilotFromAddress(query('pilot=ember&loadout=warden'),'wraith'),'ember')
 assert.equal(pilotFromAddress(query('loadout=warden'),'wraith'),'bulwark')
 assert.equal(pilotFromAddress(query('loadout=scout'),'wraith'),'vanguard')
 assert.equal(pilotFromAddress(query(''),'wraith'),'wraith')
 assert.equal(pilotFromAddress(query('pilot=nobody'),'ember'),'ember')
 assert.equal(pilotFromAddress(query('pilot=__proto__&loadout=heavy'),'nobody'),'vanguard')
 assert.equal(pilotFromAddress(query('')),'vanguard')
})

test('aim: 256ths of a turn, 0 along +z and 64 along +x, always a whole number from 0 to 255',()=>{
 assert.equal(quantiseAim(Math.atan2(0,1)),0)
 assert.equal(quantiseAim(Math.atan2(1,0)),64)
 assert.equal(quantiseAim(Math.atan2(0,-1)),128)
 assert.equal(quantiseAim(Math.atan2(-1,0)),192)
 assert.equal(quantiseAim(-.001),0)
 assert.equal(quantiseAim(2*Math.PI-.001),0)
 assert.equal(quantiseAim(NaN),0)
 for(let i=-2000;i<=2000;i++){
  const yaw=i*.0137,aim=quantiseAim(yaw)
  assert(Number.isInteger(aim)&&aim>=0&&aim<=255)
  // Never more than half a step (a 512th of a turn) from the heading asked for.
  const off=Math.atan2(Math.sin(aimHeading(aim)-yaw),Math.cos(aimHeading(aim)-yaw))
  assert(Math.abs(off)<=Math.PI/256+1e-9)
 }
 assert.equal(aimFrom(0,0),null);assert.equal(aimFrom(.2,.2),null)
 assert.equal(aimFrom(1,0),64);assert.equal(aimFrom(0,-1),128)
})

test('input: what is sent passes the rules, with aim only when aiming',()=>{
 const plain=packInput(.5,-.5,31)
 assert.deepEqual(Object.keys(plain),['x','z','buttons'])
 assert.deepEqual(controls(plain),plain)
 const aimed=packInput(0,1,16,200)
 assert.deepEqual(controls(aimed),{x:0,z:1,buttons:16,aim:200})
 for(const bad of [null,undefined,-1,256,1.5,NaN])assert.equal('aim' in packInput(0,0,0,bad),false)
 assert.equal(packInput(0,0,63).buttons,31)
 assert.equal(controls(packInput(0,0,0,0)).aim,0)
})

test('buttons: five bits; keyboard, mouse and gamepad reach every one',()=>{
 assert.deepEqual([...BITS],[1,2,4,8,16])
 const reach=table=>Object.values(table).reduce((a,b)=>a|b,0)
 assert.equal(reach(KEYS)|reach(MOUSE),31)
 assert.equal(reach(PAD),31)
 assert.equal(KEYS.Space,2);assert.equal(KEYS.KeyQ,4);assert.equal(KEYS.KeyE,8);assert.equal(KEYS.KeyR,16);assert.equal(KEYS.KeyF,16)
 assert.equal(KEYS.ShiftLeft,2,'the older dodge key still works')
 assert.equal(MOUSE[0],1);assert.equal(MOUSE[2],2)
 assert.equal(keyButtons(['KeyW','Space','KeyR']),18)
 assert.equal(keyButtons(new Set(['KeyQ','KeyE','toString'])),12)
 const pad=n=>Array.from({length:17},(_,i)=>({pressed:i===n,value:+(i===n)}))
 assert.deepEqual([0,1,2,3,4,5].map(n=>padButtons(pad(n))),[1,2,4,8,16,16])
 assert.equal(padButtons(pad(7)),1);assert.equal(padButtons(pad(12)),0)
 assert.equal(padButtons([{pressed:true},{pressed:true}]),3,'a short pad is not an error')
 assert.equal(padButtons(undefined),0)
})

test('labels: every kit names all five slots, each with its own icon that the page carries',()=>{
 const page=read('../planet.html')
 assert.deepEqual(Object.keys(MOVES),[...PILOT_IDS])
 const icons=new Set()
 for(const kit of PILOT_IDS){
  const moves=movesFor(kit)
  assert.equal(moves.length,5,kit)
  for(const m of moves){
   assert(m.short&&m.short.length<=8,kit+' '+m.short+' fits a button')
   assert(m.name.length>=m.short.length)
   assert(!icons.has(m.icon),'icon used twice: '+m.icon);icons.add(m.icon)
   assert(page.includes('<symbol id="m-'+m.icon+'"'),'no symbol for '+m.icon)
  }
  assert.equal(new Set(moves.map(m=>m.short)).size,5)
 }
 assert.equal(icons.size,20)
 // The names the contract's table gives each slot.
 assert.deepEqual(MOVES.vanguard.map(m=>m.name.split(',')[0]),['Carbine','Roll','Frag grenade','Recon drone','Orbital lance'])
 assert.deepEqual(MOVES.bulwark.map(m=>m.name.split(',')[0]),['Slug cannon','Shoulder charge','Bastion wall','Seismic slam','Siege mode'])
 assert.deepEqual(MOVES.wraith.map(m=>m.name.split(',')[0]),['Blade chain','Shadow step','Blink strike','Veil','Thousand cuts'])
 assert.equal(movesFor('warden'),MOVES.bulwark);assert.equal(movesFor('scout'),MOVES.vanguard);assert.equal(movesFor('nobody'),MOVES.vanguard)
 // Five action buttons, one per bit, and no inline style or script (the site's CSP).
 for(const bit of BITS)assert.equal(page.split('data-button="'+bit+'"').length,2)
 assert(!/\sstyle=/.test(page));assert(!/<script(?![^>]*\ssrc=)/.test(page));assert(!/\son[a-z]+=/.test(page))
})

// The rules decide which bit does what: press one button alone and see which move the state shows.
function fight(kit,buttons,ticks=40,ready=p=>{}){
 const g=expedition(kit,1);g.phase='active';g.spawnAt=0
 g.enemies=[{stage:1,variant:0,id:++g.serial,type:'guard',x:0,z:8.5,hp:5000,max:5000,phase:1,next:1e9,hit:0,warn:null}]
 ready(g.player)
 const kinds=new Set()
 for(let i=0;i<ticks;i++){stepExpedition(g,{x:0,z:0,buttons});for(const e of g.events)kinds.add(e.kind)}
 return {g,p:g.player,kinds}
}
test('labels follow the rules: each skill button does what its label says',()=>{
 assert(fight('vanguard',4).kinds.has('frag'));assert(fight('vanguard',8).kinds.has('dronecall'))
 assert(fight('bulwark',4).kinds.has('bastion'));assert(fight('bulwark',8).kinds.has('slamwind'))
 assert(fight('wraith',8).kinds.has('veil'))
 assert(fight('ember',4).kinds.has('meteormark'),'Ember: bit 4 is the meteor');assert(fight('ember',8).kinds.has('firewall'),'Ember: bit 8 is the fire wall')
 const full=p=>{p.ult=ULT}
 assert(fight('vanguard',16,5,full).kinds.has('lancepaint'));assert(fight('bulwark',16,5,full).kinds.has('siege'))
 assert(fight('ember',16,5,full).kinds.has('nova'))
 assert.equal(fight('vanguard',16,5).kinds.size,0,'no ultimate without a full meter')
})

test('action bar: waits, charges, heat, the ultimate meter and suit states come from the pilot',()=>{
 const view=hudView()
 for(const kit of PILOT_IDS){
  const p=expedition(kit,1).player,v=hudState(p,0,view)
  assert.equal(v,view,'the record is reused');assert.equal(v.kit,kit)
  assert.deepEqual(v.slots.map(s=>s.text),[...movesFor(kit).slice(0,4).map(m=>m.short),'0%'])
  assert(v.slots.every(s=>!s.cool&&!s.on&&s.wait===0));assert.equal(v.ultReady,false)
  assert.equal(v.charges,kit==='wraith'?KITS.wraith.blink.charges:-1)
  assert.equal(v.heat,kit==='ember'?0:-1)
  for(const i of [0,1,2,3,4])assert(coolSpan(kit,i)>0)
 }
 // A dodge on cooldown counts down in tenths and fills the dial.
 let {g,p}=fight('vanguard',2,3)
 let v=hudState(p,g.tick)
 assert.equal(v.slots[1].cool,true);assert(v.slots[1].wait>.9&&v.slots[1].wait<=1);assert.match(v.slots[1].text,/^\d\.\d$/)
 assert.equal(hudState(p,p.ready[1]).slots[1].text,'Roll')
 // The ultimate: a percentage until it is full, then its name and lit.
 p.ult=ULT/2;v=hudState(p,g.tick);assert.equal(v.slots[4].text,'50%');assert.equal(v.slots[4].on,false);assert.equal(v.ult,.5)
 p.ult=ULT;v=hudState(p,g.tick);assert.equal(v.slots[4].text,'Lance');assert.equal(v.slots[4].on,true);assert.equal(v.ultReady,true)
 // Wraith: blink charges go down one at a time and the button only waits at none.
 ;({g,p}=fight('wraith',4,2))
 v=hudState(p,g.tick);assert.equal(v.charges,1);assert.equal(v.slots[2].cool,false)
 for(let i=0;i<KITS.wraith.blink.gap+1;i++)stepExpedition(g,{x:0,z:0,buttons:4})
 v=hudState(p,g.tick);assert.equal(v.charges,0);assert.equal(v.slots[2].cool,true);assert.match(v.slots[2].text,/^\d+\.\d$/)
 // Wraith: Veil up, then the ambush it leaves.
 ;({g,p}=fight('wraith',8,2))
 v=hudState(p,g.tick);assert(v.veil>0);assert.equal(v.slots[3].on,true);assert.equal(v.ambush,false)
 v=hudState(p,p.veil+1);assert.equal(v.veil,0);assert.equal(v.ambush,true)
 // Bulwark: Siege up shows its time left on the ultimate.
 ;({g,p}=fight('bulwark',16,3,q=>{q.ult=ULT}))
 v=hudState(p,g.tick);assert(v.siege>0&&v.siege<=KITS.bulwark.siege.life);assert.equal(v.slots[4].on,true);assert.match(v.slots[4].text,/^\d\.\d$/)
 // Ember: heat climbs while the flamethrower runs, then it overheats and cools.
 ;({g,p}=fight('ember',1,30,q=>{q.z=5.2}))
 v=hudState(p,g.tick);assert(v.heat>.2&&v.heat<1,'heat '+v.heat);assert.equal(v.overheat,false);assert.equal(v.slots[0].text,'Flame')
 for(let i=0;i<KITS.ember.flame.limit;i++)stepExpedition(g,{x:0,z:0,buttons:1})
 v=hudState(p,g.tick);assert.equal(v.overheat,true);assert.equal(v.heat,1);assert.match(v.slots[0].text,/^Hot /)
 v=hudState(p,p.overheat+5);assert.equal(v.overheat,false);assert.equal(v.heat,0)
 // Held by a grab.
 p.root=g.tick+ROSTER.grab.hold;v=hudState(p,g.tick);assert.equal(v.rooted,ROSTER.grab.hold)
 // An older state with no kit still gets a bar.
 assert.equal(hudState({heavy:true,ready:[0,0,0,0]},0).kit,'bulwark')
})

test('effects: the planet\'s own table validates and every effect keeps its meaning on every tier',()=>{
 assert.deepEqual(validateAll(GROUND_EFFECTS),[])
 for(const name of ['ground.arrival','ground.flame.cone','ground.lance.fire','ground.zone.circle','ground.mark'])assert(GROUND_OWN.includes(name),name)
 for(const tier of TIER_NAMES)for(const name of GROUND_OWN){
  const fitted=fit(GROUND_EFFECTS[name],tier),price=cost(fitted),limit=budget(tier)
  assert(fitted.layers.some(l=>l.id===GROUND_EFFECTS[name].meaning),name+' on '+tier)
  assert(price.particles<=limit.particles&&price.overdraw<=limit.overdraw+1e-9,name+' over budget on '+tier)
 }
})

test('events: every kind the rules write is in the contract list and has a picture',()=>{
 const rules=read('../../server/expedition-sim.js'),director=read('../src/ground-fx.ts')
 const written=new Set([...rules.matchAll(/event\(s,'([a-z]+)'/g)].map(m=>m[1]))
 // Kinds picked by an expression in the rules.
 for(const kind of ['blast','meteor','impact','arc','slug','knife','cinder'])written.add(kind)
 const listed=new Set([...EVENT_KINDS.pilot,...EVENT_KINDS.hostile])
 for(const kind of written)assert(listed.has(kind),'the rules write "'+kind+'" and the list does not have it')
 // Drawn from their own fields by the director's last branch: a shot with `from`, an arc with `yaw`
 // and `half`, a held circle. Everything else must be named in a case.
 const byShape=new Set(['knife','cinder','arc','drone','slamwind','flurry'])
 for(const kind of listed)assert(byShape.has(kind)||director.includes("case '"+kind+"'"),'no picture for "'+kind+'"')
})

test('hostiles and colours: every type a stage can field has a body; every kit has a colour family',()=>{
 const art=read('../src/roster.ts'),named=new Set(['guard','sentry','elite','keeper'])
 for(let stage=1;stage<=14;stage++)for(const wave of wavesFor(stage))for(const [type] of wave){
  if(named.has(type))continue
  assert(Object.hasOwn(ROSTER,type),type)
  assert(art.includes("kind==='"+type+"'")||type==='warder','no body for '+type)
 }
 for(const type of ['shieldbearer','lobber','stalker','swarmling','sapper','warder'])assert(new RegExp(type+':0x').test(art),type+' has an accent')
 assert.deepEqual(Object.keys(PILOT_COLOURS),[...PILOT_IDS])
})
