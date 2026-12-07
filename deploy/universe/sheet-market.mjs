const address='0xe2a762499bC8553C9103314d19D4a16a8A9aCccc';
const endpoint='https://api.dexscreener.com/token-pairs/v1/base/'+address;
const num=v=>v===null||v===undefined||v===''?null:Number.isFinite(Number(v))?Number(v):null;
export function normalizeSheetMarket(pairs,now=Date.now()){
 if(!Array.isArray(pairs))throw Error('Invalid market response');
 const match=pairs.filter(p=>p.chainId==='base'&&p.baseToken?.address?.toLowerCase()===address.toLowerCase()&&num(p.priceUsd)>0&&num(p.liquidity?.usd)>0).sort((a,b)=>num(b.liquidity.usd)-num(a.liquidity.usd))[0];
 if(!match)return {status:'unavailable',source:'DEX Screener',observedAt:new Date(now).toISOString()};
 return {status:'indicative',source:'DEX Screener',observedAt:new Date(now).toISOString(),priceUsd:num(match.priceUsd),liquidityUsd:num(match.liquidity.usd),volume24h:num(match.volume?.h24),change24h:num(match.priceChange?.h24),buys24h:num(match.txns?.h24?.buys),sells24h:num(match.txns?.h24?.sells),marketCap:num(match.marketCap),fdv:num(match.fdv),dex:String(match.dexId||'unknown').slice(0,50)};
}
export function sheetMarket({request=fetch,clock=Date.now}={}){
 let cached=null,expires=0,pending=null;
 return async()=>{
  if(clock()<expires&&cached)return cached;
  if(pending)return pending;
  pending=(async()=>{try{const r=await request(endpoint,{signal:AbortSignal.timeout(8000),redirect:'error'});if(!r.ok)throw Error();cached=normalizeSheetMarket(await r.json(),clock());}catch{cached={status:'unavailable',source:'DEX Screener',observedAt:new Date(clock()).toISOString()};}finally{expires=clock()+300000;pending=null;}return cached;})();
  return pending;
 };
}
