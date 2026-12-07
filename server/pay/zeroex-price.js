// 0x indicative pricing only. No /quote, allowance, signer or submission endpoint.
import {CHAIN,TOKEN,USDC,uint} from './policy.js';
export async function discoverZeroExSheetPrice({apiKey,amount,direction='sell'},request=fetch){
 if(typeof apiKey!=='string'||!apiKey||!['sell','buy'].includes(direction)||!uint(amount)||BigInt(amount)<=0n||BigInt(amount)>(direction==='sell'?1000000n*10n**18n:10000000n))throw Error('Invalid bounded price request');
 const sellToken=direction==='sell'?TOKEN:USDC,buyToken=direction==='sell'?USDC:TOKEN;
 const params=new URLSearchParams({chainId:String(CHAIN),sellToken,buyToken,sellAmount:amount});
 const r=await request('https://api.0x.org/swap/allowance-holder/price?'+params,{headers:{'0x-api-key':apiKey,'0x-version':'v2'},redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!r.ok)return {available:false,executionAllowed:false,reason:'0x provider unavailable'};
 const q=await r.json();
 if(q.liquidityAvailable!==true)return {available:false,executionAllowed:false,reason:'No indicative liquidity'};
 if(q.sellToken?.toLowerCase()!==sellToken||q.buyToken?.toLowerCase()!==buyToken||q.sellAmount!==amount||!uint(q.buyAmount)||BigInt(q.buyAmount)<=0n||!uint(q.gas))return {available:false,executionAllowed:false,reason:'Mismatched or incomplete price'};
 const fills=q.route?.fills;
 if(!Array.isArray(fills)||!fills.length||fills.some(f=>f.source!=='Uniswap_V4'))return {available:false,executionAllowed:false,reason:'Unexpected or unverified liquidity source'};
 const fee=q.fees?.zeroExFee;
 if(!fee||!uint(fee.amount)||!['volume'].includes(fee.type)||![sellToken,buyToken].includes(fee.token?.toLowerCase()))return {available:false,executionAllowed:false,reason:'Missing fee evidence'};
 return {available:true,executionAllowed:false,amountOut:q.buyAmount,estimatedGas:q.gas,providerFee:{amount:fee.amount,token:fee.token.toLowerCase()},reason:'Indicative Uniswap V4 source only; exact pool, independent pricing and execution simulation still required'};
}
