import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {Readable} from 'node:stream';
import {RULES_VERSION} from '../server/abyss-simulation.js';
import {sheetIdentity,sheetApplicationOrigin,validShip} from '../server/sheet-id.js';
const random=()=>randomBytes(32).toString('base64url');
const hash=v=>createHash('sha256').update(v).digest('base64url');
function fixture(ledger=null){
 const profiles=new Map([['google:one',{email:'one@example.test',display_name:'One',picture:null}],['google:two',{email:'two@example.test',display_name:'Two',picture:null}]]);
 const codes=new Map(),sessions=new Map(),ships=new Map(),pending=new Map(),owned=new Map(),closedRuns=[];
 const pool={query:async(sql,p=[])=>{
  if(['BEGIN','COMMIT','ROLLBACK'].includes(sql))return {rows:[]};
  if(sql.includes('MAX(reported_score)'))return {rows:[{best:0}]};
  if(sql.startsWith('SELECT display_name FROM sheet_identity_profiles'))return {rows:profiles.has(p[0])?[{display_name:profiles.get(p[0]).display_name}]:[]};
  if(sql.startsWith('SELECT subject FROM sheet_identity_profiles'))return {rows:profiles.has(p[0])?[{subject:p[0]}]:[]};
  if(sql.startsWith('DELETE FROM sheet_login_codes WHERE expires'))return {rows:[]};
  if(sql.startsWith('INSERT INTO sheet_login_codes')){codes.set(p[0],{subject:p[1],app:p[2],challenge:p[3]});return {rows:[]};}
  if(sql.startsWith('DELETE FROM sheet_login_codes WHERE code_hash')){const c=codes.get(p[0]);if(!c||c.app!==p[1]||c.challenge!==p[2])return {rows:[]};codes.delete(p[0]);return {rows:[{subject:c.subject}]};}
  if(sql.startsWith('SELECT email,display_name'))return {rows:profiles.has(p[0])?[profiles.get(p[0])]:[]};
  if(sql.startsWith('DELETE FROM sheet_abyss_sessions WHERE expires'))return {rows:[]};
  if(sql.startsWith('INSERT INTO sheet_abyss_sessions')){sessions.set(p[0],p[1]);return {rows:[]};}
  if(sql.startsWith('SELECT subject FROM sheet_abyss_sessions'))return {rows:sessions.has(p[0])?[{subject:sessions.get(p[0])}]:[]};
  if(sql.startsWith('DELETE FROM sheet_abyss_sessions WHERE token_hash')){sessions.delete(p[0]);return {rows:[]};}
  if(sql.startsWith('INSERT INTO sheet_abyss_pending_rolls')){pending.set(p[0],{ship_number:p[1],color:p[2]});return {rows:[]};}
  if(sql.startsWith('DELETE FROM sheet_abyss_pending_rolls')){pending.delete(p[0]);return {rows:[]};}
  if(sql.startsWith('SELECT ship_number')&&sql.includes('sheet_abyss_pending_rolls'))return {rows:pending.has(p[0])?[pending.get(p[0])]:[]};
  if(sql.startsWith('UPDATE sheet_abyss_')&&sql.includes("status='abandoned'")){closedRuns.push({sql,subject:p[0],sessionHash:p[1]});return {rows:[]};}
  if(sql.startsWith('INSERT INTO sheet_abyss_owned_ships')){const a=owned.get(p[0])||[];if(!a.some(r=>r.ship_number===p[1]&&r.color===p[2]))a.push({ship_number:p[1],color:p[2]});owned.set(p[0],a);return {rows:[]};}
  if(sql.startsWith('SELECT ship_number,color FROM sheet_abyss_owned_ships')){const a=[...(owned.get(p[0])||[])];const ship=ships.get(p[0]);if(ship&&!a.some(r=>r.ship_number===ship.ship_number&&r.color===ship.color))a.push(ship);return {rows:a};}
  if(sql.startsWith('UPDATE sheet_abyss_profiles')){ships.set(p[0],{ship_number:p[1],color:p[2]});return {rows:[]};}
  if(sql.startsWith('INSERT INTO sheet_abyss_profiles')){ships.set(p[0],{ship_number:p[1],color:p[2]});return {rows:[]};}
  if(sql.startsWith('SELECT ship_number'))return {rows:ships.has(p[0])?[ships.get(p[0])]:[]};
  throw Error('Unexpected SQL '+sql);
 }};
 pool.connect=async()=>({query:pool.query,release(){}});
 const handler=sheetIdentity(pool,{session:async req=>req.headers.fixtureSubject?{subject:req.headers.fixtureSubject}:null},{ONDAPULSE_PUBLIC_ORIGIN:'https://onda.sheethole.net',...(ledger?{ABYSS_SP_EARNING:'1'}:{})},ledger);
 const invoke=async(path,method='GET',data,headers={})=>{
  const req=Readable.from(data?[Buffer.from(JSON.stringify(data))]:[]);
  req.method=method;req.headers={...headers,...(data?{'content-type':'application/json'}:{})};
  const result={writeHead(status,headers){this.status=status;this.headers=headers},end(body){this.body=body?JSON.parse(body):undefined}};
  await handler(req,result,new URL(path,'https://onda.sheethole.net'));return result;
 };
 return {invoke,closedRuns,owned};
}
test('single-use PKCE handoff, app binding, profile persistence and user separation',async()=>{
 const {invoke,closedRuns,owned}=fixture();
 const authorize=async(app,subject)=>{
  const state=random(),verifier=random(),challenge=hash(verifier);
  const url='/api/auth/sheet/authorize?'+new URLSearchParams({app,state,challenge});
  const response=await invoke(url,'GET',null,{fixtureSubject:subject});
  return {code:new URL(response.headers.Location).searchParams.get('code'),state,verifier,response};
 };
 const a=await authorize('abyss','google:one');
 assert.equal(new URL(a.response.headers.Location).origin,'https://abyss.sheethole.net');
 assert.equal(new URL(a.response.headers.Location).searchParams.get('state'),a.state);
 const exchange=(app,code,verifier)=>invoke('/api/auth/sheet/exchange','POST',{app,code,verifier});
 assert.equal((await exchange('cheat',a.code,a.verifier)).status,401);
 assert.equal((await exchange('abyss',a.code,random())).status,401);
 const auth=await exchange('abyss',a.code,a.verifier);assert.equal(auth.status,200);
 assert.equal((await exchange('abyss',a.code,a.verifier)).status,401);
 const headers={authorization:'Bearer '+auth.body.session};
 const profile='/api/auth/sheet/abyss-profile';
 const emptyProfile={signedIn:true,displayName:'One',rulesVersion:RULES_VERSION,shards:0,warps:0,warpPrice:30,chargers:0,chargerPrice:15,
  ship:null,ownedShips:[],pendingShip:null,rerollPrice:50,rerollsEnabled:false,rerollsOff:'sp-ledger-off',rewardsEnabled:false};
 const initialProgress={gear:0,xp:0,stage:1,disabled:false,level:1,saved:false,next:250,damage:0,cost:0,repairs:0};
 assert.deepEqual((await invoke(profile,'GET',null,headers)).body,emptyProfile);
 assert.equal((await invoke(profile,'POST',{shipNum:1,color:'green',subject:'google:two'},headers)).status,400);
 assert.equal((await invoke(profile,'POST',{shipNum:3,color:'purple'},headers)).status,400);
 assert.equal((await invoke(profile,'POST',{action:'confirm'},headers)).status,409);
 const rolled=await invoke(profile,'POST',{action:'roll'},headers);
 assert.equal(rolled.status,200);assert.ok(validShip(rolled.body.pendingShip));
 const ship=rolled.body.pendingShip;
 initialProgress.armor={red:12,green:16,blue:20,orange:26,purple:32}[ship.color];
 assert.deepEqual((await invoke(profile,'POST',{action:'roll'},headers)).body,{pendingShip:ship});
 assert.deepEqual((await invoke(profile,'GET',null,headers)).body,{...emptyProfile,pendingShip:ship});
 assert.deepEqual((await invoke(profile,'POST',{action:'confirm'},headers)).body,{ship});
 assert.deepEqual((await invoke(profile,'GET',null,headers)).body,{...emptyProfile,ship,ownedShips:[{...ship,progress:initialProgress}]});
 assert.equal((await invoke(profile,'POST',{action:'roll'},headers)).status,409);
 const other={shipNum:ship.shipNum===1?2:1,color:'purple'};
 assert.equal((await invoke(profile,'POST',{action:'select',ship:other},headers)).status,403);
 owned.get('google:one').push({ship_number:other.shipNum,color:other.color});
 assert.deepEqual((await invoke(profile,'POST',{action:'select',ship:other},headers)).body,{ship:other});
 assert.deepEqual((await invoke(profile,'GET',null,headers)).body.ship,other);
 assert.deepEqual((await invoke(profile,'POST',{action:'select',ship},headers)).body,{ship});

 const b=await authorize('abyss','google:two');
 const second=await exchange('abyss',b.code,b.verifier);
 const secondProfile=(await invoke(profile,'GET',null,{authorization:'Bearer '+second.body.session})).body;
 assert.equal(secondProfile.ship,null);assert.deepEqual(secondProfile.ownedShips,[]);assert.equal((await invoke(profile,'POST',{action:'select',ship}, {authorization:'Bearer '+second.body.session})).status,403);assert.equal(secondProfile.displayName,'Two');
 const again=await authorize('abyss','google:one');
 const reauth=await exchange('abyss',again.code,again.verifier);
 assert.deepEqual((await invoke(profile,'GET',null,{authorization:'Bearer '+reauth.body.session})).body.ship,ship);
 const cheat=await authorize('cheat','google:one');
 assert.deepEqual((await exchange('cheat',cheat.code,cheat.verifier)).body,{id:'google:one',email:'one@example.test',name:'One',picture:null});
 assert.equal((await invoke(profile,'DELETE',null,headers)).status,200);
 assert.equal((await invoke(profile,'GET',null,headers)).status,401);
 assert.equal(closedRuns.length,2);
 assert.ok(closedRuns.every(r=>r.subject==='google:one'&&r.sessionHash===hash(auth.body.session)));
 assert.equal((await invoke(profile,'GET',null,{authorization:'Bearer '+reauth.body.session})).status,200);
});
test('status exposes only display name and boolean to authorized portal and invalid flows are denied',async()=>{
 const {invoke}=fixture();
 const status='/api/auth/sheet/status';
 assert.equal((await invoke(status,'GET',null,{origin:'https://evil.example'})).status,403);
 const valid=await invoke(status,'GET',null,{origin:'https://www.sheethole.net',fixtureSubject:'google:one'});
 assert.deepEqual(valid.body,{signedIn:true,displayName:'One'});
 assert.deepEqual((await invoke(status,'GET',null,{origin:'https://www.sheethole.net'})).body,{signedIn:false});
 assert.deepEqual((await invoke(status,'GET',null,{origin:'https://www.sheethole.net',fixtureSubject:'google:two'})).body,{signedIn:true,displayName:'Two'});
 assert.equal(valid.headers['Cache-Control'],'no-store');
 assert.equal(valid.headers['Access-Control-Allow-Origin'],'https://www.sheethole.net');
 assert.equal((await invoke('/api/auth/sheet/authorize?app=evil')).status,400);
 assert.equal(sheetApplicationOrigin('https://evil.example','abyss'),null);
 assert.equal(validShip({shipNum:9,color:'purple'}),false);
});

