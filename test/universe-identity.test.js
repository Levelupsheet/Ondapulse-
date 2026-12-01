import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {once} from 'node:events';
import {identityHandler,configuredClients} from '../universe/identity-service.mjs';
test('private resolver derives identity from verified app-bound proof',async t=>{
  const fixture='x'.repeat(40);
  const clients=configuredClients({SHEET_ID_ONDA_SECRET:fixture,SHEET_ID_ONDA_AUDIENCE:'onda-client'});
  const calls=[];
  const server=http.createServer(identityHandler({clients,verify:async token=>({iss:'https://accounts.google.com',sub:'subject',aud:token}),resolveAccount:async(...v)=>{calls.push(v);return 'account';}}));
  server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>new Promise(done=>server.close(done)));
  const request=(body,secret=fixture)=>fetch('http://127.0.0.1:'+server.address().port+'/internal/v1/identity/google',{method:'POST',headers:{'content-type':'application/json','x-sheet-app':'onda',authorization:'Bearer '+secret},body:JSON.stringify(body)});
  assert.equal((await request({idToken:'onda-client'},'other')).status,401);
  assert.equal((await request({idToken:'other-client'})).status,401);
  assert.equal((await request({idToken:'onda-client',subject:'unexpected'})).status,400);
  assert.deepEqual(await (await request({idToken:'onda-client'})).json(),{accountId:'account'});
  assert.deepEqual(calls,[['subject','onda']]);
});
import {universeAccountForGoogle} from '../server/universe-identity.js';
test('optional finance binding survives resolver outages and uses a fixed loopback service',async()=>{
  assert.equal(await universeAccountForGoogle('token',{},()=>assert.fail()),null);
  const env={SHEET_ID_ONDA_SECRET:'fixture'};
  assert.equal(await universeAccountForGoogle('token',env,async()=>Response.json({}, {status:503})),null);
  const accountId='11111111-1111-4111-8111-111111111111';
  assert.equal(await universeAccountForGoogle('token',env,async(url,opts)=>{
    assert.equal(new URL(url).hostname,'127.0.0.1');assert.equal(opts.headers['X-Sheet-App'],'onda');
    return Response.json({accountId});
  }),accountId);
});
