import test from 'node:test'
import assert from 'node:assert/strict'
import {MAX_FXP,FACTION_RULES,levelCost,cumulativeFor,factionLevel,civilizationType,factionStanding,factionGain,crystalWeight,contribution,standings,vaultLine,stow,vaultLines,vaultWorth} from '../server/abyss-faction.js'

test('level thresholds are the directive curve, incremental and strictly rising',()=>{
 assert.equal(levelCost(1),100);assert.equal(levelCost(10),1360);assert.equal(levelCost(20),4660)
 let sum=0
 for(let l=1;l<400;l++){
  assert.equal(cumulativeFor(l),sum,'level '+l)
  assert.ok(levelCost(l+1)>levelCost(l))
  sum+=levelCost(l)
 }
 assert.throws(()=>levelCost(0));assert.throws(()=>factionLevel(-1));assert.throws(()=>factionLevel(1.5))
})
test('level derives from the lifetime total and carries the excess',()=>{
 assert.deepEqual(factionLevel(0),{level:1,into:0,need:100,total:0})
 assert.deepEqual(factionLevel(99),{level:1,into:99,need:100,total:99})
 assert.deepEqual(factionLevel(100),{level:2,into:0,need:160,total:100})
 for(const l of [1,4,5,9,10,14,15,19,20,25,60,300]){
  assert.equal(factionLevel(cumulativeFor(l)).level,l)
  if(l>1)assert.equal(factionLevel(cumulativeFor(l)-1).level,l-1)
 }
 assert.ok(factionLevel(MAX_FXP).level>6e4)
 assert.throws(()=>factionLevel(MAX_FXP+1))
})
test('civilization type is floor(level / 5) with no cap',()=>{
 assert.deepEqual([1,4,5,9,10,14,15,19,20,24,25,104].map(civilizationType),[0,0,1,1,2,2,3,3,4,4,5,20])
})
test('standing separates next-level progress from next-type progress',()=>{
 const s=factionStanding(cumulativeFor(7)+30)
 assert.equal(s.level,7);assert.equal(s.type,1);assert.equal(s.nextTypeLevel,10)
 assert.equal(s.levelInto,30);assert.equal(s.levelNeed,levelCost(7))
 assert.equal(s.typeInto,cumulativeFor(7)+30-cumulativeFor(5));assert.equal(s.typeNeed,cumulativeFor(10)-cumulativeFor(5))
 const fresh=factionStanding(0)
 assert.equal(fresh.type,0);assert.equal(fresh.typeInto,0);assert.equal(fresh.typeNeed,cumulativeFor(5))
})
test('a gain across several levels and types reports each type once',()=>{
 const g=factionGain(cumulativeFor(4)+1,cumulativeFor(15)-cumulativeFor(4))
 assert.equal(g.from,4);assert.equal(g.to,15);assert.deepEqual(g.types,[1,2,3])
 assert.deepEqual(factionGain(cumulativeFor(5),10).types,[])
 assert.deepEqual(factionGain(50,0),{total:50,from:1,to:1,levels:0,types:[]})
 assert.throws(()=>factionGain(10,-1))
})
test('harder ground bosses weigh more and the client cannot choose a weight',()=>{
 const tiers=[1,5,9,13,17,21].map(s=>crystalWeight('ground',s))
 assert.deepEqual(tiers,[10,25,60,150,300,500])
 for(let s=1;s<60;s++)assert.ok(crystalWeight('ground',s+1)>=crystalWeight('ground',s))
 assert.equal(crystalWeight('ground',4),10);assert.equal(crystalWeight('ground',90),500)
 assert.equal(crystalWeight('ground',9,2),120)
 assert.equal(crystalWeight('ground',0),null);assert.equal(crystalWeight('ground',5,FACTION_RULES.maxCrystals+1),null)
 assert.equal(crystalWeight('legend',5),null);assert.equal(crystalWeight('ground','5'),null)
})
test('one extracted visit makes one keyed ledger line; nothing extracted makes none',()=>{
 const receipt={id:'run-1/9',shards:1,items:[],at:5}
 const line=contribution('pilot-a','north',receipt,9)
 assert.equal(line.key,'ground:run-1/9:pilot-a');assert.equal(line.fxp,60);assert.equal(line.rules,FACTION_RULES.version)
 assert.deepEqual(contribution('pilot-a','north',receipt,9),line)
 assert.notEqual(contribution('pilot-b','north',receipt,9).key,line.key)
 assert.equal(contribution('pilot-a','north',{...receipt,shards:0},9),null)
 assert.equal(contribution('pilot-a','',receipt,9),null)
 assert.equal(contribution('pilot-a','north',null,9),null)
 assert.throws(()=>{line.fxp=9999})
})
test('standings rank by lifetime FXP with shared ranks and a stable order',()=>{
 const table=standings([{id:'b',total:500},{id:'c',total:0},{id:'a',total:500},{id:'d',total:9000}])
 assert.deepEqual(table.map(r=>[r.id,r.rank]),[['d',1],['a',2],['b',2],['c',4]])
 assert.equal(table[0].level,factionLevel(9000).level)
})
test('vault lines are priced once, in bounded lots, and keyed by where the loot came from',()=>{
 assert.deepEqual({...vaultLine('ground','run-1/9',9,1,5)},{key:'ground:run-1/9',kind:'ground',stage:9,crystals:1,fxp:60,at:5})
 assert.equal(vaultLine('spaceMini','run-1',3,7,5).fxp,7,'more guardians than one lot still price exactly')
 assert.equal(vaultLine('spaceMajor','run-1',8,2,5).fxp,10)
 assert.equal(vaultLine('spaceMini','run-1',3,FACTION_RULES.maxCrystals*5+3,5).fxp,FACTION_RULES.maxCrystals*5+3)
 for(const bad of [['legend','r',1,1],['ground','',1,1],['ground','r',0,1],['ground','r',1,0],['ground','r',1,1.5],['ground',7,1,1]])assert.equal(vaultLine(...bad,1),null)
 assert.throws(()=>{vaultLine('ground','r',1,1,1).fxp=9999})
})
test('the vault never drops or doubles loot, however long a pilot hoards it',()=>{
 const p={}
 let crystals=0,fxp=0
 for(let i=0;i<FACTION_RULES.vaultLines*4;i++){
  const line=vaultLine(i%3?'spaceMini':'ground','run-'+i+(i%3?'':'/'+(1+i%20)),1+i%20,1+i%3,i)
  assert.equal(stow(p,line),true);assert.equal(stow(p,line),false)
  crystals+=line.crystals;fxp+=line.fxp
 }
 assert.equal(p.vault.length,FACTION_RULES.vaultLines)
 assert.deepEqual(vaultWorth(p),{lines:FACTION_RULES.vaultLines,crystals,fxp})
 assert.ok(vaultLines(p).every(v=>v.key.length<=200),'merged keys stay short')
 assert.equal(new Set(p.vault.map(v=>v.key)).size,p.vault.length)
 assert.equal(stow(p,null),false);assert.equal(stow(null,vaultLine('ground','r',1,1,1)),false)
 assert.deepEqual(vaultWorth(null),{lines:0,crystals:0,fxp:0});assert.deepEqual(vaultWorth({vault:'x'}),{lines:0,crystals:0,fxp:0})
})
