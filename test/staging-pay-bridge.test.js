import test from 'node:test';
import assert from 'node:assert/strict';
import {stagingPayBridge} from '../server/pay/staging-bridge.js';
const env={ONDAPULSE_PUBLIC_ORIGIN:'https://onda-staging.sheethole.net',SHEET_PAY_STAGING:'1',SHEET_PAY_STAGING_BRIDGE_TOKEN:'z'.repeat(32)};
const origin='https://www-staging.sheethole.net';
async function run(overrides={},subject='alice',source=origin){
 let result,code,body;
 const handler=stagingPayBridge({...env,...overrides},{session:async()=>subject?{subject}:null},{query:async()=>({rows:[{subject}]})},async(url,opt)=>{body=JSON.parse(opt.body);return{status:200,json:async()=>({ok:true})}});
 await handler({method:'POST',headers:{origin:source}},{writeHead(c){code=c;return this},end(v){result=JSON.parse(v)}},new URL('https://onda-staging.sheethole.net/api/auth/sheet/pay/create'),async()=>({subject:'attacker',points:100,requestId:'id'}));
 return {code,result,body};
}
test('checkout rejects production, foreign origin and unauthenticated clients',async()=>{
 assert.equal((await run({ONDAPULSE_PUBLIC_ORIGIN:'https://onda.sheethole.net'})).code,403);
 assert.equal((await run({},null)).code,401);assert.equal((await run({},'alice','https://evil.invalid')).code,403);
});
test('checkout identity comes exclusively from verified session',async()=>{
 const r=await run();assert.equal(r.code,200);assert.deepEqual(r.body,{subject:'alice',payload:{points:100,requestId:'id'}});
});
