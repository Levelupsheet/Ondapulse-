import test from 'node:test';
import assert from 'node:assert/strict';
import {entryAddress,networkReady,networkScreen,recordEntryNetwork,usStates} from '../server/community-network.js';
const env={UNIVERSE_COMMUNITY_TRUST_NGINX:'1',UNIVERSE_COMMUNITY_IPINFO_TOKEN:'mocktoken'};
const req=(ip,peer='127.0.0.1')=>({socket:{remoteAddress:peer},headers:{'x-forwarded-for':ip}});
test('trust only local overwritten single header, support IPv4 and IPv6',()=>{
 assert.equal(entryAddress(req('198.51.100.1')),'198.51.100.1');
 assert.equal(entryAddress(req('2001:db8::1')),'2001:db8::1');
 assert.equal(entryAddress(req('::ffff:198.51.100.1')),'198.51.100.1');
 assert.equal(entryAddress(req('198.51.100.1','198.51.100.2')),null);
 assert.equal(entryAddress(req('198.51.100.1, 198.51.100.2')),null);
 assert.equal(entryAddress(req('invalid')),null);
 assert.equal(usStates.size,50);
});
test('privacy lookup fail closed and cached; no provider call if not configured',async()=>{
 let calls=0;
 const fetcher=async (url,options)=>{calls++;assert.match(url,/api\.ipinfo\.io\/lookup/);assert.equal(options.headers.Authorization,'Bearer mocktoken');return {ok:true,json:async()=>({is_anonymous:true,is_hosting:false})};};
 assert.equal(networkReady({}),false);
 assert.equal((await networkScreen({}, {fetcher})(req('198.51.100.1'),'a')).status,'unavailable');
 const screen=networkScreen(env,{fetcher});
 assert.equal((await screen(req('198.51.100.1'),'a')).status,'blocked');
 assert.equal((await screen(req('198.51.100.1'),'a')).status,'blocked');assert.equal(calls,1);
 for(const data of [{is_anonymous:false,is_hosting:false},{is_anonymous:false,is_hosting:true},{is_anonymous:false}]){
  const check=networkScreen(env,{fetcher:async()=>({ok:true,json:async()=>data})});
  assert.equal((await check(req('198.51.100.1'),'a')).status,data.is_hosting===false?'clear':data.is_hosting===true?'blocked':'unavailable');
 }
 assert.equal((await networkScreen(env,{fetcher:async()=>{throw Error('timeout');}})(req('198.51.100.1'),'a')).status,'unavailable');
});
test('private record is parameterized, provider daily cap and per-account throttle',async()=>{
 const collected=[];await recordEntryNetwork({query:async(...args)=>collected.push(args)},'a','c','r',{ip:'198.51.100.1',status:'blocked'});
 assert.match(collected[0][0],/sheet_community_entry_network/);assert.deepEqual(collected[0][1],['a','c','r','198.51.100.1','blocked']);
 const s=networkScreen({...env,UNIVERSE_COMMUNITY_IPINFO_DAILY_LIMIT:'1'},{fetcher:async()=>({ok:true,json:async()=>({is_anonymous:false,is_hosting:false})})});
 assert.equal((await s(req('198.51.100.1'),'a')).status,'clear');
 assert.equal((await s(req('198.51.100.2'),'b')).status,'unavailable');
 for(let i=0;i<9;i++)await s(req('198.51.100.1'),'a');
 assert.equal((await s(req('198.51.100.1'),'a')).status,'rate_limited');
});
