import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSheetMarket,sheetMarket} from '../deploy/universe/sheet-market.mjs';
const base={chainId:'base',baseToken:{address:'0xe2a762499bC8553C9103314d19D4a16a8A9aCccc'},priceUsd:'0.00001',liquidity:{usd:100},volume:{h24:15},dexId:'uniswap'};
test('SHEET market ignores impostor chain and token and selects most liquid pool',()=>{
 const r=normalizeSheetMarket([{...base,chainId:'ethereum',liquidity:{usd:99999}},{...base,baseToken:{address:'fake'},liquidity:{usd:9999}},base,{...base,liquidity:{usd:200}}],0);
 assert.equal(r.liquidityUsd,200);assert.equal(r.priceUsd,0.00001);assert.equal(r.buys24h,null);
 assert.equal(normalizeSheetMarket([{...base,priceUsd:null}],0).status,'unavailable');
});
test('SHEET market coalesces and caches; provider failure never invents price',async()=>{
 let now=0,calls=0;const get=sheetMarket({clock:()=>now,request:async()=>{calls++;return{ok:calls===1,json:async()=>[base]}}});
 const r=await Promise.all([get(),get()]);assert.equal(calls,1);assert.equal(r[1].status,'indicative');now=300001;assert.equal((await get()).status,'unavailable');assert.equal(calls,2);
});
