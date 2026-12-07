import test from 'node:test';import assert from 'node:assert/strict';import {activationEnabled,communityCounter,communityHandler} from '../server/community.js';
const env={ONDAPULSE_PUBLIC_ORIGIN:'https://onda.sheethole.net'},origin='https://www.sheethole.net';
test('community counter uses verified DB count, cache, and no staging values',async()=>{
 let calls=0,now=0;const db={query:async(sql)=>{calls++;assert.match(sql,/sheet_identity_profiles/);assert.match(sql,/sheet_community_exclusions/);return {rows:[{members:17}]};}};
 const count=communityCounter(db,env,()=>now);assert.equal((await count()).registeredMembers,17);assert.equal((await count()).registeredMembers,17);assert.equal(calls,1);now=120001;await count();assert.equal(calls,2);
 assert.equal((await communityCounter(db,{ONDAPULSE_PUBLIC_ORIGIN:'https://onda-staging.sheethole.net'})()).registeredMembers,null);
});
test('public entry, admin, activation and arbitrary fields fail closed',async()=>{
 let calls=0;const db={query:async()=>({rows:[{n:1}]})},ledger={query:async()=>{calls++;return {rows:[{data:{ok:true}}]};}};
 const request=async(session,path,input,customEnv=env,headers={origin},screen=async()=>({status:'clear',ip:'198.51.100.8'}))=>{
  let result;const res={writeHead:(status)=>{result={status};},end:(data)=>{if(data)result.data=JSON.parse(data);}};
  const f=communityHandler(db,ledger,{session:async()=>session},customEnv,email=>email==='admin',screen);
  await f({headers,method:'POST'},res,new URL('https://onda.sheethole.net'+path),async()=>input);return result;
 };
 const user={subject:'google:verified'},admin={...user,verified_admin_email:'admin'},entry={action:'enter',state:'VA',campaignId:'00000000-0000-4000-8000-000000000001',requestId:'00000000-0000-4000-8000-000000000002',mode:'register',fingerprint:'a'.repeat(64),country:'US',ageConfirmed:true,rulesAccepted:true,privacyAccepted:true,anonymousDirectory:false,emailNotices:true,networkDisclosureAccepted:true};
 assert.equal((await request(null,'/api/community/giveaway',entry)).status,401);
 assert.equal((await request(user,'/api/community/admin',{action:'pause'})).status,403);
 assert.equal((await request(admin,'/api/community/admin',{action:'activate'})).status,403);
 assert.equal((await request(user,'/api/community/giveaway',entry)).status,403);
 const enabled={...env,UNIVERSE_COMMUNITY_SWEEPSTAKES_ENABLED:'1',UNIVERSE_COMMUNITY_LEGAL_APPROVED:'1',UNIVERSE_COMMUNITY_OWNER_APPROVED:'1',UNIVERSE_COMMUNITY_LEGACY_REVIEWED:'1',UNIVERSE_COMMUNITY_TRUST_NGINX:'1',UNIVERSE_COMMUNITY_IPINFO_TOKEN:'testtoken'};
 assert.equal(activationEnabled(enabled),true);
 assert.equal((await request(user,'/api/community/giveaway',{...entry,sp:1000},enabled)).status,400);
 assert.equal((await request(user,'/api/community/giveaway',{...entry,action:'youtube'},enabled)).status,403);
 assert.equal((await request(user,'/api/community/giveaway',entry,enabled,{origin:'https://other.invalid'})).status,403);
 assert.equal((await request(user,'/api/community/giveaway',entry,enabled,{origin},async()=>({status:'blocked',ip:'198.51.100.8'}))).status,403);
 assert.equal((await request(user,'/api/community/giveaway',entry,enabled,{origin},async()=>({status:'unavailable',ip:'198.51.100.8'}))).status,503);
 assert.equal((await request(user,'/api/community/giveaway',{...entry,networkDisclosureAccepted:false},enabled)).status,400);
 assert.equal(calls,0);
 assert.equal((await request(user,'/api/community/giveaway',entry,enabled)).status,200);assert.equal(calls,1);
});
test('social verification fails closed without approved provider or server-linked identity',async()=>{
 const {socialVerifier}=await import('../server/community-social.js');
 let calls=0;const provider={verify:async x=>{calls++;return {...x,verified:true};}};
 assert.equal((await socialVerifier({provider}).verify({})).status,'disabled');
 const verifier=socialVerifier({approved:true,provider,sleep:async()=>{}});
 assert.equal((await verifier.verify({identity:{xUserId:'123'},mission:'follow',target:'456'})).status,'pending');assert.equal(calls,0);
 const input={identity:{xUserId:'123',verifiedServerLink:true},mission:'follow',target:'456'};
 assert.equal((await verifier.verify(input)).status,'verified');assert.equal((await verifier.verify(input)).status,'verified');assert.equal(calls,1);
 assert.equal((await verifier.verify({...input,mission:'youtube'})).status,'pending');assert.equal(calls,1);
});
