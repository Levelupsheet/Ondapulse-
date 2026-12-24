import {createHash} from 'node:crypto'
// Shared faction progress for SheeTy Abyss (web directive V1.6, sections 0.7 and 0.8).
// Pure rules only: storage and membership live in abyss-faction-store.js. A boss
// crystal's weight is faction experience (FXP). It is not shards, SP or carry weight.
//
// Two rival factions, as the owner asked on 23 December 2026 (two sides a pilot picks
// between, in the manner of a two-faction online game). The names are SheeTy's own and
// match Abyss: Ascension (EAbyssFaction::Concord, ::Dominion). Ids are stored; never rename one.
export const FACTIONS=Object.freeze([
 Object.freeze({id:'concord',name:'The Concord',creed:'Survival through shared stewardship. What the Abyss yields belongs to everyone who crosses it.'}),
 Object.freeze({id:'dominion',name:'The Dominion',creed:'Survival through strength and command. The Abyss answers to those who can hold it.'})
])
export const factionById=id=>FACTIONS.find(f=>f.id===id)||null
//
// Units: FXP are whole numbers. A level threshold is the FXP needed to go from
// level L to L+1 (incremental, not cumulative). Levels start at 1 with 0 FXP.
export const FACTION_RULES=Object.freeze({
 version:1,
 // FXP for one ground boss crystal, by the stage the planet was reached at.
 // Rows are [first stage, FXP]; the last row whose stage is not above the visit applies.
 ground:Object.freeze([[1,10],[5,25],[9,60],[13,150],[17,300],[21,500]]),
 // A stage guardian's shard and a major boss's shard, secured by extracting the flight.
 // Priced since version 1; credited from the pilot's vault since 24 December 2026.
 spaceMini:1,spaceMajor:5,
 // Hard bound on any single settlement, against a corrupted or forged quantity.
 maxCrystals:4,
 // Boss loot a pilot may hold before depositing. The oldest lines merge past this.
 vaultLines:48
})
// No level cap: this is only the largest lifetime total the arithmetic stays exact for.
export const MAX_FXP=1e15
const whole=n=>Number.isSafeInteger(n)&&n>=0&&n<=MAX_FXP
// FXP to advance from `level` to the next one.
export function levelCost(level){
 if(!Number.isSafeInteger(level)||level<1)throw RangeError('Faction level starts at 1')
 const n=level-1,cost=100+50*n+10*n*n
 if(!Number.isSafeInteger(cost))throw RangeError('Faction level out of range')
 return cost
}
// Total FXP needed to stand at the start of `level` (level 1 is 0).
export function cumulativeFor(level){
 if(!Number.isSafeInteger(level)||level<1)throw RangeError('Faction level starts at 1')
 const n=level-1 // sum of levelCost(1..n)
 const total=100*n+25*n*(n-1)+10*(n-1)*n*(2*n-1)/6
 if(!Number.isSafeInteger(total))throw RangeError('Faction level out of range')
 return total
}
// Level, FXP into the level and FXP the level needs, from a faction's lifetime total.
export function factionLevel(total){
 if(!whole(total))throw RangeError('Faction FXP must be a whole number')
 // Thresholds grow with the square of the level, so the level is near the cube root.
 let level=Math.max(1,Math.floor(Math.cbrt(total*.3)))
 while(cumulativeFor(level)>total)level--
 while(cumulativeFor(level+1)<=total)level++
 return {level,into:total-cumulativeFor(level),need:levelCost(level),total}
}
// Civilization type: every five faction levels. Levels 1 to 4 are type 0.
export const civilizationType=level=>Math.floor(level/5)
// Everything a client shows for one faction. Next-level and next-type progress are
// separate figures, both measured in FXP on the same curve.
export function factionStanding(total){
 const {level,into,need}=factionLevel(total),type=civilizationType(level)
 const from=cumulativeFor(Math.max(1,type*5)),to=cumulativeFor((type+1)*5)
 return {rules:FACTION_RULES.version,total,level,levelInto:into,levelNeed:need,
  type,nextType:type+1,nextTypeLevel:(type+1)*5,typeInto:total-from,typeNeed:to-from}
}
// What changed when `added` FXP landed on `before`. A gain may cross several levels
// and types at once: `types` lists each type reached, in order, exactly once.
export function factionGain(before,added){
 if(!whole(before)||!whole(added)||!whole(before+added))throw RangeError('Faction FXP must be a whole number')
 const a=factionLevel(before).level,b=factionLevel(before+added).level,types=[]
 for(let t=civilizationType(a)+1;t<=civilizationType(b);t++)types.push(t)
 return {total:before+added,from:a,to:b,levels:b-a,types}
}
// FXP for crystals of one kind. Only the server calls this, with the stage and
// count from its own run record: a client never supplies a weight.
export function crystalWeight(kind,stage,count=1){
 if(!Number.isSafeInteger(stage)||stage<1||!Number.isSafeInteger(count)||count<0||count>FACTION_RULES.maxCrystals)return null
 let each
 if(kind==='ground'){for(const [first,fxp] of FACTION_RULES.ground)if(stage>=first)each=fxp}
 else if(kind==='spaceMini')each=FACTION_RULES.spaceMini
 else if(kind==='spaceMajor')each=FACTION_RULES.spaceMajor
 else return null
 return each*count
}
// One immutable ledger line for an extracted ground visit. `receipt` is the visit
// receipt the expedition already writes once ({id:'<run>/<stage>',shards,at}).
// The key makes a replayed or retried settlement a no-op for whoever stores it.
export function contribution(subject,faction,receipt,stage){
 if(!subject||!faction||!receipt?.id||!whole(receipt.shards))return null
 const fxp=crystalWeight('ground',stage,receipt.shards)
 if(!fxp)return null
 return Object.freeze({key:'ground:'+receipt.id+':'+subject,subject,faction,kind:'ground',stage,crystals:receipt.shards,fxp,rules:FACTION_RULES.version,at:receipt.at})
}
// Boss loot waits in the pilot's vault (`progression.vault`) until they deposit it with
// their faction in the hangar. A line is priced when it is stowed, from the server's own
// run record, so a later change of weights never reprices loot already carried home.
// `id` is the visit receipt ('<run>/<stage>') or the run id; the key makes a replay a no-op.
export function vaultLine(kind,id,stage,count,at){
 if(typeof id!=='string'||!id||!Number.isSafeInteger(count)||count<1)return null
 // A long flight can pass more guardians than one settlement may carry: price in bounded lots.
 let fxp=0
 for(let left=count;left>0;left-=FACTION_RULES.maxCrystals){
  const lot=crystalWeight(kind,stage,Math.min(left,FACTION_RULES.maxCrystals))
  if(!lot)return null
  fxp+=lot
 }
 return Object.freeze({key:(kind==='ground'?'ground:':kind+':')+id,kind,stage,crystals:count,fxp,at})
}
// Returns true when the line was added. The same key is never stowed twice.
export function stow(progress,line){
 if(!progress||!line)return false
 const vault=Array.isArray(progress.vault)?progress.vault:progress.vault=[]
 if(vault.some(v=>v.key===line.key))return false
 vault.push({...line})
 // Never drop loot: past the bound the two oldest lines become one, under a key that
 // still identifies exactly that pair, so the merged line is as replay-safe as its parts.
 while(vault.length>FACTION_RULES.vaultLines){
  const [a,b]=vault.splice(0,2)
  vault.unshift({key:'merged:'+createHash('sha256').update(a.key+'\n'+b.key).digest('hex').slice(0,40),kind:a.kind===b.kind?a.kind:'mixed',
   stage:Math.max(a.stage,b.stage),crystals:a.crystals+b.crystals,fxp:a.fxp+b.fxp,at:Math.max(a.at||0,b.at||0)})
 }
 return true
}
const validLine=v=>v&&typeof v.key==='string'&&v.key.length>0&&v.key.length<=200&&whole(v.fxp)&&v.fxp>0&&Number.isSafeInteger(v.crystals)&&v.crystals>0&&Number.isSafeInteger(v.stage)&&v.stage>=1
export const vaultLines=progress=>(Array.isArray(progress?.vault)?progress.vault:[]).filter(validLine)
// What the hangar shows before a deposit: how much loot is waiting and what it is worth.
export function vaultWorth(progress){
 const lines=vaultLines(progress)
 return {lines:lines.length,crystals:lines.reduce((n,v)=>n+v.crystals,0),fxp:lines.reduce((n,v)=>n+v.fxp,0)}
}
// Dense ranking with shared ranks for equal totals and a stable order by name.
// Every faction appears, with zero when it has no ledger line yet.
export function board(totals){
 return standings(FACTIONS.map(f=>({id:f.id,total:totals[f.id]||0}))).map(r=>({...r,name:factionById(r.id).name}))
}
export function standings(rows){
 const sorted=[...rows].sort((a,b)=>b.total-a.total||String(a.id).localeCompare(String(b.id)))
 let rank=0,last=null
 return sorted.map((row,i)=>{if(row.total!==last){rank=i+1;last=row.total}return {rank,id:row.id,...factionStanding(row.total)}})
}
