import {guestOperation} from './abyss-guest.js'
import {recordCommunityActivity} from './community.js';
import {stagingPayBridge} from './pay/staging-bridge.js';
import {rewardCatalog,redeemReward,unlockedResearch} from './portal-rewards.js';
import {upgradeSelected,workshop,repairSelected,hull,buyWarpSelected,ownedWarps,WARP_PRICE,ownedChargers,CHARGER_PRICE} from './abyss-progress.js';
import {RULES_VERSION} from './abyss-simulation.js';
import {RESPIN_PRICE,replaceDestroyed,respinsEnabled,respinOperation,recoverRespin,respinsReady,waitingRespin} from './abyss-respin.js';
import {closeAbyssSession} from './abyss-lifecycle.js';
import {authorityEnabled,authorityOperation} from './abyss-authority-store.js';
import {sellShards,rewardsEnabled,rewardReceipt,rewardBalance,retryRewards} from './abyss-rewards.js';
import {factionsReady,factionBoard,joinFaction,membership,depositLoot,vaultWorth} from './abyss-faction-store.js';
import { createHash, randomBytes, randomInt } from 'node:crypto';
const token = () => randomBytes(32).toString('base64url');
const hash = value => createHash('sha256').update(value).digest('base64url');
const validToken = value => typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
const apps = new Set(['abyss','cheat']);
// Flight polls arrive many times a second; a verified session is trusted for a few
// seconds. Signing out (DELETE) removes it at once.
const liveSessions=new Map(),SESSION_TTL_MS=5000;
async function liveSession(pool,digest){
  const hit=liveSessions.get(digest);
  if(hit&&hit.until>Date.now())return hit.subject;
  const {rows}=await pool.query('SELECT subject FROM sheet_abyss_sessions WHERE token_hash=$1 AND expires_at>now()',[digest]);
  if(!rows[0]){liveSessions.delete(digest);return null;}
  if(liveSessions.size>10000)liveSessions.clear();
  liveSessions.set(digest,{subject:rows[0].subject,until:Date.now()+SESSION_TTL_MS});
  return rows[0].subject;
}
const colors = new Set(['red','green','blue','orange','purple']);

