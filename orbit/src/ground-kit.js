// What the planet page needs to know about the four pilot kits that is not drawing: which pilot the
// address asks for, how a heading becomes the `aim` the rules read, which control is which button
// bit, what each button is called for each kit, and what the action bar shows for a pilot's state.
// No DOM and no three here, so `node --test` covers it. Numbers come from the frozen tables in the
// rules (server/expedition-sim.js); none is copied.
// Contract: docs/abyss/GROUND_RULES_V2.md.
import {KITS,PILOT,PILOT_IDS,ULT,kitOf} from '../../server/expedition-sim.js'

/** Button bits by slot: strike, dodge, skill one, skill two, ultimate. */
export const BITS=Object.freeze([1,2,4,8,16])
export const SLOTS=Object.freeze(['strike','dodge','skill1','skill2','ultimate'])

/** The pilot for this visit: `?pilot=` if it names a kit, else an older `?loadout=`, else the stored
 *  choice. An unknown value never reaches the rules as a kit.
 *  @param {{get(name:string):string|null}} params @param {string} [stored] */
export function pilotFromAddress(params,stored){
 const pilot=params.get('pilot'),loadout=params.get('loadout')
 if(pilot&&PILOT_IDS.includes(pilot))return pilot
 if(loadout==='scout'||loadout==='warden')return kitOf(loadout)
 return stored&&PILOT_IDS.includes(stored)?stored:PILOT_IDS[0]
}

/** A heading in radians (0 along +z, a quarter turn along +x, as `Math.atan2(x, z)`) as the rules'
 *  `aim`: a whole number of 256ths of a turn, 0 to 255. @param {number} yaw */
export function quantiseAim(yaw){
 if(!Number.isFinite(yaw))return 0
 return ((Math.round(yaw*128/Math.PI)%256)+256)%256
}
/** The heading the rules will use for an `aim`. @param {number} aim */
export const aimHeading=aim=>aim*Math.PI/128
/** A heading from a stick or a pointer offset, or null inside the dead zone.
 *  `x` is toward +x and `z` toward +z in the world. @param {number} x @param {number} z */
export function aimFrom(x,z,dead=.35){
 return Math.hypot(x,z)<dead?null:quantiseAim(Math.atan2(x,z))
}

// Keyboard. Space is the dodge (with Shift, as before); strike is the left mouse button, with
// Enter and K for a hand that stays on the keys. R and F fire the ultimate.
export const KEYS=Object.freeze({Space:2,ShiftLeft:2,ShiftRight:2,KeyQ:4,KeyE:8,KeyR:16,KeyF:16,Enter:1,KeyK:1})
// Mouse buttons (PointerEvent.button): left strikes, right dodges.
export const MOUSE=Object.freeze({0:1,2:2})
// Standard gamepad: A strike, B dodge, X and Y the skills, either bumper the ultimate, and the
// right trigger strikes too (the right thumb is on the aiming stick).
export const PAD=Object.freeze({0:1,1:2,2:4,3:8,4:16,5:16,7:1})
/** Button bits for a set of held key codes. @param {Iterable<string>} codes */
export function keyButtons(codes){
 let bits=0
 for(const code of codes)bits|=KEYS[/** @type {keyof typeof KEYS} */(code)]||0
 return bits
}
/** Button bits for a gamepad's buttons. @param {ArrayLike<{pressed?:boolean,value?:number}>|undefined|null} buttons */
export function padButtons(buttons){
 let bits=0
 if(buttons)for(const [index,bit] of Object.entries(PAD)){
  const b=buttons[Number(index)]
  if(b&&(b.pressed||(b.value||0)>.5))bits|=bit
 }
 return bits
}
/** What a page sends each tick. `aim` is left out unless the pilot is aiming, so auto-facing stays.
 *  @param {number} x @param {number} z @param {number} buttons @param {number|null} [aim] */
export function packInput(x,z,buttons,aim=null){
 const out={x,z,buttons:buttons&31}
 return Number.isInteger(aim)&&/** @type {number} */(aim)>=0&&/** @type {number} */(aim)<=255?{...out,aim:/** @type {number} */(aim)}:out
}

