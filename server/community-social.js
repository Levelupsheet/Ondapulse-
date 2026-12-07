// Read-only verification contract. The production runtime intentionally provides no
// X adapter until an owner-approved API entitlement and verified OAuth linkage exist.
// The adapter is internal: browser assertions and link clicks are never evidence.
export function socialVerifier({provider=null,approved=false,clock=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms)),ttl=300000,spacing=1500,maxCache=500}={}){
 const enabled=approved===true&&typeof provider?.verify==='function';
 const cache=new Map();let next=0,last='unconfigured',queue=Promise.resolve();
 const result=(status,reason)=>({status,reason});
 return {
  health:()=>({enabled,provider:enabled?'X':'unconfigured',status:enabled?last:'disabled'}),
  async verify({identity,mission,target}={}){
   if(!enabled)return result('disabled','Policy and verified API linkage not approved');
   if(!identity?.verifiedServerLink||typeof identity.xUserId!=='string'||!/^[0-9]{1,32}$/.test(identity.xUserId)||!['follow','repost'].includes(mission)||typeof target!=='string'||!/^[0-9]{1,32}$/.test(target))return result('pending','Verified OAuth link and target required');
   const key=[identity.xUserId,mission,target].join(':');
   const previous=cache.get(key);if(previous&&previous.until>clock())return previous.result;
   const operation=queue.then(async()=>{
    const again=cache.get(key);if(again&&again.until>clock())return again.result;
    for(let attempt=0;attempt<2;attempt++){
     await sleep(Math.max(0,next-clock()));next=clock()+spacing;
     try{
      const evidence=await provider.verify({userId:identity.xUserId,mission,target});
      if(evidence?.userId!==identity.xUserId||evidence?.target!==target||evidence?.mission!==mission||typeof evidence?.verified!=='boolean')throw Error('Invalid provider evidence');
      last='available';const r=result(evidence.verified?'verified':'not_verified','Provider response');cache.set(key,{result:r,until:clock()+ttl});
      while(cache.size>maxCache)cache.delete(cache.keys().next().value);return r;
     }catch{last='degraded';if(attempt===0)await sleep(2000);}
    }
    return result('pending','Provider unavailable; manual review only after approval');
   });queue=operation.catch(()=>{});return operation;
  }
 };
}
