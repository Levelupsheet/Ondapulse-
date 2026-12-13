import test from 'node:test';
import assert from 'node:assert/strict';
import {launch,settle,repair,hull} from '../server/abyss-progress.js';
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
 settle(p,{...f,simulation:{status:'extracted',stage:1,score:60,loot:24}});
 assert.equal(repair(p,ship),true);
 assert.equal(repair(p,ship),false);
 assert.equal(p.shards,0);
 assert.equal(launch(p,ship).loaner,false);
 assert.equal(hull(p,ship).xp,900);
 assert.equal(Object.keys(p.hulls).length,1);
});

test('uncapped level, fresh game and manual extraction checkpoint survive timeout',()=>{
 const p={shards:0,hulls:{}};
 settle(p,{ship,simulation:{status:'extracted',stage:29,score:100000,loot:30}});
 assert.ok(hull(p,ship).level>20);
 assert.equal(launch(p,ship,true).stage,1);
 settle(p,{ship,simulation:{status:'timeout',stage:2,score:20,loot:0}});
 assert.equal(launch(p,ship).stage,29);
 settle(p,{ship,simulation:{status:'extracted',stage:1,score:10,loot:20}});
 assert.equal(hull(p,ship).saved,true);
 assert.equal(launch(p,ship).stage,1);
});
