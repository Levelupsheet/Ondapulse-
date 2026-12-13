// Active two-pilot flights are stepped in memory. One Node process serves a deployment, so
// both pilots of a pair reach this cache, and PostgreSQL stays the record: abyss-match.js
// writes a pair at most every PERSIST_MS, at once when either flight ends, and before an
// idle pair is dropped. Every operation on a pair, cached or not, runs under its lock.
export const PERSIST_MS=1000,IDLE_MS=20000;
const pairs=new Map(),locks=new Map();
export const pairKey=(a,b)=>[a,b].sort().join('|');
export const cachedPair=runId=>pairs.get(runId)||null;
export const livePairs=()=>[...new Set(pairs.values())];
export async function withLock(key,fn){
 const prev=locks.get(key)||Promise.resolve();
 let release;
 const tail=prev.then(()=>new Promise(r=>{release=r;}));
 locks.set(key,tail);
 await prev;
 try{return await fn();}
 finally{release();if(locks.get(key)===tail)locks.delete(key);}
}
// rows are the committed database rows {id,subject,session_hash,status,private_state}.
export function adopt(pool,rows,dbNow){
 const [a,b]=rows;
 if(!a||!b||a.private_state.partner!==b.id||b.private_state.partner!==a.id)return null;
 if(a.status!=='active'&&b.status!=='active')return null;
 const now=Date.now();
 const pair={key:pairKey(a.id,b.id),pool,rows:[a,b],offset:dbNow-now,savedAt:now,touched:now,dirty:false};
 pairs.set(a.id,pair);pairs.set(b.id,pair);
 return pair;
}
export function drop(pair){
 for(const r of pair.rows)if(pairs.get(r.id)===pair)pairs.delete(r.id);
}
export function idlePairs(now=Date.now()){
 return livePairs().filter(p=>now-p.touched>IDLE_MS);
}
