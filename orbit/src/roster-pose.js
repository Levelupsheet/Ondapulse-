// Timing for the roster's poses, from the rules' own table: how far through its wind-up a hostile
// is, and how long ago it released. No three and no page here, so `node --test` covers it.
import {ROSTER} from '../../server/expedition-sim.js'

/** The attack each roster type winds up, by the `kind` its warning carries. */
export const ROSTER_ATTACK=Object.freeze({shieldbearer:'bash',lobber:'lob',stalker:'pounce',swarmling:'lunge',sapper:'arm',warder:'orb'})
/** Ticks of warning the rules give a type's attack (`ROSTER[type][attack].lead`), or 0 for a type
 *  this table does not know. @param {string} type */
export function leadOf(type){
 const attack=ROSTER_ATTACK[/** @type {keyof typeof ROSTER_ATTACK} */(type)]
 return attack?/** @type {any} */(ROSTER)[type][attack].lead:0
}
/** Ticks a pose keeps following through after the release. */
export const FOLLOW=10
/** A fresh record for `poseClock`, one per body on the field. */
export const poseMemo=()=>({id:-1,at:-1,released:-1e9,wind:0,after:0})
/** Where a body is in its attack, written into `memo` (nothing is allocated): `wind` runs 0 to 1 over the rule's lead and is 1 on the tick it
 *  lands; `after` is 1 on the release and falls to 0 over FOLLOW ticks. A warning that disappears
 *  before its tick was cancelled (a stagger): nothing is released. `memo` is the body's own record.
 *  @param {string} type @param {{id:number,warn:{at:number}|null}} e @param {number} tick
 *  @param {ReturnType<typeof poseMemo>} memo */
export function poseClock(type,e,tick,memo){
 if(memo.id!==e.id){memo.id=e.id;memo.at=-1;memo.released=-1e9}
 const lead=leadOf(type)
 let wind=0
 if(e.warn&&lead>0){
  memo.at=e.warn.at
  wind=Math.max(0,Math.min(1,1-(e.warn.at-tick)/lead))
 }else if(memo.at>=0){
  if(tick>=memo.at)memo.released=memo.at
  memo.at=-1
 }
 const after=1-(tick-memo.released)/FOLLOW
 memo.wind=wind;memo.after=after>1||after<0?0:after
 return memo
}
