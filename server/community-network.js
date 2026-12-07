import {isIP} from 'node:net';
const flags=['is_anonymous','is_hosting'];
export const usStates=new Set('AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' '));
export const networkReady=env=>env.UNIVERSE_COMMUNITY_TRUST_NGINX==='1'&&typeof env.UNIVERSE_COMMUNITY_IPINFO_TOKEN==='string'&&/^[A-Za-z0-9_-]{8,128}$/.test(env.UNIVERSE_COMMUNITY_IPINFO_TOKEN);
// Only accept the single overwritten X-Forwarded-For header from the local Nginx socket.
// Do not trust a browser-supplied IP, a comma-separated chain, or external proxy peers.
export function entryAddress(req){
 const peer=req.socket?.remoteAddress;
 if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(peer))return null;
 const ip=req.headers['x-forwarded-for'];
 if(typeof ip!=='string'||!isIP(ip)||ip.includes('%'))return null;
 return ip.startsWith('::ffff:')&&isIP(ip.slice(7))===4?ip.slice(7):ip;
}
export function networkScreen(env,{fetcher=fetch,clock=Date.now}={}){
 const cache=new Map(),attempts=new Map();let used=0,day=-1;
 return async(req,subject)=>{
  if(!networkReady(env))return {status:'unavailable'};
  const ip=entryAddress(req);if(!ip)return {status:'unavailable'};
  const now=clock(),prior=attempts.get(subject);
  if(prior&&prior.until>now&&prior.count>=10)return {status:'rate_limited'};
  if(attempts.size>=5000)for(const [key,v] of attempts)if(v.until<=now)attempts.delete(key);
  if(attempts.size>=5000&&!attempts.has(subject))return {status:'rate_limited'};
  attempts.set(subject,prior&&prior.until>now?{...prior,count:prior.count+1}:{count:1,until:now+60000});
  const cached=cache.get(ip);if(cached&&cached.until>now)return {ip,status:cached.status};
  const today=Math.floor(now/86400000);if(day!==today){day=today;used=0;}
  const configured=Number(env.UNIVERSE_COMMUNITY_IPINFO_DAILY_LIMIT||100);
  const limit=Number.isInteger(configured)&&configured>0&&configured<=10000?configured:100;
  if(used>=limit)return {ip,status:'unavailable'};
  used++;
  try{
   const r=await fetcher('https://api.ipinfo.io/lookup/'+encodeURIComponent(ip),{headers:{Authorization:'Bearer '+env.UNIVERSE_COMMUNITY_IPINFO_TOKEN,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(4000)});
   if(!r.ok)return {ip,status:'unavailable'};
   const d=await r.json();
   if(!d||!flags.every(k=>typeof d[k]==='boolean'))return {ip,status:'unavailable'};
   const status=flags.some(k=>d[k])?'blocked':'clear';
   if(cache.size>=1000)cache.delete(cache.keys().next().value);
   cache.set(ip,{status,until:now+5*60000});
   return {ip,status};
  }catch{return {ip,status:'unavailable'};}
 };
}
export async function recordEntryNetwork(pool,subject,campaign,request,screen){
 if(!screen.ip)return;
 // Private Onda DB, not the participant directory or shared rewards ledger. Store one record per
 // account/campaign/request/IP, including blocked attempts, before permitting a ledger entry.
 await pool.query(`INSERT INTO sheet_community_entry_network(subject,campaign_id,request_id,ip_address,decision,disclosure_version)
 VALUES($1,$2,$3,$4::inet,$5,'2026-12-07.network.1')
 ON CONFLICT(subject,campaign_id,request_id,ip_address) DO UPDATE SET decision=excluded.decision,observed_at=now()`,
 [subject,campaign,request,screen.ip,screen.status]);
}
