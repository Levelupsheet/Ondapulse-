import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
const {PGlite}=await import(process.env.PGLITE_MODULE);
const db=new PGlite();
try{
 for(const file of (await readdir(new URL('./migrations/',import.meta.url))).filter(f=>f.endsWith('.sql')).sort()){
 if(file.startsWith('010')){
  await db.exec("INSERT INTO universe.accounts(google_subject) VALUES('legacy-fixture'); INSERT INTO universe.reward_sweepstakes_campaigns(title,rules_url,starts_at,ends_at,earned_sp_cost) VALUES('Legacy','https://example.invalid',now()-interval '2 days',now()-interval '1 day',1000); INSERT INTO universe.reward_sweepstakes_tickets(campaign_id,account_id,request_id,source) SELECT r.id,a.id,gen_random_uuid(),'earned_sp' FROM universe.reward_sweepstakes_campaigns r,universe.accounts a WHERE r.title='Legacy' AND a.google_subject='legacy-fixture';");
 }
 await db.exec(await readFile(new URL('./migrations/'+file,import.meta.url),'utf8'));
 }
 assert.equal((await db.query("SELECT count(*)::int n FROM universe.reward_sweepstakes_tickets WHERE source='earned_sp'")).rows[0].n,1);
 
 const q=async(sql,args=[])=> (await db.query(sql,args)).rows[0]?.data;
 const admin=(action,input={})=>q('SELECT universe.community_admin($1,$2,$3) AS data',['test',action,input]);
 const draft={title:'Community giveaway',prizeCents:2500,target:50,durationDays:90,reviewDays:7,rulesVersion:'1',rulesText:'Rules for test only. '.repeat(10),sponsor:'Fixture',contact:'fixture@example.invalid',jurisdictions:['VA']};
 const c=(await admin('draft',draft)).campaignId;
 await assert.rejects(admin('activate',{campaignId:c,confirmation:'APPROVE RULES AND RESERVE PRIZE'}));
 await admin('resume',{reason:'Fixture only'});
 const proposal=(await admin('draft',{...draft,mode:'engagement',xAccount:'https://x.com/sheet',announcement:'https://x.com/sheet/status/123',alternativeMethod:'Single free equivalent method, subject to counsel review'})).campaignId;
 await assert.rejects(admin('activate',{campaignId:proposal,confirmation:'APPROVE RULES AND RESERVE PRIZE'}));
 await admin('activate',{campaignId:c,confirmation:'APPROVE RULES AND RESERVE PRIZE'});
 const entry=(subject,campaignId=c,version='1')=>q('SELECT universe.community_enter($1,$2,$3,$4,$5) AS data',[subject,campaignId,randomUUID(),'VA',version]);
 await assert.rejects(db.query("INSERT INTO universe.reward_sweepstakes_tickets(campaign_id,account_id,request_id,source) SELECT $1,id,gen_random_uuid(),'earned_sp' FROM universe.accounts WHERE google_subject='legacy-fixture'",[c]));
 assert.equal((await entry('a')).ok,true);assert.equal((await entry('a')).alreadyEntered,true);assert.equal((await entry('b',c,'wrong')).ok,false);
 assert.equal((await q('SELECT universe.portal_rewards($1,$2,$3,$4) AS data',['a','ticket',c,randomUUID()])).ok,false);
 assert.equal((await q('SELECT universe.community_status($1) AS data',['a'])).campaign.participants,1);
 await admin('pause',{reason:'Manual pause future only'});assert.equal((await entry('b')).ok,true);
 await db.query("UPDATE universe.community_campaign_terms SET next_review=now()-interval '1 second' WHERE campaign_id=$1",[c]);
 await db.query("UPDATE universe.community_entry_attestations SET accepted_at=now()-interval '1 day'");
 assert.equal((await q('SELECT universe.community_tick() AS data')).status,'rollover');
 const old=await q('SELECT universe.community_status($1) AS data',['a']);assert.equal(old.campaign.participants,2);
 // Time-travel fixture only.
 await db.query("UPDATE universe.reward_sweepstakes_campaigns SET starts_at=now()-interval '90 days',ends_at=now()-interval '1 second' WHERE id=$1",[c]);
 assert.equal((await q('SELECT universe.community_tick() AS data')).status,'drawn');
 assert.equal((await q('SELECT universe.community_tick() AS data')).status,'idle');
 const w=(await db.query('SELECT a.google_subject AS subject FROM universe.community_winners w JOIN universe.community_draw_snapshot s USING(campaign_id,position) JOIN universe.accounts a ON a.id=s.account_id')).rows[0].subject;
 assert.equal((await q('SELECT universe.community_claim($1,$2) AS data',[w,c])).ok,true);
 await admin('fulfill',{campaignId:c,confirmation:'RECORD EXTERNAL PAYMENT',reference:'fixture only'});
 await assert.rejects(admin('fulfill',{campaignId:c,confirmation:'RECORD EXTERNAL PAYMENT',reference:'duplicate'}));
 await admin('resume',{reason:'Fixture resume'});const c2=(await admin('draft',draft)).campaignId;
 assert.equal((await admin('activate',{campaignId:c2,confirmation:'APPROVE RULES AND RESERVE PRIZE'})).ok,false);
 assert.equal((await admin('status')).control.paused,true);
 assert.equal((await db.query("SELECT count(*)::int n FROM universe.points_entries")).rows[0].n,0);
 // Test replay and exact target in a separate budget month (fixture only).
 await db.query("UPDATE universe.community_prize_reservations SET month=date_trunc('month',now()-interval '1 month')::date,paid_at=now()-interval '1 month'");
 await admin('resume',{reason:'Next fixture month'});
 await admin('activate',{campaignId:c2,confirmation:'APPROVE RULES AND RESERVE PRIZE'});
 for(let i=0;i<50;i++){assert.equal((await entry('member'+i,c2)).ok,true);assert.equal((await entry('member'+i,c2)).alreadyEntered,true);}
 const after=await q('SELECT universe.community_status($1) AS data',[null]);
 assert.equal(after.campaign.participants,50);assert.equal(after.campaign.entries,null);assert.equal(after.campaign.accepting,true);
 assert.equal(JSON.stringify(after).includes('member0'),false);
 await db.query("UPDATE universe.community_campaign_terms SET next_review=now()-interval '1 second' WHERE campaign_id=$1",[c2]);
 await db.query("UPDATE universe.community_entry_attestations SET accepted_at=now()-interval '1 day' WHERE campaign_id=$1",[c2]);
 assert.equal((await q('SELECT universe.community_tick() AS data')).status,'drawn');
 assert.equal((await db.query("SELECT count(*)::int n FROM universe.community_draw_snapshot WHERE campaign_id=$1",[c2])).rows[0].n,50);
 for(let i=0;i<50;i++)await q('SELECT universe.community_wait($1,$2) AS data',['wait'+i,'VA']);
 await q('SELECT universe.community_wait($1,$2) AS data',['wait0','VA']);
 assert.equal((await q('SELECT universe.community_status($1) AS data',[null])).waitlist,50);
 assert.equal((await db.query("SELECT count(*)::int n FROM universe.community_audit WHERE action='waitlist_threshold'")).rows[0].n,1);
 // Counter SQL against actual broker schema, with duplicate per-application activity and excluded test profile.
 const {communityCounter}=await import('../server/community.js');
 await db.exec(await readFile(new URL('../server/schema.sql',import.meta.url),'utf8'));
 await db.query("INSERT INTO sheet_identity_profiles(subject,email,display_name) VALUES('google:real1','r1@example.invalid','One'),('google:real2','r2@example.invalid','Two'),('google:fixture','t@example.invalid','Fixture'),('guest:1','g@example.invalid','Guest')");
 await db.query("INSERT INTO sheet_community_exclusions(subject,reason) VALUES('google:fixture','test')");
 await db.query("INSERT INTO sheet_community_activity(subject,app,activity_day) VALUES('google:real1','onda',current_date),('google:real1','cheat',current_date)");
 assert.equal((await communityCounter(db,{ONDAPULSE_PUBLIC_ORIGIN:'https://onda.sheethole.net'})()).registeredMembers,2);
 console.log('PASS: 50 unique participants, waitlist threshold, excluded test and guest profiles, no duplicate cross-app account, anonymous public output');
 console.log('PASS: migrated existing ledger; free entry, duplicates, pause, rollover, final draw, claim, duplicate fulfillment, budget, no SP movement');
}finally{await db.close();}