// The Unreal desktop game receives its code on this computer (RFC 8252 loopback redirect, PKCE as for the web).
const desktopPort = value => typeof value === 'string' && /^[1-9][0-9]{4}$/.test(value) && Number(value) >= 49152 && Number(value) <= 65535;
export function sheetFlow(params) {
  const app=params.get('app'), state=params.get('state'), challenge=params.get('challenge'), port=params.get('port');
  if (!(apps.has(app) && validToken(state) && validToken(challenge))) return null;
  if (port === null) return {app,state,challenge};
  return app === 'abyss' && desktopPort(port) ? {app,state,challenge,port} : null;
}
export function sheetDesktopCallback(flow) {
  return flow?.port && desktopPort(flow.port) ? 'http://127.0.0.1:'+flow.port+'/callback' : null;
}
export function sheetAuthorizePath(flow) {
  return '/api/auth/sheet/authorize?' + new URLSearchParams(flow);
}
export function sheetApplicationOrigin(origin,app) {
  if (!apps.has(app)) return null;
  if (origin === 'https://onda.sheethole.net') return 'https://'+app+'.sheethole.net';
  if (origin === 'https://onda-staging.sheethole.net') return 'https://'+app+'-staging.sheethole.net';
  return null;
}
export function sheetPortalOrigin(origin) {
  if(origin==='https://onda.sheethole.net')return 'https://www.sheethole.net';
  if(origin==='https://onda-staging.sheethole.net')return 'https://www-staging.sheethole.net';
  return null;
}
export const ABYSS_REROLL_PRICE=RESPIN_PRICE;
export function rollAbyssShip(draw=randomInt){
 const weighted=['red','red','red','red','red','red','red','red','red','red','green','green','green','green','green','green','blue','blue','blue','orange','purple'];
 return {shipNum:draw(1,4),color:weighted[draw(0,weighted.length)]};
}
const shipFromRow=r=>r?{shipNum:r.ship_number,color:r.color}:null;
async function ownedShips(db,subject){
 const {rows}=await db.query('SELECT ship_number,color FROM sheet_abyss_owned_ships WHERE subject=$1 UNION SELECT ship_number,color FROM sheet_abyss_profiles WHERE subject=$1 ORDER BY ship_number,color',[subject]);
 return rows.map(shipFromRow);
}
export async function abyssShipOperation(pool,subject,action,choice=null){
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  await db.query('SELECT subject FROM sheet_identity_profiles WHERE subject=$1 FOR UPDATE',[subject]);
  const confirmed=shipFromRow((await db.query('SELECT ship_number,color FROM sheet_abyss_profiles WHERE subject=$1',[subject])).rows[0]);
  let pending=shipFromRow((await db.query('SELECT ship_number,color FROM sheet_abyss_pending_rolls WHERE subject=$1',[subject])).rows[0]);
  if(action==='select'){
   if(!confirmed||!validShip(choice)||!(await ownedShips(db,subject)).some(s=>s.shipNum===choice.shipNum&&s.color===choice.color)){
    await db.query('COMMIT');return {status:403,data:{error:'Ship is not in your collection.'}};
   }
   // Retain the legacy active ship before changing selection.
   await db.query('INSERT INTO sheet_abyss_owned_ships(subject,ship_number,color) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[subject,confirmed.shipNum,confirmed.color]);
   await db.query('UPDATE sheet_abyss_profiles SET ship_number=$2,color=$3,updated_at=now() WHERE subject=$1',[subject,choice.shipNum,choice.color]);
   await db.query('COMMIT');return {status:200,data:{ship:choice}};
  }
  if(confirmed){await db.query('COMMIT');return {status:409,data:{error:'Ship already confirmed. Select a saved hull or use the hangar roll options.',ship:confirmed}};}
  if(action==='roll'){
   if(!pending){pending=rollAbyssShip();await db.query('INSERT INTO sheet_abyss_pending_rolls(subject,ship_number,color) VALUES($1,$2,$3)',[subject,pending.shipNum,pending.color]);}
   await db.query('COMMIT');return {status:200,data:{pendingShip:pending}};
  }
  if(!pending){await db.query('COMMIT');return {status:409,data:{error:'Roll a ship first.'}};}
  await db.query('INSERT INTO sheet_abyss_profiles(subject,ship_number,color) VALUES($1,$2,$3)',[subject,pending.shipNum,pending.color]);
  await db.query('INSERT INTO sheet_abyss_owned_ships(subject,ship_number,color) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[subject,pending.shipNum,pending.color]);
  await db.query('DELETE FROM sheet_abyss_pending_rolls WHERE subject=$1',[subject]);
  await db.query('COMMIT');return {status:200,data:{ship:pending}};
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}
export function validShip(value) {
  return value && Object.keys(value).length===2 && Number.isInteger(value.shipNum) && value.shipNum>=1 && value.shipNum<=3 && colors.has(value.color);
}
function reply(res,status,data) {
  res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'});
  res.end(JSON.stringify(data));
}
function redirect(res,location) {
  res.writeHead(303,{Location:location,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'});res.end();
}
async function body(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type']??'')) return null;
  let size=0;const parts=[];
  for await(const part of req){size+=part.length;if(size>2048)return null;parts.push(part);}
  try{return JSON.parse(Buffer.concat(parts).toString('utf8'));}catch{return null;}
}
export function sheetIdentity(pool,google,env,ledger=null) {
  const origin=env.ONDAPULSE_PUBLIC_ORIGIN;
  if(!pool||!google||!sheetApplicationOrigin(origin,'abyss'))return null;
  const earn=rewardsEnabled(env,ledger);
  const respin=respinsEnabled(env,earn);
  const stagingPay=stagingPayBridge(env,google,pool);
  // On unless ABYSS_FACTIONS_V1=0, and only once this database has both faction tables.
  const factionsOpen=()=>factionsReady(pool,env);
  return async function handle(req,res,url) {
    const path=url.pathname,method=req.method;
    if(path.startsWith('/api/auth/sheet/pay/'))return stagingPay(req,res,url,body);
    if(path==='/api/auth/sheet/rewards'||path==='/api/auth/sheet/rewards/research'){
      const requested=req.headers.origin;
      const allowed=[sheetPortalOrigin(origin),...(origin==='https://onda.sheethole.net'?['https://sheethole.net']:[])];
      if(!allowed.includes(requested))return reply(res,403,{error:'Unavailable'});
      const headers={'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':requested,'Access-Control-Allow-Credentials':'true','Vary':'Origin'};
      const answer=(status,data)=>{res.writeHead(status,headers);res.end(JSON.stringify(data));};
      if(method==='OPTIONS'){res.writeHead(204,{...headers,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'});return res.end();}
      if(!earn)return answer(503,{error:'Shared rewards unavailable'});
      const session=await google.session(req);
      if(!session?.subject||(await pool.query('SELECT subject FROM sheet_identity_profiles WHERE subject=$1',[session.subject])).rows.length===0)return answer(401,{error:'Log in first'});
      try{
        if(path.endsWith('/research')&&method==='GET'){const data=await unlockedResearch(pool,ledger,session.subject);return answer(data?200:403,data||{error:'No active research pass'});}
        if(path.endsWith('/research'))return answer(405,{error:'Method not allowed'});
        if(method==='GET')return answer(200,await rewardCatalog(pool,ledger,session.subject,env,respin));
        if(method==='POST'){const result=await redeemReward(pool,ledger,session.subject,env,respin,await body(req));return answer(result.status,result.data);}
        return answer(405,{error:'Method not allowed'});
      }catch{return answer(503,{error:'Reward service unavailable. Retry the same redemption if pending.'});}
    }
    // Public faction standings for the game hub and the main site: faction totals and the
    // public display names of the top contributors. No cookie is read and no account data is sent.
    if(path==='/api/auth/sheet/abyss-factions'&&method==='GET'){
      if(!await factionsOpen())return reply(res,404,{error:'Unavailable'});
      const requested=req.headers.origin;
      const open=[sheetPortalOrigin(origin),sheetApplicationOrigin(origin,'abyss'),...(origin==='https://onda.sheethole.net'?['https://sheethole.net']:[])].includes(requested);
      let board;
      try{board=await factionBoard(pool);}catch{return reply(res,503,{error:'Standings unavailable'});}
      res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'public, max-age=30','X-Content-Type-Options':'nosniff','Vary':'Origin',...(open?{'Access-Control-Allow-Origin':requested}:{})});
      return res.end(JSON.stringify(board));
    }
    if(path==='/api/auth/sheet/status'&&method==='GET'){
      const allowed=[sheetPortalOrigin(origin),...(origin==='https://onda.sheethole.net'?['https://sheethole.net']:[])];
      const requested=req.headers.origin;
      if(!allowed.includes(requested))return reply(res,403,{error:'Unavailable'});
      const session=await google.session(req);
      const profile=session?.subject && (await pool.query('SELECT display_name FROM sheet_identity_profiles WHERE subject=$1',[session.subject])).rows[0];
      res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':requested,'Access-Control-Allow-Credentials':'true','Vary':'Origin'});
      if(profile&&origin==='https://onda.sheethole.net')void recordCommunityActivity(pool,session.subject,'portal').catch(()=>{});
      const pointsBalance=profile&&earn?await rewardBalance(ledger,session.subject).catch(()=>null):undefined;
      return res.end(JSON.stringify({signedIn:Boolean(profile),...(profile?{displayName:typeof profile.display_name==='string'?profile.display_name.slice(0,100):null,...(earn?{pointsBalance}:{})}:{})}));
    }
    if(path==='/api/auth/sheet/authorize'&&method==='GET'){
      const flow=sheetFlow(url.searchParams);
      if(!flow)return reply(res,400,{error:'Invalid sign-in request'});
      // An explicit Abyss account switch bypasses the existing broker session once.
      // The OAuth callback uses the original PKCE handoff without the switch flag.
      if(flow.app==='abyss'&&url.searchParams.get('select_account')==='1')return redirect(res,'/api/auth/google?'+new URLSearchParams(flow));
      const session=await google.session(req);
      const profile=session?.subject && (await pool.query('SELECT subject FROM sheet_identity_profiles WHERE subject=$1',[session.subject])).rows[0];
      if(!profile)return redirect(res,'/api/auth/google?'+new URLSearchParams(flow));
      const code=token();
      await pool.query('DELETE FROM sheet_login_codes WHERE expires_at<=now()');
      await pool.query("INSERT INTO sheet_login_codes(code_hash,subject,app,challenge,expires_at) VALUES($1,$2,$3,$4,now()+interval '90 seconds')",[hash(code),session.subject,flow.app,flow.challenge]);
      const target=sheetDesktopCallback(flow)||sheetApplicationOrigin(origin,flow.app)+(flow.app==='abyss'?'/api/sheet/callback':'/api/auth/sheet/callback');
      return redirect(res,target+'?'+new URLSearchParams({code,state:flow.state}));
    }
    if(path==='/api/auth/sheet/exchange'&&method==='POST'){
      const input=await body(req);
      if(!input||!apps.has(input.app)||!validToken(input.code)||!validToken(input.verifier))return reply(res,400,{error:'Invalid code'});
      // A single DELETE is atomic; only one redemption can succeed.
      const {rows}=await pool.query('DELETE FROM sheet_login_codes WHERE code_hash=$1 AND app=$2 AND challenge=$3 AND expires_at>now() RETURNING subject',[hash(input.code),input.app,hash(input.verifier)]);
      if(!rows[0])return reply(res,401,{error:'Expired or invalid code'});
      const subject=rows[0].subject;
      if(origin==='https://onda.sheethole.net')void recordCommunityActivity(pool,subject,input.app).catch(()=>{});
      if(input.app==='cheat'){
        const profile=(await pool.query('SELECT email,display_name,picture FROM sheet_identity_profiles WHERE subject=$1',[subject])).rows[0];
        if(!profile)return reply(res,401,{error:'Identity unavailable'});
        return reply(res,200,{id:subject,email:profile.email,name:profile.display_name,picture:profile.picture});
      }
      const session=token();
      await pool.query('DELETE FROM sheet_abyss_sessions WHERE expires_at<=now()');
      await pool.query("INSERT INTO sheet_abyss_sessions(token_hash,subject,expires_at) VALUES($1,$2,now()+interval '8 hours')",[hash(session),subject]);
      return reply(res,200,{session});
    }
    if(path==='/api/auth/sheet/abyss-guest'&&method==='POST'&&earn){
      const bearer=req.headers.authorization?.slice(7)
      if(!validToken(bearer))return reply(res,401,{error:'Guest ID required'})
      const result=await guestOperation(pool,hash(bearer),await body(req),rollAbyssShip)
      return reply(res,result.status,result.data)
    }
    if(path==='/api/auth/sheet/abyss-authority'&&method==='POST'){
      if(!authorityEnabled(env)&&!earn)return reply(res,404,{error:'Unavailable'});
      const session=req.headers.authorization?.startsWith('Bearer ')?req.headers.authorization.slice(7):null;
      if(!validToken(session))return reply(res,401,{error:'Sign in first'});
      const digest=hash(session);
      const subject=await liveSession(pool,digest);
      if(!subject)return reply(res,401,{error:'Session expired'});
      const input=await body(req);
      if(origin==='https://onda.sheethole.net')void recordCommunityActivity(pool,subject,'abyss').catch(()=>{});
      if(earn&&input?.action==='claim'&&Object.keys(input).length===2&&typeof input.runId==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(input.runId)){
        const reward=await rewardReceipt(pool,ledger,subject,input.runId);
        return reply(res,reward?200:404,{reward});
      }
      const result=await authorityOperation(pool,subject,digest,input,earn);
      return reply(res,result.status,result.data);
    }
    if(path==='/api/auth/sheet/abyss-practice')return reply(res,410,{error:'Score submission retired'});
    if(path==='/api/auth/sheet/abyss-profile'&&['GET','POST','DELETE'].includes(method)){
      const session=req.headers.authorization?.startsWith('Bearer ')?req.headers.authorization.slice(7):null;
      if(!validToken(session))return reply(res,401,{error:'Sign in first'});
      const digest=hash(session);
      if(method==='DELETE'){
        liveSessions.delete(digest);
        await closeAbyssSession(pool,digest);
        return reply(res,200,{ok:true});
      }
      const {rows}=await pool.query('SELECT subject FROM sheet_abyss_sessions WHERE token_hash=$1 AND expires_at>now()',[digest]);
      if(!rows[0])return reply(res,401,{error:'Session expired'});
      const subject=rows[0].subject;
      if(method==='POST'){
        const input=await body(req);
        if(earn&&input?.action==='linkGuest'&&validToken(input.guest)){
          const result=await guestOperation(pool,hash(input.guest),null,null,subject)
          return reply(res,result.status,result.data)
        }
        if(input?.action==='sellShards'&&Object.keys(input).length===3){
          if(!earn)return reply(res,503,{error:'Exchange unavailable'});
          const sale=await sellShards(pool,ledger,subject,input.requestId,input.points);
          return reply(res,sale.status,sale.data);
        }
        if(earn&&input?.action==='upgrade'&&Object.keys(input).length===3){
          const result=await upgradeSelected(pool,subject,input.system,input.rank);
          return result?reply(res,200,result):reply(res,409,{error:'Check parts, rank and shard balance in the hangar.'});
        }
        if(input?.action==='repair'&&Object.keys(input).length===2&&validShip(input.ship)){
          if(!earn)return reply(res,503,{error:'Hangar unavailable'});
          return await repairSelected(pool,subject,input.ship)?reply(res,200,{repaired:true}):reply(res,409,{error:'Check the selected hull and shard balance.'});
        }
        if(['warp','charger'].includes(input?.action)&&Object.keys(input).length===1){
          if(!earn)return reply(res,503,{error:'Hangar unavailable'});
          const charger=input.action==='charger';
          const bought=await buyWarpSelected(pool,subject,charger);
          return bought?reply(res,200,bought):reply(res,409,{error:charger?'Return to the hangar with '+CHARGER_PRICE+' shards and a free shield slot (max 3).':'Need '+WARP_PRICE+' shards and a free warp slot (max 3).'});
        }
        if(input?.action==='joinFaction'&&Object.keys(input).length===2&&typeof input.faction==='string'){
          if(!await factionsOpen())return reply(res,503,{error:'Factions are not open yet'});
          const result=await joinFaction(pool,subject,input.faction);
          return reply(res,result.status,result.data);
        }
        // Boss loot from the pilot's vault becomes faction XP. No quantity or weight is accepted.
        if(input?.action==='depositLoot'&&Object.keys(input).length===1){
          if(!await factionsOpen())return reply(res,503,{error:'Factions are not open yet'});
          const result=await depositLoot(pool,subject);
          return reply(res,result.status,result.data);
        }
        if(input?.action==='salvageHull'&&Object.keys(input).length===2&&validShip(input.ship)){
          if(!earn)return reply(res,503,{error:'Hangar unavailable'});
          const result=await replaceDestroyed(pool,subject,input.ship);
          return reply(res,result.status,result.data);
        }
        if(input?.action==='respin'){
          if(!respin)return reply(res,503,{error:'Respins are not available yet'});
          // Never take a new order the ledger cannot settle; a saved one may still be retried.
          const rolls=await respinsReady(ledger);
          if(!rolls.ready&&!await waitingRespin(pool,subject))return reply(res,503,{error:'Boosted rolls are unavailable right now.',reason:rolls.why});
          if((![2,3].includes(Object.keys(input).length)||(Object.keys(input).length===3&&!validShip(input.removeShip)))||typeof input.requestId!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(input.requestId))return reply(res,400,{error:'Invalid request'});
          const result=await respinOperation(pool,ledger,subject,input.requestId,input.removeShip);
          return reply(res,result.status,result.data);
        }
        if(!input||!((Object.keys(input).length===1&&['roll','confirm'].includes(input.action))||(Object.keys(input).length===2&&input.action==='select'&&validShip(input.ship))))return reply(res,400,{error:'Roll or confirm a server-selected ship.'});
        const result=await abyssShipOperation(pool,subject,input.action,input.ship);
        return reply(res,result.status,result.data);
      }
      // Boosted rolls are offered only while the ledger can settle them. While it cannot,
      // a saved order is reported as waiting and the ledger is left alone.
      const rolls=respin?await respinsReady(ledger):null;
      const recovery=rolls?.ready?await recoverRespin(pool,ledger,subject):null;
      const waiting=recovery?.data.pendingRespin||(respin&&!rolls.ready?await waitingRespin(pool,subject,rolls.why):null);
      // A slow or missing standings read must never keep a pilot out of the hangar.
      const factions=await factionsOpen()?await factionBoard(pool).catch(()=>null):null;
      const ship=(await pool.query('SELECT ship_number,color,progression FROM sheet_abyss_profiles WHERE subject=$1',[subject])).rows[0];
      const pending=(await pool.query('SELECT ship_number,color FROM sheet_abyss_pending_rolls WHERE subject=$1',[subject])).rows[0];
      const profile=(await pool.query('SELECT display_name FROM sheet_identity_profiles WHERE subject=$1',[subject])).rows[0];
      return reply(res,200,{signedIn:true,displayName:typeof profile?.display_name==='string'?profile.display_name.slice(0,100):null,ship:shipFromRow(ship),rulesVersion:RULES_VERSION,shards:ship?.progression?.shards??0,warps:ownedWarps(ship?.progression),warpPrice:WARP_PRICE,chargers:ownedChargers(ship?.progression),chargerPrice:CHARGER_PRICE,...(earn&&ship?{workshop:workshop(ship.progression)}:{}),ownedShips:(await ownedShips(pool,subject)).map(s=>({...s,progress:hull(ship?.progression,s)})),pendingShip:shipFromRow(pending),...(waiting?{pendingRespin:waiting}:{}),...(process.env.ABYSS_ENCOUNTERS_V2==='1'?{encounters:true}:{}),rerollPrice:ABYSS_REROLL_PRICE,rerollsEnabled:!!rolls?.ready,...(rolls?.ready?{}:{rerollsOff:!earn?'sp-ledger-off':!respin?'switch-off':rolls.why}),rewardsEnabled:earn,...(factions?{faction:membership(ship?.progression),factions,vault:vaultWorth(ship?.progression)}:{}),...(earn?{pointsBalance:await (async()=>{try{await retryRewards(pool,ledger,subject);return await rewardBalance(ledger,subject);}catch{return null;}})() }:{})});
    }
    return reply(res,404,{error:'Unavailable'});
  };
}
