import test from 'node:test';import assert from 'node:assert/strict';import {discoverZeroExSheetPrice} from '../server/pay/zeroex-price.js';import {TOKEN,USDC} from '../server/pay/policy.js';
const x={apiKey:'fixture',amount:'100000000000000000000000'};
const q={liquidityAvailable:true,sellToken:TOKEN,buyToken:USDC,sellAmount:x.amount,buyAmount:'425460',gas:'349559',route:{fills:[{source:'Uniswap_V4'}]},fees:{zeroExFee:{amount:'639',token:USDC,type:'volume'}},transaction:{data:'never expose'}};
const request=d=>async()=>({ok:true,json:async()=>d});
test('0x read-only price is bounded, authenticated and never returns execution payload',async()=>{
 const result=await discoverZeroExSheetPrice(x,async(url,opts)=>{const u=new URL(url);assert.equal(u.pathname,'/swap/allowance-holder/price');assert.equal(u.searchParams.get('chainId'),'8453');assert.equal(u.searchParams.get('sellToken'),TOKEN);assert.equal(u.searchParams.get('buyToken'),USDC);assert.equal(opts.headers['0x-version'],'v2');assert.equal(u.searchParams.has('taker'),false);return {ok:true,json:async()=>q};});
 assert.equal(result.available,true);assert.equal(result.executionAllowed,false);assert.equal(result.amountOut,'425460');assert.equal(result.transaction,undefined);await assert.rejects(discoverZeroExSheetPrice({...x,amount:'0'},request(q)));
});
test('0x fails closed for no liquidity, unexpected source, missing fee, or mismatched amount',async()=>{
 for(const patch of [{liquidityAvailable:false},{route:{fills:[{source:'Other'}]}},{fees:{}},{sellAmount:'1'},{buyToken:TOKEN},{gas:null}]){const r=await discoverZeroExSheetPrice(x,request({...q,...patch}));assert.equal(r.available,false);assert.equal(r.executionAllowed,false);}
});
