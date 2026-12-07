import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {encryptShipping,decryptShipping} from '../server/community-experience.js';
const {PGlite}=await import(process.env.PGLITE_MODULE);const db=new PGlite();
try{
 for(const f of (await readdir(new URL('./migrations/',import.meta.url))).filter(f=>f.endsWith('.sql')).sort())await db.exec(await readFile(new URL('./migrations/'+f,import.meta.url),'utf8'));
 const q=async(sql,args=[])=> (await db.query(sql,args)).rows[0]?.data;
 const admin=(action,input={})=>q('SELECT universe.community_admin_v11($1,$2,$3) AS data',['fixture',action,input]);
 const status=subject=>q('SELECT universe.community_experience($1) AS data',[subject]);
 const draft={title:'Community giveaway',prizeCents:2500,target:50,durationDays:90,reviewDays:7,rulesVersion:'1',rulesText:'Rules for testing only. '.repeat(10),sponsor:'Fixture',contact:'fixture@example.invalid',jurisdictions:['VA'],prizeCategory:'cash',claimDays:14};
 const c=(await admin('draft',draft)).campaignId;
 await admin('resume',{reason:'Fixture only'});
 const activate=c=>admin('activate',{campaignId:c,confirmation:'APPROVE RULES AND RESERVE PRIZE'});
 await activate(c);const fp=(await status(null)).campaign.fingerprint;assert.equal(fp.length,64);
 const register={mode:'register',fingerprint:fp,country:'US',state:'VA',ageConfirmed:true,rulesAccepted:true,privacyAccepted:true,anonymousDirectory:true,emailNotices:true};
 const entry=(subject,input=register,campaign=c)=>q('SELECT universe.community_enter_v11($1,$2,$3,$4) AS data',[subject,campaign,randomUUID(),input]);
 assert.equal((await entry('a',{...register,ageConfirmed:false})).ok,false);
 assert.equal((await entry('a',{mode:'returning',fingerprint:fp})).ok,false);
 const first=await entry('a');assert.equal(first.ok,true);assert.ok(first.confirmationId);
 assert.equal((await entry('a',{mode:'returning',fingerprint:fp})).confirmationId,first.confirmationId);
 assert.equal((await entry('b',{...register,anonymousDirectory:false})).ok,true);
 const privateA=await status('a'),publicData=await status(null);assert.equal(privateA.campaign.canReturn,true);assert.equal(privateA.myEntries.length,1);assert.equal(privateA.notices[0].kind,'entry');assert.equal(publicData.myEntries.length,0);assert.equal(publicData.profile,null);
 const dir=await q('SELECT universe.community_directory($1,0) AS data',[c]);assert.equal(dir.participants,2);assert.equal(dir.visible,1);assert.equal(dir.items.length,1);assert.ok(dir.items[0].label.startsWith('Participant'));
 await q('SELECT universe.community_preferences($1,$2) AS data',['a',{anonymousDirectory:false,smsOptOut:true}]);assert.equal((await q('SELECT universe.community_directory($1,0) AS data',[c])).visible,0);
 assert.equal((await q('SELECT universe.community_read_notice($1,$2) AS data',['b',privateA.notices[0].id])).ok,false);
 assert.equal((await q('SELECT universe.community_read_notice($1,$2) AS data',['a',privateA.notices[0].id])).ok,true);
 // Time travel only in the test database; never alter real campaign terms.
 await db.query("UPDATE universe.reward_sweepstakes_campaigns SET starts_at=now()-interval '90 days',ends_at=now()-interval '1 second' WHERE id=$1",[c]);
 await db.query("UPDATE universe.community_entry_attestations SET accepted_at=now()-interval '1 day' WHERE campaign_id=$1",[c]);
 assert.equal((await q('SELECT universe.community_tick_v11() AS data')).status,'drawn');
 const a=await status('a'),b=await status('b'),winner=a.wins.length?'a':'b',loser=winner==='a'?'b':'a';assert.equal((await status(null)).wins.length,0);assert.equal((await status(winner)).wins[0].claimStatus,'pending');assert.equal((await status(winner)).notices.some(n=>n.kind==='winner'),true);
 const claim=(subject,cipher=null)=>q('SELECT universe.community_claim_v11($1,$2,$3) AS data',[subject,c,cipher]);
 assert.equal((await claim(loser)).ok,false);
 // Simulate a physical-prize fixture only; live activation of physical prizes is blocked.
 await db.query("UPDATE universe.community_prize_details SET shipping_required=true WHERE campaign_id=$1",[c]);assert.equal((await claim(winner)).ok,false);
 const env={UNIVERSE_COMMUNITY_SHIPPING_KEY:'aa'.repeat(32)},address={name:'Fixture',address:'Test',postal:'23510'},cipher=encryptShipping(address,c,env);
 assert.equal((await claim(winner,cipher)).ok,true);assert.equal((await claim(winner,cipher)).alreadySubmitted,true);
 await admin('review_claim',{campaignId:c,confirmation:'ELIGIBILITY VERIFIED'});
 const sh=await admin('view_shipping',{campaignId:c,confirmation:'AUTHORIZED FULFILLMENT ACCESS'});assert.deepEqual(decryptShipping(sh.ciphertext,c,env),address);assert.ok(!JSON.stringify(await admin('status')).includes(cipher));
 await admin('ship',{campaignId:c,confirmation:'RECORD EXTERNAL SHIPMENT',carrier:'Fixture',tracking:'TEST-123'});
 await admin('fulfill',{campaignId:c,confirmation:'RECORD EXTERNAL PAYMENT',reference:'fixture external'});
 await assert.rejects(admin('fulfill',{campaignId:c,confirmation:'RECORD EXTERNAL PAYMENT',reference:'duplicate'}));
 assert.equal((await status(winner)).wins[0].claimStatus,'fulfilled');assert.ok(!JSON.stringify(await status(null)).includes('TEST-123'));
 // Next month fixture with unchanged rules and then a different material rules fingerprint.
 await db.query("UPDATE universe.community_prize_reservations SET month=date_trunc('month',now()-interval '1 month')::date,paid_at=now()-interval '1 month'");
 await admin('resume',{reason:'Fixture next month'});const c2=(await admin('draft',draft)).campaignId;await activate(c2);
 assert.equal((await status('a')).campaign.canReturn,true);assert.equal((await entry('a',{mode:'returning',fingerprint:fp},c2)).ok,true);
 assert.equal((await entry('b',{mode:'returning',fingerprint:'b'.repeat(64)},c2)).ok,false);
 console.log('PASS: profile, same-rule one-click entry, privacy, notice ownership, winner authorization, encrypted physical fixture, shipment, fulfillment, replay and material fingerprint rejection');
}finally{await db.close();}
