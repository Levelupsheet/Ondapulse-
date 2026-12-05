import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {Readable} from 'node:stream';
import {sheetIdentity,sheetApplicationOrigin,validShip} from '../server/sheet-id.js';
const random=()=>randomBytes(32).toString('base64url');
const hash=v=>createHash('sha256').update(v).digest('base64url');
function fixture(){
 const profiles=new Map([['google:one',{email:'one@example.test',display_name:'One',picture:null}],['google:two',{email:'two@example.test',display_name:'Two',picture:null}]]);
 const codes=new Map(),sessions=new Map(),ships=new Map();
 const pool={query:async(sql,p=[])=>{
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
  if(sql.startsWith('INSERT INTO sheet_abyss_profiles')){ships.set(p[0],{ship_number:p[1],color:p[2]});return {rows:[]};}
  if(sql.startsWith('SELECT ship_number'))return {rows:ships.has(p[0])?[ships.get(p[0])]:[]};
  throw Error('Unexpected SQL '+sql);
 }};
 const handler=sheetIdentity(pool,{session:async req=>req.headers.fixtureSubject?{subject:req.headers.fixtureSubject}:null},{ONDAPULSE_PUBLIC_ORIGIN:'https://onda.sheethole.net'});
 const invoke=async(path,method='GET',data,headers={})=>{
  const req=Readable.from(data?[Buffer.from(JSON.stringify(data))]:[]);
  req.method=method;req.headers={...headers,...(data?{'content-type':'application/json'}:{})};
  const result={writeHead(status,headers){this.status=status;this.headers=headers},end(body){this.body=body?JSON.parse(body):undefined}};
  await handler(req,result,new URL(path,'https://onda.sheethole.net'));return result;
 };
 return {invoke};
}
test('single-use PKCE handoff, app binding, profile persistence and user separation',async()=>{
 const {invoke}=fixture();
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
 assert.deepEqual((await invoke(profile,'GET',null,headers)).body,{signedIn:true,ship:null});
 assert.equal((await invoke(profile,'POST',{shipNum:1,color:'green',subject:'google:two'},headers)).status,400);
 assert.equal((await invoke(profile,'POST',{shipNum:3,color:'purple'},headers)).status,200);
 const b=await authorize('abyss','google:two');
 const second=await exchange('abyss',b.code,b.verifier);
 assert.equal((await invoke(profile,'GET',null,{authorization:'Bearer '+second.body.session})).body.ship,null);
 const again=await authorize('abyss','google:one');
 const reauth=await exchange('abyss',again.code,again.verifier);
 assert.deepEqual((await invoke(profile,'GET',null,{authorization:'Bearer '+reauth.body.session})).body.ship,{shipNum:3,color:'purple'});
 const cheat=await authorize('cheat','google:one');
 assert.deepEqual((await exchange('cheat',cheat.code,cheat.verifier)).body,{id:'google:one',email:'one@example.test',name:'One',picture:null});
 assert.equal((await invoke(profile,'DELETE',null,headers)).status,200);
 assert.equal((await invoke(profile,'GET',null,headers)).status,401);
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
