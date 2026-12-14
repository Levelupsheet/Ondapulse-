import test from 'node:test';
import assert from 'node:assert/strict';
import {googleAuth} from '../server/google.js';
test('Onda Google authorization uses configured public HTTPS callback and host-only flow cookie', async()=>{
 const env={GOOGLE_CLIENT_ID:'fixture',GOOGLE_CLIENT_SECRET:'fixture',ONDAPULSE_PUBLIC_ORIGIN:'https://onda.sheethole.net',ONDAPULSE_SESSION_SECRET:'x'.repeat(32)};
 const auth=googleAuth(env,{query(){assert.fail('No DB access before login')}});
 let status, headers;
 const res={writeHead(s,h){status=s;headers=h},end(){}};
 await auth.handle({method:'GET',headers:{}},res,new URL('http://127.0.0.1:4321/api/auth/google'));
 assert.equal(status,303);
 const url=new URL(headers.Location);
 assert.equal(url.origin,'https://accounts.google.com');
 assert.equal(url.searchParams.get('redirect_uri'),env.ONDAPULSE_PUBLIC_ORIGIN+'/api/auth/google/callback');
 assert.equal(url.searchParams.get('code_challenge_method'),'S256');
 assert.ok(url.searchParams.get('nonce'));
 assert.match(headers['Set-Cookie'][0],/^__Host-onda-flow=.*HttpOnly; Secure; SameSite=Lax/);
 // A callback without a valid state cookie never exchanges a code.
 await auth.handle({method:'GET',headers:{}},res,new URL('http://127.0.0.1:4321/api/auth/google/callback?code=fake&state=fake'));
 assert.equal(headers.Location,'/account.html?signin=failed');
 assert.equal(googleAuth({...env,GOOGLE_CLIENT_SECRET:''},{}),null);
});

test('game sign-in preserves only the two canonical game routes, on active sessions and Google callback', async t=>{
 const {OAuth2Client}=await import('google-auth-library');
 const origin='https://onda.sheethole.net';
 const auth=googleAuth({GOOGLE_CLIENT_ID:'test',GOOGLE_CLIENT_SECRET:'test',ONDAPULSE_PUBLIC_ORIGIN:origin,ONDAPULSE_SESSION_SECRET:'x'.repeat(32)},
  {async query(){return {rows:[{subject:'google:fixture'}]}}});
 let headers,nonce;
 const res={writeHead(status,h){assert.equal(status,303);headers=h;},end(){}};
 t.mock.method(OAuth2Client.prototype,'getToken',async()=>({tokens:{id_token:'fixture'}}));
 t.mock.method(OAuth2Client.prototype,'verifyIdToken',async()=>({getPayload:()=>({nonce,sub:'fixture',email:'pilot@example.invalid',email_verified:true})}));
 for(const game of ['quantum','nexus']){
  const url=new URL(origin+'/api/auth/google?return='+game);
  const destination='https://www.sheethole.net/'+game;
  await auth.handle({method:'GET',headers:{cookie:'__Host-onda-session='+'x'.repeat(43)}},res,url);
  assert.equal(headers.Location,destination);
  await auth.handle({method:'GET',headers:{}},res,url);
  const request=new URL(headers.Location);
  nonce=request.searchParams.get('nonce');
  const cookie=headers['Set-Cookie'][0].split(';')[0];
  await auth.handle({method:'GET',headers:{cookie}},res,new URL(origin+'/api/auth/google/callback?code=test&state='+request.searchParams.get('state')));
  assert.equal(headers.Location,destination);
 }
 await auth.handle({method:'GET',headers:{cookie:'__Host-onda-session='+'x'.repeat(43)}},res,new URL(origin+'/api/auth/google?return=https://example.invalid'));
 assert.equal(new URL(headers.Location).origin,'https://accounts.google.com');
});
