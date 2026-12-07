import {SandboxDiagnostic,providerFailure} from './sandbox-diagnostic.js';
// Read-only RPC allowlist. Intentionally no sendTransaction, signer, or private key.
const methods=new Set(['eth_chainId','eth_getTransactionReceipt','eth_getTransactionByHash','eth_getBlockByHash','eth_getBlockByNumber','eth_getCode','eth_call','eth_getStorageAt']);
export function rpcClient(url,request=fetch){
 if(!url||new URL(url).protocol!=='https:')throw Error('HTTPS RPC required');
 return async(method,params=[])=>{
  if(!methods.has(method))throw Error('Write RPC disabled');
  const r=await request(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(10000),redirect:'error'});
  if(!r.ok)throw Error('RPC unavailable');const d=await r.json();if(d.error||d.id!==1||d.result==null)throw Error('RPC result unavailable');return d.result;
 };
}
export async function sheetProof(rpc,hash){
 const [chain,receipt,transaction,finalized]=await Promise.all([rpc('eth_chainId'),rpc('eth_getTransactionReceipt',[hash]),rpc('eth_getTransactionByHash',[hash]),rpc('eth_getBlockByNumber',['finalized',false])]);
 const block=await rpc('eth_getBlockByHash',[receipt.blockHash,false]);
 // Check canonical block at receipt height against hash.
 const canonical=await rpc('eth_getBlockByNumber',[receipt.blockNumber,false]);if(canonical.hash!==block.hash)throw Error('Reorganized payment');
 return {chainId:Number(BigInt(chain)),hash,receipt,transaction,finalized,block};
}
export async function paypalOrder(config,id,request=fetch){
 if(config.mode!=='sandbox')throw Error('Live PayPal is disabled');
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(id))throw Error('Invalid order ID');
 const base='https://api-m.sandbox.paypal.com',r=await request(base+'/v1/oauth2/token',{method:'POST',headers:{Authorization:'Basic '+Buffer.from(config.clientId+':'+config.secret).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials',redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw await providerFailure('paypal_oauth',r);const {access_token}=await r.json();
 const order=await request(base+'/v2/checkout/orders/'+id,{headers:{Authorization:'Bearer '+access_token},redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!order.ok)throw await providerFailure('paypal_order_read',order);return order.json();
}
