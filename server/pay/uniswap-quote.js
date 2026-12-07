// Read-only quote discovery; returned provider quotes are never execution authorization.
import {CHAIN,TOKEN,USDC,FOUNDER,address,uint} from './policy.js';
export async function discoverSheetRoute({apiKey,swapper,amount},request=fetch){
 if(typeof apiKey!=='string'||!apiKey||!address(swapper)||swapper.toLowerCase()===FOUNDER||!uint(amount)||BigInt(amount)<=0n||BigInt(amount)>1000000n*10n**18n)throw Error('Invalid bounded read-only quote request');
 const r=await request('https://trade-api.gateway.uniswap.org/v1/quote',{method:'POST',headers:{'Content-Type':'application/json','x-api-key':apiKey,'x-universal-router-version':'2.1.2'},body:JSON.stringify({type:'EXACT_INPUT',amount,tokenInChainId:CHAIN,tokenOutChainId:CHAIN,tokenIn:TOKEN,tokenOut:USDC,swapper,slippageTolerance:0.5,protocols:['V4'],routingPreference:'BEST_PRICE'}),redirect:'error',signal:AbortSignal.timeout(15000)});
 if(r.status===404)return {available:false,executionAllowed:false,reason:'No provider route with sufficient liquidity'};
 if(!r.ok)return {available:false,executionAllowed:false,reason:'Provider unavailable'};
 const d=await r.json(),q=d.quote;
 if(d.routing!=='CLASSIC'||!q||q.input?.token?.toLowerCase()!==TOKEN||q.input?.amount!==amount||q.output?.token?.toLowerCase()!==USDC||!uint(q.output?.amount)||BigInt(q.output.amount)<=0n)return {available:false,executionAllowed:false,reason:'Unsupported or mismatched quote'};
 // No external transaction object, Permit2 signatures, approval or execution is returned.
 return {available:true,executionAllowed:false,amountOut:q.output.amount,reason:'Indicative provider output only; exact pool, fee, independent pricing and simulation gates outstanding'};
}