test('explicit Abyss account selection bypasses a cached broker identity without looping',async()=>{
 const {invoke}=fixture();const state=random(),verifier=random(),challenge=hash(verifier);
 const search=new URLSearchParams({app:'abyss',state,challenge,select_account:'1'});
 const selection=await invoke('/api/auth/sheet/authorize?'+search,'GET',null,{fixtureSubject:'google:one'});
 assert.equal(selection.status,303);
 const target=new URL(selection.headers.Location,'https://onda.sheethole.net');
 assert.equal(target.pathname,'/api/auth/google');
 assert.equal(target.searchParams.get('select_account'),null);
 assert.equal(target.searchParams.get('state'),state);assert.equal(target.searchParams.get('challenge'),challenge);
 const afterCallback=await invoke('/api/auth/sheet/authorize?'+target.searchParams,'GET',null,{fixtureSubject:'google:two'});
 assert.equal(new URL(afterCallback.headers.Location).origin,'https://abyss.sheethole.net');
 const exchange=await invoke('/api/auth/sheet/exchange','POST',{app:'abyss',code:new URL(afterCallback.headers.Location).searchParams.get('code'),verifier});
 const profile=await invoke('/api/auth/sheet/abyss-profile','GET',null,{authorization:'Bearer '+exchange.body.session});
 assert.equal(profile.body.displayName,'Two');
});


