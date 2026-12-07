// Local test service only; no production route, no production DB, no live PayPal.
import http from 'node:http';
import {accountBridge} from './account-bridge.mjs';
import {sandboxRepository} from './sandbox-repo.mjs';
import {sandboxPayApi} from '../../server/pay/sandbox-api.js';
if(process.env.SHEET_PAY_SANDBOX!=='1'||!process.env.PGLITE_MODULE)throw Error('Explicit sandbox opt-in and PGLITE_MODULE required');
const {PGlite}=await import(process.env.PGLITE_MODULE);
const db=new PGlite(process.env.SHEET_PAY_FIXTURE_PATH||undefined);
const repo=await sandboxRepository(db);
const config={mode:'sandbox',isolatedDatabase:true,clientId:process.env.PAYPAL_SANDBOX_CLIENT_ID,secret:process.env.PAYPAL_SANDBOX_CLIENT_SECRET,merchantId:process.env.PAYPAL_SANDBOX_MERCHANT_ID,webhookId:process.env.PAYPAL_SANDBOX_WEBHOOK_ID,operatorToken:process.env.SHEET_PAY_SANDBOX_OPERATOR_TOKEN};
const handler=sandboxPayApi({config,repo});
const bridge=accountBridge({config,repo,bridgeToken:process.env.SHEET_PAY_STAGING_BRIDGE_TOKEN});
let tail=Promise.resolve();
const server=http.createServer(async(req,res)=>{
 res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');
 try{
  if(req.headers.origin&&req.headers.origin!=='http://127.0.0.1:18549'){res.writeHead(403).end(JSON.stringify({error:'Origin denied'}));return;}
  let bytes=0;const chunks=[];for await(const c of req){bytes+=c.length;if(bytes>131072){res.writeHead(413).end();return;}chunks.push(c);}
  let body={};if(bytes){try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{res.writeHead(400).end(JSON.stringify({error:'Invalid JSON'}));return;}}
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  const work=tail.then(()=>(path.startsWith('/internal/account/')?bridge:handler)({method:req.method,path,headers:req.headers,body}));tail=work.catch(()=>{});const r=await work;
  res.writeHead(r.code).end(JSON.stringify(r.data));
 }catch{res.writeHead(503).end(JSON.stringify({error:'Sandbox unavailable'}));}
});
server.listen(18549,'127.0.0.1',()=>console.log('Sandbox-only checkout listening on loopback:18549'));
