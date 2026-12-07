// Pure, integer-only rules; no transaction signing or broadcasting.
export const TOKEN='0xe2a762499bc8553c9103314d19d4a16a8a9acccc';
export const USDC='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
export const FOUNDER='0xe4e461e85a35a172b5d4a2a17f4bc57fd4340a9e';
export const POOL='0x9d38b7c6fc5e041764292540baf71674fe7271a6854b7ef426af766445332c93';
export const CHAIN=8453, SEPOLIA=84532;
export const BUNDLES=Object.freeze([{points:100,cents:199},{points:300,cents:499},{points:650,cents:999},{points:1400,cents:1999},{points:4000,cents:4999}].map(Object.freeze));
export const address=x=>typeof x==='string'&&/^0x[0-9a-f]{40}$/i.test(x);
export const txHash=x=>typeof x==='string'&&/^0x[0-9a-f]{64}$/i.test(x);
export const uint=x=>typeof x==='string'&&/^(0|[1-9][0-9]{0,77})$/.test(x);
export function allocation(amount){
 if(!uint(amount)||BigInt(amount)<=0n)throw Error('Invalid token amount');
 const total=BigInt(amount),burn=total/5n;return {burn:burn.toString(),treasury:(total-burn).toString()};
}
export function bundle(points,method){
 const b=BUNDLES.find(x=>x.points===points);if(!b||!['paypal','sheet'].includes(method))throw Error('Unknown bundle or method');
 return {...b,credit:method==='sheet'?Math.floor(b.points*120/100):b.points};
}
export function paymentAvailability(){return {paypal:false,sheet:false,burn:false,settlement:false,reason:'Owner activation, provider approval and security tests pending'};}
export function safeSettlement(input,limits,now=Date.now()){
 // Provider quotes are already net of swap taxes and fees; never double subtract them.
 if(!input||!limits||input.chainId!==CHAIN||input.poolId!==POOL||input.token!==TOKEN||input.outputToken!==USDC||!input.routeVerified||!input.simulated||input.emergencyStop!==false)return {ok:false,reason:'Unverified or suspended route'};
 if(!address(input.wallet)||!address(limits.treasuryWallet)||input.wallet.toLowerCase()===FOUNDER||input.wallet.toLowerCase()!==limits.treasuryWallet.toLowerCase())return {ok:false,reason:'Not an approved segregated treasury wallet'};
 if(!Number.isSafeInteger(input.quotedAt)||!Number.isSafeInteger(input.expiresAt)||input.quotedAt>now||input.expiresAt<=now||now-input.quotedAt>30000||input.expiresAt-input.quotedAt>60000)return {ok:false,reason:'Expired or stale quote'};
 for(const k of ['impactBps','slippageBps','referenceDeviationBps','buyTaxBps','sellTaxBps','dexFeeBps'])if(!Number.isSafeInteger(input[k])||input[k]<0||input[k]>10000)return {ok:false,reason:'Missing fee or risk evidence'};
 for(const k of ['maxImpactBps','maxSlippageBps','maxDeviationBps','maxSellTaxBps','maxDexFeeBps'])if(!Number.isSafeInteger(limits[k])||limits[k]<0||limits[k]>10000)return {ok:false,reason:'Invalid limits'};
 if(input.referenceSamples<3||!Number.isSafeInteger(input.referenceSamples)||input.impactBps>limits.maxImpactBps||input.slippageBps>limits.maxSlippageBps||input.referenceDeviationBps>limits.maxDeviationBps||input.sellTaxBps>limits.maxSellTaxBps||input.dexFeeBps>limits.maxDexFeeBps)return {ok:false,reason:'Liquidity, manipulation or fee risk'};
 for(const k of ['amount','minimumOut','gasUsdMicros','available','spentToday'])if(!uint(input[k]))return {ok:false,reason:'Invalid quote amounts'};
 for(const k of ['maxTrade','maxDaily','minNetUsdMicros'])if(!uint(limits[k]))return {ok:false,reason:'Invalid treasury limits'};
 const a=BigInt(input.amount),net=BigInt(input.minimumOut)-BigInt(input.gasUsdMicros);
 if(a<=0n||a>BigInt(input.available)||a>BigInt(limits.maxTrade)||a+BigInt(input.spentToday)>BigInt(limits.maxDaily)||net<=0n||net<BigInt(limits.minNetUsdMicros))return {ok:false,reason:'Treasury limit or minimum proceeds'};
 return {ok:true,netUsdMicros:net.toString()};
}
