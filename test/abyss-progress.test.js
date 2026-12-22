import test from 'node:test';
import assert from 'node:assert/strict';
import {launch,settle,repair,hull,buyWarp,loadWarps,WARP_PRICE} from '../server/abyss-progress.js';
import {startAuthority} from '../server/abyss-authority.js';
const ship={shipNum:2,color:'blue'};
test('existing ships start with no migration balance or free upgrades',()=>{
 assert.equal(launch(null,ship).level,1);
 assert.equal(repair(null,ship),false);
});
test('extraction resumes the same stage, upgrades only that hull and starts a fresh score',()=>{
 const p={shards:0,hulls:{}};
 settle(p,{ship,simulation:{status:'extracted',stage:7,score:240,loot:10}});
 const f=launch(p,ship);
 const {simulation:s}=startAuthority(1000,1,f.ship.color,f.stage,f.level);
 assert.deepEqual([s.stage,s.score,s.loot,s.maxAmmo,s.player.maxHP],[7,0,0,525,21]);
 assert.equal(hull(p,{...ship,shipNum:1}).stage,1);
 assert.equal(p.shards,10);
});
test('death keeps bank, free loaner funds exactly one repair, XP survives',()=>{
 const p={shards:1,hulls:{}};
 settle(p,{ship,simulation:{status:'death',stage:4,score:900,loot:100}});
 assert.equal(p.shards,1);
 assert.equal(repair(p,ship),false);
 const f=launch(p,ship);
 assert.equal(f.loaner,true);
 settle(p,{...f,simulation:{status:'death',stage:1,score:60,loot:20}});
 assert.equal(p.shards,1);
 const {cost}=hull(p,ship);assert.ok(cost>25);
 settle(p,{...f,simulation:{status:'extracted',stage:1,score:60,loot:cost-1}});
 assert.equal(repair(p,ship),true);
 assert.equal(repair(p,ship),false);
 assert.equal(p.shards,0);
 assert.equal(launch(p,ship).loaner,false);
 assert.equal(hull(p,ship).xp,900);
 assert.equal(Object.keys(p.hulls).length,1);
});

test('new game erases only the selected checkpoint and timeout cannot restore it',()=>{
 const p={shards:0,hulls:{}};
 settle(p,{ship,simulation:{status:'extracted',stage:29,score:100000,loot:30}});
 assert.ok(hull(p,ship).level>20);
 const other={...ship,shipNum:3};
 settle(p,{ship:other,simulation:{status:'extracted',stage:6,score:100,loot:20}});
 const before=hull(p,ship),bank=p.shards;
 assert.equal(launch(p,ship,true).stage,1);
 assert.deepEqual(hull(p,ship),{...before,stage:1,saved:false});
 assert.equal(launch(p,other).stage,6);
 assert.equal(p.shards,bank);
 settle(p,{ship,simulation:{status:'timeout',stage:2,score:20,loot:0}});
 assert.equal(launch(p,ship).stage,1);
 assert.equal(hull(p,ship).saved,false);
 settle(p,{ship,simulation:{status:'extracted',stage:1,score:10,loot:20}});
 assert.equal(hull(p,ship).saved,true);
 assert.equal(launch(p,ship).stage,1);
});
test('only extracted boss kills install permanent gear on the active owned hull',()=>{
 const p={shards:250,hulls:{}};
 const run=(status,bossesDown,loaner=false)=>settle(p,{ship,loaner,simulation:{status,stage:8,bossesDown,loot:20,score:0}});
 run('timeout',2);run('extracted',1,true);
 assert.equal(launch(p,ship).gear,0);
 run('extracted',2);
 run('death',1);
 assert.equal(launch(p,ship).gear,0);
 assert.ok(repair(p,ship));
 const f=launch(p,ship,true);
 assert.equal(f.gear,2);
 assert.equal(startAuthority(1,1,ship.color,1,f.level,f.gear).simulation.player.maxHP,25+f.level-1);
 run('extracted',3);
 assert.equal(launch(p,ship).gear,4);
 assert.equal(launch(p,{...ship,shipNum:3}).gear,0);
});
test('hangar warps cost shards, cap at 3, ride the next flight and return only when unused and alive',()=>{
 const p={shards:WARP_PRICE*4+5,hulls:{}};
 assert.ok(buyWarp(p)&&buyWarp(p)&&buyWarp(p));
 assert.equal(buyWarp(p),false);
 assert.deepEqual([p.shards,p.warps],[WARP_PRICE+5,3]);
 assert.equal(buyWarp({shards:WARP_PRICE-1,hulls:{}}),false);
 const flight=launch(p,ship);
 assert.equal(flight.warp,3);assert.equal(p.warps,0);
 const run=startAuthority(0,1,'blue');run.ship=ship;loadWarps(run,flight);
 assert.equal(run.simulation.warp,3);
 run.simulation.warp=4;run.simulation.status='extracted';run.simulation.stage=2;
 settle(p,run);
 assert.equal(p.warps,3);
 const lost={...run,simulation:{...run.simulation,status:'death'}};
 const q={shards:0,hulls:{}};settle(q,lost);
 assert.equal(q.warps,undefined);
});

test('extraction and new game retain damage, the price follows weight, level, rarity and repair history',()=>{
 const p={shards:1200,hulls:{}};
 const wear=(v,xp=0)=>{p.hulls[v.shipNum+'-'+v.color]={xp,damage:7,stage:5,saved:true};return hull(p,v).cost;};
 const common={shipNum:1,color:'red'};
 const low=wear(common);assert.ok(wear(common,250)>low);
 assert.ok(wear({...common,shipNum:3})>low);
 const price=wear(ship);assert.ok(price>low);
 for(const fresh of [false,true]){
  const f=launch(p,ship,fresh);
  const run=startAuthority(1000,1,f.ship.color,f.stage,f.level);
  loadWarps(run,f);assert.equal(run.simulation.player.hp,20);assert.equal(run.simulation.wear,7);
  run.simulation.status='extracted';settle(p,{ship,simulation:run.simulation});
  assert.equal(hull(p,ship).damage,7);
 }
 assert.ok(repair(p,ship));assert.equal(p.shards,1200-price);
 assert.equal(hull(p,ship).repairs,1);assert.equal(hull(p,ship).damage,0);assert.equal(hull(p,common).damage,7);
 settle(p,{ship,simulation:{player:{maxHP:20,hp:13},status:'extracted',score:0,loot:0,stage:5}});
 assert.ok(hull(p,ship).cost>price);
});
