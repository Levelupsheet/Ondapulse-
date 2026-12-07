// Only verified Google subjects reach this service; no user IDs, prices or balances are accepted from clients.
import {respinOperation,validReplacement,SHIP_LIMIT} from './abyss-respin.js';
import {rewardBalance} from './abyss-rewards.js';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export function rewardRequest(input){
 if(!input||Array.isArray(input)||typeof input!=='object'||!['respin','cheat','alpha','ticket','free_ticket'].includes(input.action)||typeof input.requestId!=='string'||!uuid.test(input.requestId)||typeof input.selection!=='string'||input.selection.length>200)return null;
 const ticket=['ticket','free_ticket'].includes(input.action);
 if(Object.keys(input).length!==(ticket?4:input.action==='respin'&&input.removeShip?4:3)||(input.removeShip!==undefined&&(input.action!=='respin'||!validReplacement(input.removeShip)))||(ticket&&input.acceptedRules!==true))return null;
 if(['respin','alpha'].includes(input.action)&&input.selection!=='')return null;
 return input;
}
export async function publishedBanks(env,request=fetch){
 const port=env.ONDAPULSE_PUBLIC_ORIGIN==='https://onda-staging.sheethole.net'?4312:4322;
 const response=await request('http://127.0.0.1:'+port+'/api/content/pools',{signal:AbortSignal.timeout(3000),redirect:'error'});
 if(!response.ok)throw Error('Published test banks unavailable');
 const data=await response.json();
 return (Array.isArray(data.pools)?data.pools:[]).filter(p=>typeof p.key==='string'&&p.key.length<=200&&p.questionCount>0&&['TRAINING','CERTIFICATIONS','TEST_NOW'].includes(p.lane)).slice(0,200).map(p=>({key:p.key,label:String(p.label||p.certExam||p.key).slice(0,120),questionCount:p.questionCount}));
}
async function ledgerAction(ledger,subject,action='status',selection='',request=null){
 if(!subject.startsWith('google:'))throw Error('Invalid identity');
 return (await ledger.query('SELECT universe.portal_rewards($1,$2,$3,$4) AS data',[subject.slice(7),action,selection,request])).rows[0].data;
}
async function alphaReady(pool,env){return env.ONDA_PUBLIC_WORKSPACE==='true'&&Boolean((await pool.query('SELECT 1 FROM research_briefs LIMIT 1')).rows[0]);}
export async function rewardCatalog(pool,ledger,subject,env,respin,request=fetch){
 const status=await ledgerAction(ledger,subject);
 const banks=await publishedBanks(env,request).catch(()=>[]);
 const {rows}=await pool.query('SELECT ship_number,color FROM sheet_abyss_owned_ships WHERE subject=$1 UNION SELECT ship_number,color FROM sheet_abyss_profiles WHERE subject=$1',[subject]);
 return {...status,banks,respinEnabled:respin&&rows.length>0&&rows.length<=SHIP_LIMIT,ownedShipCount:rows.length,ownedShips:rows.map(s=>({shipNum:s.ship_number,color:s.color})),shipLimit:SHIP_LIMIT,alphaEnabled:status.alphaEnabled&&await alphaReady(pool,env),campaign:env.UNIVERSE_SWEEPSTAKES_ENABLED==='1'?status.campaign:null};
}
export async function redeemReward(pool,ledger,subject,env,respin,raw,request=fetch){
 const input=rewardRequest(raw);if(!input)return {status:400,data:{error:'Invalid reward request'}};
 const {action,selection,requestId}=input;
 if(action==='respin'){
  if(!respin)return {status:503,data:{error:'Respins unavailable'}};
  const result=await respinOperation(pool,ledger,subject,requestId,input.removeShip);
  if(result.status!==200)return result;
  return {status:200,data:{ok:true,ship:result.data.ship,balance:await rewardBalance(ledger,subject)}};
 }
 if(action==='cheat'){
  if(!(await publishedBanks(env,request)).some(b=>b.key===selection))return {status:404,data:{error:'Published test bank unavailable'}};
 }
 if(action==='alpha'&&!await alphaReady(pool,env))return {status:503,data:{error:'Onda research pass is not available yet'}};
 if(['ticket','free_ticket'].includes(action)&&env.UNIVERSE_SWEEPSTAKES_ENABLED!=='1')return {status:503,data:{error:'No approved campaign is open'}};
 const result=await ledgerAction(ledger,subject,action,selection,requestId);
 if(action==='cheat'&&!result.unlocked)return {status:result.enabled?402:503,data:{error:result.enabled?'Not enough SP':'Test bank unlock unavailable'}};
 if(action!=='cheat'&&!result.ok)return {status:409,data:result};
 return {status:200,data:{...result,ok:true,balance:await rewardBalance(ledger,subject)}};
}
export async function unlockedResearch(pool,ledger,subject){
 const status=await ledgerAction(ledger,subject);
 if(!status.alphaExpiresAt||new Date(status.alphaExpiresAt)<=new Date())return null;
 const {rows}=await pool.query('SELECT asset_id,generated_at,brief FROM research_briefs ORDER BY generated_at DESC LIMIT 10');
 return {expiresAt:status.alphaExpiresAt,briefs:rows};
}

