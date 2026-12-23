import {pilotBoard} from './pilot-board.js';
import {entryInput,shippingInput,encryptShipping,decryptShipping} from './community-experience.js';
import {networkReady,networkScreen,recordEntryNetwork,usStates} from './community-network.js';
import {socialVerifier} from './community-social.js';
const social=socialVerifier();
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const prod='https://onda.sheethole.net';
const origins=new Set(['https://www.sheethole.net','https://sheethole.net',prod]);
const allowedAdmin=new Set(['draft','activate','pause','resume','exclude','fulfill','review_claim','ship','view_shipping','delete_shipping']);
const validSubject=s=>typeof s==='string'&&/^google:[A-Za-z0-9_-]{1,248}$/.test(s);
const validState=s=>usStates.has(s); // waitlist only; active entries retain approved jurisdiction checks
const exclusionReasons=new Set(['test','seeded','service','deleted','fraud','duplicate']);
export const activationEnabled=env=>env.ONDAPULSE_PUBLIC_ORIGIN===prod&&env.UNIVERSE_COMMUNITY_SWEEPSTAKES_ENABLED==='1'&&env.UNIVERSE_COMMUNITY_LEGAL_APPROVED==='1'&&env.UNIVERSE_COMMUNITY_OWNER_APPROVED==='1'&&env.UNIVERSE_COMMUNITY_LEGACY_REVIEWED==='1'&&networkReady(env);
// Activity is unique per subject, app and UTC day. Coalesce flight polls,
// including concurrent ones, without caching a failure or crossing pools.
const flightDays = new WeakMap();
export async function recordCommunityActivity(pool,subject,app){
 if(!validSubject(subject)||!['portal','onda','cheat','abyss'].includes(app))return;
 let seen,day;
 if(app==='abyss'){
  seen=flightDays.get(pool);
  if(!seen)flightDays.set(pool,seen=new Map());
  day=Math.floor(Date.now()/86400000);
  if(seen.get(subject)===day)return;
  if(seen.size>=10000)seen.delete(seen.keys().next().value);
  seen.set(subject,day);
 }
 try{await pool.query("INSERT INTO sheet_community_activity(subject,app,activity_day) SELECT subject,$2,(now() AT TIME ZONE 'UTC')::date FROM sheet_identity_profiles WHERE subject=$1 ON CONFLICT DO NOTHING",[subject,app]);}
 catch(error){if(seen&&seen.get(subject)===day)seen.delete(subject);throw error;}
}
export function communityCounter(pool,env,clock=Date.now){
 let cached=null,expiry=0,pending;
 return async()=>{
  if(!pool||env.ONDAPULSE_PUBLIC_ORIGIN!==prod)return {registeredMembers:null};
  if(cached&&clock()<expiry)return cached;
  if(pending)return pending;
  pending=(async()=>{try{
   const {rows:[r]}=await pool.query("SELECT count(*)::integer AS members FROM sheet_identity_profiles p WHERE p.subject ~ '^google:[A-Za-z0-9_-]+$' AND p.email<>'' AND NOT EXISTS(SELECT 1 FROM sheet_community_exclusions e WHERE e.subject=p.subject)");
   cached={registeredMembers:r.members,asOf:new Date(clock()).toISOString()};expiry=clock()+120000;return cached;
  }finally{pending=null;}})();
  return pending;
 };
}
async function analytics(pool){
 const {rows:[r]}=await pool.query(`WITH valid AS (SELECT p.subject FROM sheet_identity_profiles p WHERE p.subject ~ '^google:[A-Za-z0-9_-]+$' AND p.email<>'' AND NOT EXISTS(SELECT 1 FROM sheet_community_exclusions e WHERE e.subject=p.subject)), d AS (SELECT (now() AT TIME ZONE 'UTC')::date AS today)
 SELECT (SELECT count(*) FROM valid)::int AS registered,
 (SELECT count(*) FROM sheet_community_registrations r JOIN valid v USING(subject),d WHERE r.first_registered_at>=d.today::timestamp AT TIME ZONE 'UTC')::int AS today,
 (SELECT count(*) FROM sheet_community_registrations r JOIN valid v USING(subject) WHERE r.first_registered_at>=now()-interval '7 days')::int AS seven_days,
 (SELECT count(*) FROM sheet_community_registrations r JOIN valid v USING(subject) WHERE r.first_registered_at>=now()-interval '30 days')::int AS thirty_days,
 (SELECT count(DISTINCT a.subject) FROM sheet_community_activity a JOIN valid v USING(subject),d WHERE a.activity_day=d.today)::int AS daily_active,
 (SELECT count(DISTINCT a.subject) FROM sheet_community_activity a JOIN valid v USING(subject),d WHERE a.activity_day>=d.today-6)::int AS weekly_active,
 (SELECT count(DISTINCT a.subject) FROM sheet_community_activity a JOIN valid v USING(subject),d WHERE a.activity_day>=d.today-29)::int AS monthly_active,
 (SELECT coalesce(jsonb_object_agg(app,n),'{}') FROM (SELECT app,count(DISTINCT a.subject) n FROM sheet_community_activity a JOIN valid v USING(subject),d WHERE a.activity_day>=d.today-29 GROUP BY app) q) AS apps,
 (SELECT coalesce(jsonb_agg(q),'[]') FROM (SELECT (r.first_registered_at AT TIME ZONE 'UTC')::date day,count(*) n FROM sheet_community_registrations r JOIN valid v USING(subject) GROUP BY 1 ORDER BY 1 DESC LIMIT 90) q) AS registrations`);
 const past=await pool.query("SELECT count(*)::int AS n FROM sheet_community_registrations r WHERE r.first_registered_at>=now()-interval '60 days' AND r.first_registered_at<now()-interval '30 days' AND NOT EXISTS(SELECT 1 FROM sheet_community_exclusions e WHERE e.subject=r.subject)");
 const previous=past.rows[0].n;r.registration_growth_percent=previous>0?Math.round((r.thirty_days-previous)*1000/previous)/10:null;return r;
}
export function communityHandler(pool,ledger,google,env,isAdminEmail,screen=networkScreen(env)){
 const counter=communityCounter(pool,env);
 const call=async(name,args)=>{const placeholders=args.map((_,i)=>'$'+(i+1));return (await ledger.query('SELECT universe.'+name+'('+placeholders.join(',')+') AS data',args)).rows[0].data;};
 return async(req,res,url,readBody)=>{
  const origin=req.headers.origin,method=req.method,path=url.pathname;
  const publicCounter=path==='/api/community/count';
  const answer=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':publicCounter&&status===200?'public,max-age=60':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin',...(origin&&origins.has(origin)?{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true'}:{})});res.end(JSON.stringify(data));};
  if(env.ONDAPULSE_PUBLIC_ORIGIN!==prod)return answer(503,{error:'Production community unavailable'});
  if(publicCounter&&method==='GET'){try{return answer(200,await counter());}catch{return answer(503,{registeredMembers:null});}}
  if(!origins.has(origin)&&!(method==='GET'&&!origin&&path==='/api/community/admin'))return answer(403,{error:'Origin denied'});
  if(method==='OPTIONS'){res.writeHead(204,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin'});return res.end();}
  const session=await google?.session(req);const subject=validSubject(session?.subject)?session.subject:null;
  const valid=subject&&Boolean((await pool.query('SELECT 1 FROM sheet_identity_profiles p WHERE subject=$1 AND NOT EXISTS(SELECT 1 FROM sheet_community_exclusions e WHERE e.subject=p.subject)',[subject])).rows[0]);
  if(path==='/api/community/leaderboard'){
   if(method!=='GET')return answer(405,{error:'Read only'});
   try{return answer(200,await pilotBoard(pool,valid?subject:null));}
   catch{return answer(503,{error:'Standings unavailable'});}
  }
  if(path==='/api/community/admin'){
   if(!valid||!isAdminEmail(session.verified_admin_email,env))return answer(403,{error:'Admin only'});
   if(method==='GET'){const data=await analytics(pool);const networkCounts=await pool.query("SELECT decision,count(*)::int AS observations FROM sheet_community_entry_network WHERE observed_at>=now()-interval '30 days' GROUP BY decision").then(r=>r.rows).catch(()=>null);return answer(200,{metrics:data,networkCounts,engine:ledger?await call('community_admin_v11',[subject,'status',{}]).catch(()=>null):null,activationEnabled:activationEnabled(env),socialProvider:social.health(),networkScreenConfigured:networkReady(env)});}
   if(method!=='POST'||!ledger)return answer(405,{error:'Unavailable'});
   const input=await readBody(req);if(input?.action==='exclude_member'){if(!validSubject(input.subject)||!exclusionReasons.has(input.reason))return answer(400,{error:'Invalid exclusion'});await pool.query('INSERT INTO sheet_community_exclusions(subject,reason) VALUES($1,$2) ON CONFLICT(subject) DO UPDATE SET reason=excluded.reason,marked_at=now()',[input.subject,input.reason]);return answer(200,{ok:true});}
   if(!input||!allowedAdmin.has(input.action))return answer(400,{error:'Invalid action'});
   if(input.action==='activate'&&!activationEnabled(env))return answer(403,{error:'Legal and owner activation gates disabled'});
   if(['fulfill','review_claim','ship','view_shipping','delete_shipping'].includes(input.action)&&env.UNIVERSE_COMMUNITY_FULFILLMENT_ENABLED!=='1')return answer(403,{error:'Fulfillment disabled'});
   try{if(input.action==='view_shipping'){const authorized=(env.UNIVERSE_COMMUNITY_FULFILLMENT_EMAILS||'').split(',').map(x=>x.trim().toLowerCase());if(!authorized.includes(String(session.verified_admin_email).toLowerCase())||!uuid.test(input.campaignId||''))return answer(403,{error:'Fulfillment access denied'});const result=await call('community_admin_v11',[subject,input.action,input]);return answer(200,{ok:true,shipping:result.ciphertext?decryptShipping(result.ciphertext,input.campaignId,env):null});}return answer(200,await call('community_admin_v11',[subject,input.action,input]));}catch{return answer(409,{error:'Action rejected. Check campaign, rules, funding and status.'});}
  }
  if(path==='/api/community/directory'&&method==='GET'){const campaign=url.searchParams.get('campaign');const page=Number(url.searchParams.get('page')||0);if(!ledger||!uuid.test(campaign||'')||!Number.isInteger(page)||page<0||page>1000)return answer(400,{error:'Invalid directory page'});try{return answer(200,await call('community_directory',[campaign,page]));}catch{return answer(503,{error:'Directory unavailable'});}}
  if(path!=='/api/community/giveaway')return answer(404,{error:'Unknown route'});
  if(method==='GET'){
   const stats=await counter().catch(()=>({registeredMembers:null}));
   const engine=ledger?await call('community_experience',[valid?subject.slice(7):null]).catch(()=>null):null;
   if(engine?.campaign)engine.campaign.accepting=engine.campaign.accepting&&activationEnabled(env);
   const email=valid?(await pool.query('SELECT email FROM sheet_identity_profiles WHERE subject=$1',[subject])).rows[0]?.email:null;
   return answer(200,{...stats,verifiedEmail:email||null,signedIn:!!valid,available:!!engine,enabled:activationEnabled(env),...(engine||{campaign:null,paused:true,waitlist:null,history:[],wins:[]})});
  }
  if(method!=='POST')return answer(405,{error:'Method not allowed'});
  if(!valid)return answer(401,{error:'Sign in with an eligible SheeT ID'});
  if(!ledger)return answer(503,{error:'Giveaway service unavailable'});
  const input=await readBody(req);if(!input||typeof input!=='object'||Array.isArray(input))return answer(400,{error:'Invalid request'});
  if(input.action==='wait'&&validState(input.state)&&input.ageConfirmed===true&&input.consent===true)return answer(200,await call('community_wait',[subject.slice(7),input.state]));
  try{
   if(input.action==='preferences'&&Object.keys(input).every(k=>['action','anonymousDirectory','emailNotices','smsOptOut'].includes(k))&&Object.entries(input).every(([k,v])=>k==='action'||typeof v==='boolean'))return answer(200,await call('community_preferences',[subject.slice(7),input]));
   if(input.action==='read_notice'&&uuid.test(input.noticeId||''))return answer(200,await call('community_read_notice',[subject.slice(7),input.noticeId]));
   if(input.action==='claim'&&uuid.test(input.campaignId||'')&&Object.keys(input).every(k=>['action','campaignId','shipping'].includes(k))){
    let encrypted=null;
    if(input.shipping){if(env.UNIVERSE_COMMUNITY_FULFILLMENT_ENABLED!=='1')return answer(403,{error:'Physical fulfillment is disabled'});const validShipping=shippingInput(input.shipping);if(!validShipping)return answer(400,{error:'Review shipping information'});encrypted=encryptShipping(validShipping,input.campaignId,env);}
    const result=await call('community_claim_v11',[subject.slice(7),input.campaignId,encrypted]);return answer(result.ok?200:409,result);
   }
   if(input.action!=='enter'||!activationEnabled(env)||!uuid.test(input.campaignId||'')||!uuid.test(input.requestId||''))return answer(403,{error:'Free entry unavailable'});
   const {networkDisclosureAccepted,...entryPayload}=input;
   const entry=entryInput(entryPayload);if(!entry||networkDisclosureAccepted!==true)return answer(400,{error:'Eligibility, rules or IP screening acknowledgment missing'});
   const check=await screen(req,subject);
   if(check.status==='rate_limited')return answer(429,{error:'Too many entry attempts. Please try again shortly.'});
   await recordEntryNetwork(pool,subject,input.campaignId,input.requestId,check);
   if(check.status==='blocked')return answer(403,{error:'Entry unavailable on a VPN, proxy, anonymous relay or hosting network. Use a regular connection or contact support.'});
   if(check.status!=='clear'||!check.ip)return answer(503,{error:'Network screening unavailable. Please try again later.'});
   const result=await call('community_enter_v11',[subject.slice(7),input.campaignId,input.requestId,entry]);return answer(result.ok?200:409,result);
  }catch{return answer(409,{error:'Action unavailable; retry safely'});}
 };
}
export function startCommunityJob(ledger,env,pool){
 // Tick existing campaigns regardless of manual pause or activation gate; never launch automatically.
 if(!ledger||env.ONDAPULSE_PUBLIC_ORIGIN!==prod)return ()=>{};
 let nextPurge=0,busy=false;const tick=async()=>{if(busy)return;busy=true;try{if(pool&&Date.now()>=nextPurge){await pool.query("DELETE FROM sheet_community_entry_network WHERE observed_at < now()-interval '30 days'").then(()=>{nextPurge=Date.now()+86400000;}).catch(()=>{});}await ledger.query('SELECT universe.community_tick_v11()');}catch{/* migration may not yet be applied */}finally{busy=false;}};
 const timer=setInterval(tick,60000);timer.unref?.();void tick();return ()=>clearInterval(timer);
}
