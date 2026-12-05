import { createHash, randomBytes } from 'node:crypto';
const token = () => randomBytes(32).toString('base64url');
const hash = value => createHash('sha256').update(value).digest('base64url');
const validToken = value => typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
const apps = new Set(['abyss','cheat']);
const colors = new Set(['red','green','blue','orange','purple']);

export function sheetFlow(params) {
  const app=params.get('app'), state=params.get('state'), challenge=params.get('challenge');
  return apps.has(app) && validToken(state) && validToken(challenge) ? {app,state,challenge} : null;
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
export function sheetIdentity(pool,google,env) {
  const origin=env.ONDAPULSE_PUBLIC_ORIGIN;
  if(!pool||!google||!sheetApplicationOrigin(origin,'abyss'))return null;
  return async function handle(req,res,url) {
    const path=url.pathname,method=req.method;
    if(path==='/api/auth/sheet/status'&&method==='GET'){
      const allowed=[sheetPortalOrigin(origin),...(origin==='https://onda.sheethole.net'?['https://sheethole.net']:[])];
      const requested=req.headers.origin;
      if(!allowed.includes(requested))return reply(res,403,{error:'Unavailable'});
      const session=await google.session(req);
      const profile=session?.subject && (await pool.query('SELECT display_name FROM sheet_identity_profiles WHERE subject=$1',[session.subject])).rows[0];
      res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':requested,'Access-Control-Allow-Credentials':'true','Vary':'Origin'});
      return res.end(JSON.stringify({signedIn:Boolean(profile),...(profile?{displayName:typeof profile.display_name==='string'?profile.display_name.slice(0,100):null}:{})}));
    }
    if(path==='/api/auth/sheet/authorize'&&method==='GET'){
      const flow=sheetFlow(url.searchParams);
      if(!flow)return reply(res,400,{error:'Invalid sign-in request'});
      const session=await google.session(req);
      const profile=session?.subject && (await pool.query('SELECT subject FROM sheet_identity_profiles WHERE subject=$1',[session.subject])).rows[0];
      if(!profile)return redirect(res,'/api/auth/google?'+new URLSearchParams(flow));
      const code=token();
      await pool.query('DELETE FROM sheet_login_codes WHERE expires_at<=now()');
      await pool.query("INSERT INTO sheet_login_codes(code_hash,subject,app,challenge,expires_at) VALUES($1,$2,$3,$4,now()+interval '90 seconds')",[hash(code),session.subject,flow.app,flow.challenge]);
      const target=sheetApplicationOrigin(origin,flow.app)+(flow.app==='abyss'?'/api/sheet/callback':'/api/auth/sheet/callback');
      return redirect(res,target+'?'+new URLSearchParams({code,state:flow.state}));
    }
    if(path==='/api/auth/sheet/exchange'&&method==='POST'){
      const input=await body(req);
      if(!input||!apps.has(input.app)||!validToken(input.code)||!validToken(input.verifier))return reply(res,400,{error:'Invalid code'});
      // A single DELETE is atomic; only one redemption can succeed.
      const {rows}=await pool.query('DELETE FROM sheet_login_codes WHERE code_hash=$1 AND app=$2 AND challenge=$3 AND expires_at>now() RETURNING subject',[hash(input.code),input.app,hash(input.verifier)]);
      if(!rows[0])return reply(res,401,{error:'Expired or invalid code'});
      const subject=rows[0].subject;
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
    if(path==='/api/auth/sheet/abyss-profile'&&['GET','POST','DELETE'].includes(method)){
      const session=req.headers.authorization?.startsWith('Bearer ')?req.headers.authorization.slice(7):null;
      if(!validToken(session))return reply(res,401,{error:'Sign in first'});
      const digest=hash(session);
      if(method==='DELETE'){
        await pool.query('DELETE FROM sheet_abyss_sessions WHERE token_hash=$1',[digest]);
        return reply(res,200,{ok:true});
      }
      const {rows}=await pool.query('SELECT subject FROM sheet_abyss_sessions WHERE token_hash=$1 AND expires_at>now()',[digest]);
      if(!rows[0])return reply(res,401,{error:'Session expired'});
      const subject=rows[0].subject;
      if(method==='POST'){
        const ship=await body(req);
        if(!validShip(ship))return reply(res,400,{error:'Invalid cosmetic ship'});
        await pool.query('INSERT INTO sheet_abyss_profiles(subject,ship_number,color) VALUES($1,$2,$3) ON CONFLICT(subject) DO UPDATE SET ship_number=EXCLUDED.ship_number,color=EXCLUDED.color,updated_at=now()',[subject,ship.shipNum,ship.color]);
        return reply(res,200,{ship});
      }
      const ship=(await pool.query('SELECT ship_number,color FROM sheet_abyss_profiles WHERE subject=$1',[subject])).rows[0];
      return reply(res,200,{signedIn:true,ship:ship?{shipNum:ship.ship_number,color:ship.color}:null});
    }
    return reply(res,404,{error:'Unavailable'});
  };
}
