// Only staging identity broker can call the isolated PayPal sandbox service.
// No browser-controlled user identity, no production ledger reference.
export function stagingPayBridge(env,google,pool,request=fetch){
 const enabled=env.ONDAPULSE_PUBLIC_ORIGIN==='https://onda-staging.sheethole.net'&&env.SHEET_PAY_STAGING==='1'&&typeof env.SHEET_PAY_STAGING_BRIDGE_TOKEN==='string'&&env.SHEET_PAY_STAGING_BRIDGE_TOKEN.length>=32;
 const origin='https://www-staging.sheethole.net';
 return async(req,res,url,readBody)=>{
  const answer=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true','Vary':'Origin'});res.end(JSON.stringify(data));};
  if(!enabled||req.headers.origin!==origin)return answer(403,{error:'Staging checkout unavailable'});
  if(req.method==='OPTIONS'){res.writeHead(204,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin'});return res.end();}
  const action=url.pathname.split('/').pop();
  if(!['create','capture','history'].includes(action)||req.method!==(action==='history'?'GET':'POST'))return answer(405,{error:'Unavailable'});
  try{
   const session=await google.session(req);
   if(!session?.subject||(await pool.query('SELECT subject FROM sheet_identity_profiles WHERE subject=$1',[session.subject])).rows.length!==1)return answer(401,{error:'Sign in with SheeT ID first'});
   const body=action==='history'?{}:await readBody(req);
   if(!body||typeof body!=='object'||Array.isArray(body))return answer(400,{error:'Invalid request'});
   const payload=action==='create'?{requestId:body.requestId,points:body.points}:action==='capture'?{intentId:body.intentId}:{};
   const r=await request('http://127.0.0.1:18549/internal/account/'+action,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+env.SHEET_PAY_STAGING_BRIDGE_TOKEN},body:JSON.stringify({subject:session.subject,payload}),redirect:'error',signal:AbortSignal.timeout(40000)});
   return answer(r.status,await r.json());
  }catch{return answer(503,{error:'Sandbox checkout unavailable. Retry the same order.'});}
 };
}