test('portal returns the real balance only for the authenticated account and trusted origin',async()=>{
 const ledger={async query(sql,args){assert.match(sql,/universe.abyss_balance/);return {rows:[{balance:args[0]==='one'?'696':'12'}]};}};
 const {invoke}=fixture(ledger),path='/api/auth/sheet/status';
 assert.deepEqual((await invoke(path,'GET',null,{origin:'https://www.sheethole.net',fixtureSubject:'google:one'})).body,{signedIn:true,displayName:'One',pointsBalance:696});
 assert.equal((await invoke(path,'GET',null,{origin:'https://www.sheethole.net',fixtureSubject:'google:two'})).body.pointsBalance,12);
 assert.deepEqual((await invoke(path,'GET',null,{origin:'https://www.sheethole.net'})).body,{signedIn:false});
 assert.equal((await invoke(path,'GET',null,{origin:'https://evil.example',fixtureSubject:'google:one'})).status,403);
});

test('Unreal desktop sign-in returns the code to a loopback port and exchanges it like the web',async()=>{
 const {invoke}=fixture();
 const start=async(params,subject='google:one')=>{
  const state=random(),verifier=random(),challenge=hash(verifier);
  const response=await invoke('/api/auth/sheet/authorize?'+new URLSearchParams({app:'abyss',state,challenge,...params}),'GET',null,subject?{fixtureSubject:subject}:{});
  return {state,verifier,challenge,response};
 };
 const ok=await start({port:'51734'});
 assert.equal(ok.response.status,303);
 const back=new URL(ok.response.headers.Location);
 assert.equal(back.origin,'http://127.0.0.1:51734');assert.equal(back.pathname,'/callback');
 assert.equal(back.searchParams.get('state'),ok.state);
 const auth=await invoke('/api/auth/sheet/exchange','POST',{app:'abyss',code:back.searchParams.get('code'),verifier:ok.verifier});
 assert.equal(auth.status,200);
 assert.equal((await invoke('/api/auth/sheet/abyss-profile','GET',null,{authorization:'Bearer '+auth.body.session})).body.displayName,'One');
 // Ports outside the private range, malformed ports and other apps are refused before any code is issued.
 for(const port of ['80','8080','49151','65536','051734','5173a','',' 51734','51734/evil'])assert.equal((await start({port})).response.status,400,port);
 const state=random(),challenge=hash(random());
 assert.equal((await invoke('/api/auth/sheet/authorize?'+new URLSearchParams({app:'cheat',state,challenge,port:'51734'}),'GET',null,{fixtureSubject:'google:one'})).status,400);
 // Without a broker session the port survives the Google round trip, so the code still comes back to the game.
 const fresh=await start({port:'51734'},null);
 const google=new URL(fresh.response.headers.Location,'https://onda.sheethole.net');
 assert.equal(google.pathname,'/api/auth/google');assert.equal(google.searchParams.get('port'),'51734');
 const after=await invoke('/api/auth/sheet/authorize?'+google.searchParams,'GET',null,{fixtureSubject:'google:two'});
 assert.equal(new URL(after.headers.Location).origin,'http://127.0.0.1:51734');
 // The web flow is unchanged.
 assert.equal(new URL((await start({})).response.headers.Location).origin,'https://abyss.sheethole.net');
});
