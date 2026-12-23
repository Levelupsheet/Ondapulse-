import {recordCommunityActivity} from './community.js';
import { sheetFlow, sheetAuthorizePath, sheetPortalOrigin } from './sheet-id.js';
import { universeAccountForGoogle } from './universe-identity.js';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { isAdminEmail } from './admin.js';
import { OAuth2Client } from 'google-auth-library';

const flowCookie = '__Host-onda-flow';
const sessionCookie = '__Host-onda-session';
const callback = '/api/auth/google/callback';
const age = 60 * 60 * 8;
const hash = value => createHash('sha256').update(value).digest('base64url');
const random = () => randomBytes(32).toString('base64url');
const cookie = (name, value, seconds) => name + '=' + value + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + seconds;

export function isPortalLogoutOrigin(requested,origin){
  const portal=sheetPortalOrigin(origin);
  return Boolean(portal && (requested===portal || (origin==='https://onda.sheethole.net' && requested==='https://sheethole.net')));
}

export function googleAuth(env, pool) {
  const { GOOGLE_CLIENT_ID: id, GOOGLE_CLIENT_SECRET: secret, ONDAPULSE_PUBLIC_ORIGIN: origin, ONDAPULSE_SESSION_SECRET: key } = env;
  if (!pool || !id || !secret || !key || key.length < 32 || !origin) return null;
  const address = new URL(origin);
  if (address.protocol !== 'https:' || address.origin !== origin) throw new Error('Expected an HTTPS origin for OndaPulse');
  const client = new OAuth2Client(id, secret, origin + callback);
  const mac = value => createHmac('sha256', key).update(value).digest('base64url');
  function seal(name, data, seconds) {
    const value = Buffer.from(JSON.stringify({ ...data, exp: Date.now() + seconds * 1000 })).toString('base64url');
    return cookie(name, value + '.' + mac(name + ':' + value), seconds);
  }
  const readCookie = (req, name) => (req.headers.cookie ?? '').split(/;\s*/)
    .find(item => item.startsWith(name + '='))?.slice(name.length + 1);
  function read(req, name) {
    const raw = readCookie(req, name);
    if (!raw) return null;
    const [value, signature] = raw.split('.');
    const expected = Buffer.from(mac(name + ':' + value));
    const supplied = Buffer.from(signature ?? '');
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;
    const data = JSON.parse(Buffer.from(value, 'base64url').toString());
    return data.exp > Date.now() ? data : null;
  }
  function redirect(res, location, cookies) {
    res.writeHead(303, { Location: location, 'Set-Cookie': cookies, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
    res.end();
  }
  return {
    async session(req) {
      const token = readCookie(req, sessionCookie);
      if (!/^[a-zA-Z0-9_-]{43}$/.test(token ?? '')) return null;
      const { rows } = await pool.query(
        'SELECT subject,verified_admin_email,universe_account_id FROM account_sessions WHERE token_hash = $1 AND expires_at > now()', [hash(token)]);
      return rows[0] ?? null;
    },
    async handle(req, res, url) {
      if (req.method === 'GET' && url.pathname === '/api/auth/google') {
        const returnGiveaway=url.searchParams.get('return')==='giveaway'&&origin==='https://onda.sheethole.net';
        const returnPay=url.searchParams.get('return')==='pay'&&origin==='https://onda-staging.sheethole.net'&&env.SHEET_PAY_STAGING==='1';
        const returnPreview=url.searchParams.get('return')==='preview';
        const destination=url.searchParams.get('return');
        const game=['nexus','quantum'].includes(destination)&&origin==='https://onda.sheethole.net'?destination:null;
        const returnRewards=destination==='rewards'&&origin==='https://onda.sheethole.net';
        const returnUniverse=Boolean(game)||returnRewards||(destination==='universe'&&Boolean(sheetPortalOrigin(origin)));
        if(returnUniverse||returnPay||returnGiveaway){
          const active=await this.session(req);
          if(active?.subject&&(await pool.query('SELECT subject FROM sheet_identity_profiles WHERE subject=$1',[active.subject])).rows[0])return redirect(res,sheetPortalOrigin(origin)+(returnPay?'/pay.html':returnGiveaway?'/sweepstakes.html':returnRewards?'/rewards.html':game?'/'+game:'/#universe'),[]);
        }
        const state = random();
        const nonce = random();
        const verifier = random();
        const location = client.generateAuthUrl({ scope: ['openid', 'email', 'profile'], state, nonce, code_challenge: hash(verifier), code_challenge_method: 'S256', prompt: 'select_account' });
        const handoff = sheetFlow(url.searchParams);
        redirect(res, location, [seal(flowCookie, { state, nonce, verifier, handoff, game, returnUniverse, returnPreview, returnPay, returnGiveaway, returnRewards }, 600)]);
      } else if (req.method === 'GET' && url.pathname === callback) {
        const flow = read(req, flowCookie);
        const expired = cookie(flowCookie, '', 0);
        try {
          if (!flow || flow.state !== url.searchParams.get('state') || !url.searchParams.get('code')) throw new Error();
          const { tokens } = await client.getToken({ code: url.searchParams.get('code'), codeVerifier: flow.verifier });
          const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: id });
          const claims = ticket.getPayload();
          if (!claims?.sub || claims.nonce !== flow.nonce || ((flow.handoff || flow.returnUniverse || flow.returnPay || flow.returnGiveaway) && (claims.email_verified !== true || !claims.email || claims.email.length>320))) throw new Error();
          const token = random();
          const oldToken = readCookie(req, sessionCookie);
          const adminEmail = claims.email_verified === true && isAdminEmail(claims.email, env)
            ? claims.email.trim().toLowerCase() : null;
          const accountId = await universeAccountForGoogle(tokens.id_token, env);
          if (claims.email_verified === true && typeof claims.email === 'string' && claims.email.length <= 320) {
            const freshProfile=await pool.query('INSERT INTO sheet_identity_profiles(subject,email,display_name,picture) VALUES($1,$2,$3,$4) ON CONFLICT(subject) DO UPDATE SET email=EXCLUDED.email,display_name=EXCLUDED.display_name,picture=EXCLUDED.picture,updated_at=now() RETURNING (xmax=0) AS inserted', ['google:'+claims.sub,claims.email,typeof claims.name==='string'?claims.name.slice(0,200):claims.email,typeof claims.picture==='string'&&claims.picture.startsWith('https://')?claims.picture.slice(0,2048):null]);
            if(origin==='https://onda.sheethole.net'){
              if(freshProfile.rows[0]?.inserted)await pool.query('INSERT INTO sheet_community_registrations(subject) VALUES($1) ON CONFLICT DO NOTHING',['google:'+claims.sub]).catch(()=>{});
              await recordCommunityActivity(pool,'google:'+claims.sub,flow.handoff?.app||(flow.returnUniverse?'portal':'onda')).catch(()=>{});
            }
          }
          await pool.query('INSERT INTO account_sessions (token_hash, subject, expires_at, verified_admin_email, universe_account_id) VALUES ($1, $2, $3, $4, $5)',
            [hash(token), 'google:' + claims.sub, new Date(Date.now() + age * 1000), adminEmail, accountId]);
          if (oldToken) await pool.query('DELETE FROM account_sessions WHERE token_hash = $1', [hash(oldToken)]);
          redirect(res, flow.handoff ? sheetAuthorizePath(flow.handoff) : flow.returnGiveaway ? sheetPortalOrigin(origin)+'/sweepstakes.html' : flow.returnPay ? sheetPortalOrigin(origin)+'/pay.html' : flow.returnUniverse ? sheetPortalOrigin(origin)+(flow.returnRewards?'/rewards.html':['nexus','quantum'].includes(flow.game)?'/'+flow.game:'/#universe') : flow.returnPreview ? '/?account=1' : '/dashboard', [expired, cookie(sessionCookie, token, age)]);
        } catch { redirect(res, flow?.returnPreview ? '/?account=1&signin=failed' : '/account.html?signin=failed', [expired]); }
      } else if (req.method === 'POST' && url.pathname === '/api/auth/logout' && (req.headers.origin === origin || (url.searchParams.get('return')==='universe' && isPortalLogoutOrigin(req.headers.origin,origin)))) {
        const token = readCookie(req, sessionCookie);
        if (token) await pool.query('DELETE FROM account_sessions WHERE token_hash = $1', [hash(token)]);
        redirect(res, url.searchParams.get('return')==='universe' && sheetPortalOrigin(origin) ? sheetPortalOrigin(origin)+'/#universe' : url.searchParams.get('return')==='preview' ? '/?account=1' : '/account.html', [cookie(sessionCookie, '', 0), cookie(flowCookie, '', 0)]);
      } else { res.writeHead(403, { 'Cache-Control': 'no-store' }); res.end(); }
    }
  };
}

