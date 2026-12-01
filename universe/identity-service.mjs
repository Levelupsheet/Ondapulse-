// Internal loopback service. Install its DB role with EXECUTE on resolve_google only.
import http from 'node:http';
import {createHash,timingSafeEqual} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {OAuth2Client} from 'google-auth-library';
import pg from 'pg';

export function identityHandler({clients,verify,resolveAccount}){
  const digest=value=>createHash('sha256').update(value).digest();
  return async(req,res)=>{
    const reply=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
    if(req.method!=='POST'||req.url!=='/internal/v1/identity/google')return reply(404,{error:'Unavailable'});
    const config=clients.get(req.headers['x-sheet-app']);
    const bearer=req.headers.authorization||'';
    if(!config||!timingSafeEqual(digest(bearer),digest('Bearer '+config.secret)))return reply(401,{error:'Unauthorized'});
    if(req.headers['content-type']?.split(';')[0]!=='application/json')return reply(415,{error:'JSON required'});
    let payload;
    try {
      const chunks=[];let size=0;
      for await(const chunk of req){size+=chunk.length;if(size>16384)return reply(413,{error:'Body too large'});chunks.push(chunk);}
      payload=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    }catch{return reply(400,{error:'Invalid request'});}
    if(typeof payload?.idToken!=='string'||!payload.idToken||Object.keys(payload).length!==1)return reply(400,{error:'Expected an ID token'});
    let subject;
    try{
      const claims=await verify(payload.idToken,config.audience);
      if(!['accounts.google.com','https://accounts.google.com'].includes(claims?.iss)||claims.aud!==config.audience||typeof claims.sub!=='string'||!claims.sub||claims.sub.length>255)throw Error();
      subject=claims.sub;
    }catch{return reply(401,{error:'Invalid identity proof'});}
    try{return reply(200,{accountId:await resolveAccount(subject,req.headers['x-sheet-app'])});}
    catch{return reply(503,{error:'Identity store unavailable'});}
  };
}
export function configuredClients(env){
  const clients=new Map();
  const used=new Set();
  for(const app of ['onda','cheat','abyss','portal']){
    const prefix='SHEET_ID_'+app.toUpperCase();
    const secret=env[prefix+'_SECRET'],audience=env[prefix+'_AUDIENCE'];
    if(!secret&&!audience)continue;
    if(!secret||secret.length<32||!audience||used.has(secret))throw Error('Invalid identity client configuration for '+app);
    used.add(secret);clients.set(app,{secret,audience});
  }
  if(!clients.size)throw Error('Configure an identity client');
  return clients;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  if(!process.env.UNIVERSE_IDENTITY_DATABASE_URL)throw Error('Identity database required');
  const clients=configuredClients(process.env);
  const pool=new pg.Pool({connectionString:process.env.UNIVERSE_IDENTITY_DATABASE_URL,max:4});
  const google=new OAuth2Client();
  const handler=identityHandler({clients,
    verify:async(idToken,audience)=>(await google.verifyIdToken({idToken,audience})).getPayload(),
    resolveAccount:async(sub,app)=>(await pool.query('SELECT universe.resolve_google($1,$2) AS id',[sub,app])).rows[0].id
  });
  const server=http.createServer({requestTimeout:10000,headersTimeout:8000},handler);
  server.listen(Number(process.env.UNIVERSE_IDENTITY_PORT||4320),'127.0.0.1');
  const stop=()=>server.close(()=>pool.end());
  process.once('SIGTERM',stop);process.once('SIGINT',stop);
}