// The name on each button, per kit. `short` fits the button; `name` is the full move, read out and
// shown in the key list. Slots are what the rules do on each bit: for Ember the flamethrower is
// the strike held up close, bit 4 is the meteor and bit 8 the fire wall (expedition-sim.js).
const move=(short,name,icon,use)=>Object.freeze({short,name,icon,use})
// `use` is the one plain line the pause sheet prints under the name: what the button does, from the
// rules' `KITS`, with no number in it (a number here would drift from the table).
export const MOVES=Object.freeze({
 vanguard:Object.freeze([
  move('Carbine','Carbine, every fifth round a rail shot','carbine','Steady shots at range. Keep firing and a rail shot punches straight down the line.'),
  move('Roll','Roll','roll','A quick roll. Nothing can hit you while it lasts.'),
  move('Frag','Frag grenade','frag','Throw a grenade that bursts in a circle and staggers what it hits.'),
  move('Drone','Recon drone','drone','A drone that shoots for you and marks hostiles so they take more damage.'),
  move('Lance','Orbital lance','lance','Paint a line ahead. A beam from orbit strikes along it a moment later.')]),
 bulwark:Object.freeze([
  move('Slug','Slug cannon, shield bash up close','slug','Heavy slugs that splash onto hostiles beside the target. Up close it is a shield bash that staggers.'),
  move('Charge','Shoulder charge','charge','Charge forward behind the shield. You take less damage and knock back what you hit.'),
  move('Bastion','Bastion wall','bastion','Raise a wall in front of you that stops bolts.'),
  move('Slam','Seismic slam','slam','Wind up, then slam a wide arc ahead that staggers everything in it.'),
  move('Siege','Siege mode','siege','Plant your feet. You take less damage, move slowly, and the cannon fires on its own.')]),
 wraith:Object.freeze([
  move('Blade','Blade chain, knives at range','blade','A chain of cuts that lunges at the target; the last one cleaves and staggers. At range, throwing knives.'),
  move('Step','Shadow step','step','A fast step through danger. Nothing can hit you while it lasts.'),
  move('Blink','Blink strike','blink','Appear beside a hostile and strike. It holds charges that come back over time.'),
  move('Veil','Veil','veil','Vanish from sight. Your next hit out of the veil strikes much harder.'),
  move('Cuts','Thousand cuts','cuts','Dash from hostile to hostile, cutting each one.')]),
 ember:Object.freeze([
  move('Cinder','Cinder bolt, flamethrower up close','cinder','Bolts of fire at range. Held up close it is a flamethrower that sets hostiles alight until it overheats.'),
  move('Dash','Flame dash','dash','Dash through danger and leave a burning trail behind you.'),
  move('Meteor','Meteor','meteor','Call a meteor onto a spot. It lands after a moment and leaves the ground burning.'),
  move('Wall','Fire wall','firewall','Lay a line of fire ahead that burns and slows what crosses it.'),
  move('Nova','Supernova','nova','A ring of fire spreads out from you and hits everything it reaches.')])
})
/** What each slot is called on the pause sheet, in button order. */
export const SLOT_NAMES=Object.freeze(['Strike','Dodge','Skill one','Skill two','Ultimate'])
/** @param {string} kit */
export const movesFor=kit=>MOVES[/** @type {keyof typeof MOVES} */(PILOT_IDS.includes(kit)?kit:kitOf(kit))]

/** The longest wait a slot can show, in ticks: the dial is full at this much. From `KITS`.
 *  @param {string} kit @param {number} slot */
export function coolSpan(kit,slot){
 const K=/** @type {any} */(KITS)[PILOT_IDS.includes(kit)?kit:kitOf(kit)]
 if(slot===1)return K.dodge.cool
 if(slot===0)return K.blade?.recover||K.slug?.every||K.bolt?.every||K.carbine?.every||9
 if(slot===2)return K.frag?.cool||K.bastion?.cool||K.blink?.recharge||K.meteor?.cool||1
 if(slot===3)return K.drone?.cool||K.slam?.cool||K.veil?.cool||K.wall?.cool||1
 return 1
}
const seconds=ticks=>(Math.ceil(ticks/3)/10).toFixed(1)
const view=()=>({kit:'',slots:[0,1,2,3,4].map(()=>({wait:0,cool:false,text:'',on:false})),
 charges:-1,maxCharges:0,heat:-1,overheat:false,ult:0,ultReady:false,siege:0,veil:0,ambush:false,rooted:0,guard:false,drone:0})
/** What the action bar shows for a pilot at a tick. Pure: the same pilot and tick give the same
 *  answer. `into` is reused when given, so a frame allocates nothing.
 *  @param {any} p the pilot (`state.player`) @param {number} tick @param {ReturnType<typeof view>} [into] */
export function hudState(p,tick,into){
 const out=into||view(),kit=PILOT_IDS.includes(p.kit)?p.kit:kitOf(p.kit||(p.heavy?'warden':'scout')),K=/** @type {any} */(KITS)[kit],names=MOVES[/** @type {keyof typeof MOVES} */(kit)]
 out.kit=kit
 const left=v=>Math.max(0,(v||0)-tick)
 out.siege=left(p.siege);out.veil=left(p.veil);out.ambush=!out.veil&&left(p.ambush)>0;out.rooted=left(p.root);out.guard=left(p.guard)>0
 out.drone=left(typeof p.drone==='object'&&p.drone?p.drone.until:p.drone)
 out.ult=Math.max(0,Math.min(1,(p.ult||0)/ULT));out.ultReady=(p.ult||0)>=ULT
 // Wraith: blink charges. The rules fill them in on the pilot's first tick.
 out.maxCharges=K.blink?.charges||0
 out.charges=K.blink?Math.max(0,Math.min(out.maxCharges,p.charges??out.maxCharges)):-1
 // Ember: the flamethrower's heat is the run of ticks it has fired (`flame`), to `flame.limit`.
 out.overheat=!!K.flame&&left(p.overheat)>0
 out.heat=K.flame?(out.overheat?1:(p.flameAt??-9)>=tick-1?Math.min(1,(p.flame||0)/K.flame.limit):0):-1
 for(let i=0;i<5;i++){
  const s=out.slots[i],cool=left(p.ready?.[i])
  s.on=false;s.cool=cool>0;s.wait=Math.min(1,cool/coolSpan(kit,i));s.text=names[i].short
  if(i===0){
   // The strike repeats in a fraction of a second: show what it is doing, not a clock.
   s.cool=false;s.wait=0
   if(kit==='wraith'&&p.chain&&tick<=(p.chainAt||0))s.text='Blade '+p.chain+'/3'
   else if(kit==='vanguard'&&p.heat&&tick<=(p.heatAt||0))s.text='Rail '+p.heat+'/'+PILOT.rail.every
   else if(out.overheat){s.text='Hot '+seconds(left(p.overheat));s.cool=true;s.wait=left(p.overheat)/K.flame.cooldown}
   else if(out.heat>0)s.text='Flame'
   else if(out.siege)s.text='Siege fire'
  }else if(i===4){
   s.cool=false;s.wait=0;s.on=out.ultReady
   if(kit==='bulwark'&&out.siege){s.text=seconds(out.siege);s.on=true}
   else if(p.flurry){s.on=true}
   else if(!out.ultReady)s.text=Math.floor(100*out.ult)+'%'
  }else if(i===2&&K.blink){
   // Two charges: the button only waits when both are spent.
   const refill=out.charges<out.maxCharges?left(p.chargeAt):0
   s.cool=out.charges===0;s.wait=out.charges===0?Math.min(1,refill/K.blink.recharge):0
   if(out.charges===0)s.text=seconds(refill)
  }else{
   if(cool>0)s.text=seconds(cool)
   if(i===3&&kit==='wraith'&&out.veil){s.on=true;s.text=seconds(out.veil)}
   if(i===3&&kit==='vanguard'&&out.drone){s.on=true}
   if(i===1&&out.guard)s.on=true
  }
 }
 return out
}
/** A fresh, reusable record for `hudState`. */
export const hudView=view
/** Each pilot's colour family on the ground: [fill, rim]. Hostile ground is amber with a red rim. */
export const PILOT_COLOURS=Object.freeze({vanguard:Object.freeze([0x58f0ff,0xdcfcff]),bulwark:Object.freeze([0xffd98a,0xffffff]),
 wraith:Object.freeze([0xc06bff,0xf1dcff]),ember:Object.freeze([0xff6a3d,0xffd25a])})
/** Every event kind in the contract, by who makes it: the page must have a picture for each. */
export const EVENT_KINDS=Object.freeze({
 pilot:Object.freeze(['rail','slug','knife','cinder','arc','slash','cut','bash','dodge','dashstrike','trail','frag','blast','dronecall','drone','lancepaint','lancefire',
  'bastion','slamwind','slam','siege','blink','veil','flurry','flame','overheat','meteormark','meteor','firewall','nova','heal','salvage']),
 hostile:Object.freeze(['arrival','block','shieldbreak','pool','grab','sweep','impact','spark','orb','shift','spin','panel','panelfire','vent'])
})
