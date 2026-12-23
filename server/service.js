import {communityHandler,startCommunityJob,recordCommunityActivity} from './community.js';
import {existsSync as hasReleaseFile} from 'node:fs';
import {flushLive} from './abyss-match.js';
import {RULES_VERSION} from './abyss-simulation.js';
import {rewardsEnabled} from './abyss-rewards.js';
import {startAbyssSweeper} from './abyss-lifecycle.js';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { assetId, getSubject, validateWorkspace, readWorkspace, writeWorkspace } from './workspace.js';
import { parseSwap, reserveQuote, getSwapPrice } from './swap.js';

import { parseCreditScore, parseDebtTerms, readFinancialHealth } from './financial-health.js';
import { accountId, manualTrend, morningMarkets, parseManualBalance, readManualAccounts, saveManualBalance, totals } from './finance.js';
import { importCashTransactions, parseCashImport } from './cash-import.js';
import { parseCashTransaction, readCashFlow, recordCashTransaction } from './cash-flow.js';
import { scanFilters, scanSnapshot } from './onda-scan.js';
import { scoreAsset } from '../dist/score.js';
import { researchEvidence } from '../dist/research.js';
import { readIntelligence } from './intelligence.js';
import { adminStatus, isAdminEmail } from './admin.js';
import { lessons } from '../dist/lessons.js';
import { exportAccountData } from './account-data.js';
import { correctInvestment, investmentEntries, recordInvestment, summarizeInvestments } from './investments.js';
import { saveAlert } from './alerts.js';
import { radarEvents } from './radar.js';
import { readPortfolio, writePortfolio } from './portfolio.js';
import { googleAuth } from './google.js';
import { sheetIdentity } from './sheet-id.js';

// Defaults travel with the paired generation, so rollback needs no mutable
// systemd configuration. Operator kill switches always take precedence.
if(hasReleaseFile(new URL('./abyss-kestrel-v3',import.meta.url))){
 process.env.ABYSS_ENCOUNTERS_V2??='1';
 process.env.ABYSS_PLANET_V1??='1';
}
const pool = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL }) : null;
const google = googleAuth(process.env, pool);
const rewardLedger = process.env.ABYSS_SP_EARNING==='1'&&process.env.UNIVERSE_ABYSS_REWARDS_DATABASE_URL ? new pg.Pool({connectionString:process.env.UNIVERSE_ABYSS_REWARDS_DATABASE_URL,max:4,connectionTimeoutMillis:1500,query_timeout:2000}) : null;
const community = communityHandler(pool,rewardLedger,google,process.env,isAdminEmail);
const sheet = sheetIdentity(pool, google, process.env, rewardLedger);
const staticTypes = new Map([
  ['coming-soon.html','text/html'], ['onda-icon.svg','image/svg+xml'], ['history-replay.js','application/javascript'],
  ['health.html', 'text/html'], ['health.js', 'application/javascript'], ['calculator.js', 'application/javascript'], ['intelligence.html', 'text/html'], ['intelligence.js', 'application/javascript'], ['onda-scan.js', 'application/javascript'], ['cash-flow.html', 'text/html'], ['cash-flow.js', 'application/javascript'], ['shell.js', 'application/javascript'], ['pulse.html', 'text/html'], ['pulse.js', 'application/javascript'], ['pulse-period.js', 'application/javascript'], ['pulse.css', 'text/css'], ['index.html', 'text/html'], ['start.html', 'text/html'], ['dashboard.html', 'text/html'], ['start.css', 'text/css'], ['compare.html', 'text/html'], ['style.css', 'text/css'], ['native.css', 'text/css'],
  ['help.html', 'text/html'], ['help.js', 'application/javascript'], ['membership.html', 'text/html'], ['academy.html', 'text/html'], ['academy.js', 'application/javascript'], ['lessons.js', 'application/javascript'], ['admin.html', 'text/html'], ['admin.js', 'application/javascript'], ['account.html', 'text/html'], ['portfolio.html', 'text/html'], ['investments.html', 'text/html'], ['investments.js', 'application/javascript'], ['portfolio.js', 'application/javascript'], ['history.html', 'text/html'], ['history.js', 'application/javascript'], ['account.js', 'application/javascript'], ['wallet.html', 'text/html'], ['wallet.js', 'application/javascript'], ['wallet.css', 'text/css'],
  ['app.js', 'application/javascript'], ['data.js', 'application/javascript'], ['score.js', 'application/javascript'], ['research.js', 'application/javascript']
]);

function reply(response, status, type, data, cache = 'no-store', walletPage = false, previewPage = false) {
  response.writeHead(status, {
    'Content-Type': type + '; charset=utf-8',
    'Cache-Control': cache,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Content-Security-Policy': (walletPage ? "frame-src https://auth.magic.link; connect-src 'self' https://*.magic.link; " : "") + (previewPage ? "media-src 'self' https://www.sheethole.net https://www-staging.sheethole.net; " : "") + "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'; object-src 'none'; base-uri 'none'"
  });
  response.end(data);
}

async function market() {
  if (!pool) return null;
  const { rows } = await pool.query('SELECT * FROM market_snapshots');
  const full = rows.find(row => row.kind === 'full');
  if (!full) return null;
  const intraday = rows.find(row => row.kind === 'intraday' && row.parent_generated_at?.getTime() === full.generated_at.getTime());
  const crypto = rows.find(row => row.kind === 'crypto' && row.parent_generated_at?.getTime() === full.generated_at.getTime());
  const updated = new Map([...(intraday?.payload.assets ?? []), ...(crypto?.payload.assets ?? [])].filter(asset => asset.price > 0).map(asset => [asset.id, asset]));
  const baseAssets = new Map(full.payload.assets.map(asset => [asset.id, asset]));
  return {
    mode: 'snapshot',
    generatedAt: full.generated_at.toISOString(),
    cryptoAt: crypto?.generated_at.toISOString() ?? null,
    intradayAt: intraday?.generated_at.toISOString() ?? null,
    assets: [...new Map([...full.payload.assets.map(asset => [asset.id, asset]),
      ...[...updated].map(([id, asset]) => [id, { ...baseAssets.get(id), ...asset }])]).values()],
    filings: full.payload.filings,
    sources: full.payload.sources
  };
}

function json(response, status, data, cache) {
  return reply(response, status, 'application/json', JSON.stringify(data), cache);
}

async function readBody(request) {
  let size = 0;
  const buffers = [];
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 524_288) {
      request.resume();
      return null;
    }
    buffers.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(buffers).toString('utf8'));
  } catch {
    return null;
  }
}

const service = createServer(async (request, response) => {
  try {
    const url = new URL(request.url ?? '/', 'http://localhost');
    const path = url.pathname;
    const method = request.method;
    if(path.startsWith('/api/community/'))return await community(request,response,url,readBody);
    const portfolioPath = ['/api/portfolio', '/api/portfolio/import'].includes(path);
    const alertsPath = ['/api/alerts', '/api/notifications'].includes(path);
    const investmentsPath = path === '/api/investments';
    const exportPath = path === '/api/account/export';
    const academyPath = path === '/api/academy/progress';
    const adminPath = ['/api/admin/status', '/admin.html'].includes(path);
    const financePath = ['/api/finance/accounts', '/api/finance/pulse'].includes(path);
    const healthPath = ['/api/health-finance','/api/health-finance/scores','/api/health-finance/debts'].includes(path);
    const scanPath = path === '/api/intelligence/scan';
    const intelligencePath = path === '/api/intelligence';
    const cashImportPath = path === '/api/finance/cash-flow/import';
    const cashFlowPath = cashImportPath || path === '/api/finance/cash-flow';
    const protectedPath = cashFlowPath || scanPath || intelligencePath || healthPath || financePath || adminPath || academyPath || exportPath || investmentsPath || portfolioPath || alertsPath || ['/api/auth/session', '/api/workspace', '/api/swap/price', '/dashboard', '/dashboard.html', '/account/history', '/history.html'].includes(path);
    const googleSession = protectedPath ? await google?.session(request) : null;
    const googleSubject = googleSession?.subject;
    if(googleSubject&&process.env.ONDAPULSE_PUBLIC_ORIGIN==='https://onda.sheethole.net')void recordCommunityActivity(pool,googleSubject,'onda').catch(()=>{});
    const adminAllowed = isAdminEmail(googleSession?.verified_admin_email);
    const subject = googleSubject ?? getSubject(request, process.env.WORKSPACE_PROXY_SECRET);
    if (path === '/api/auth/session' && method === 'GET') return json(response, 200, { googleEnabled: Boolean(google), signedIn: Boolean(subject), googleSession: Boolean(googleSubject), universeAccountId: googleSession?.universe_account_id ?? null, adminAllowed });
    if (process.env.ONDAPULSE_REQUIRE_LOGIN === '1' && ['/dashboard', '/dashboard.html', '/account/history', '/history.html'].includes(path) && !subject) {
      response.writeHead(303, { Location: '/account.html', 'Cache-Control': 'no-store' });
      return response.end();
    }
    if (path.startsWith('/api/auth/sheet/')) {
      if (!sheet) return json(response, 503, {error:'Account service unavailable.'});
      return await sheet(request,response,url);
    }
    if (path.startsWith('/api/auth/')) {
      if (!google) return json(response, 503, { error: 'Google sign-in is unavailable.' });
      return await google.handle(request, response, url);
    }
    if (cashFlowPath) {
      if (!pool) return json(response, 503, { error: 'Cash flow is unavailable.' });
      if (!subject) return json(response, 401, { error: 'Sign in to access your cash flow.' });
      if (!cashImportPath && method === 'GET') {
        const month = url.searchParams.get('month') ?? new Date().toISOString().slice(0,7);
        if (!/^[1-9][0-9]{3}-(0[1-9]|1[0-2])$/.test(month)) return json(response, 400, { error: 'Select a valid month.' });
        const [accounts, report] = await Promise.all([readManualAccounts(pool, subject), readCashFlow(pool, subject, month)]);
        return json(response, 200, { month, accounts, ...report });
      }
      if (method !== 'POST' && (method !== 'PATCH' || cashImportPath)) return json(response, 405, { error: 'Method not allowed.' });
      if (request.headers['sec-fetch-site'] && request.headers['sec-fetch-site'] !== 'same-origin') return json(response, 403, { error: 'A same-origin request is required.' });
      if (!/^application\/json(?:;|$)/i.test(request.headers['content-type'] ?? '')) return json(response, 415, { error: 'Send JSON.' });
      const input = await readBody(request);
      if (method === 'PATCH') {
        if (!accountId(input?.id) || typeof input.category !== 'string' || input.category.trim().length > 40 ||
            (input.category.length > 0 && input.category.trim().length === 0)) {
          return json(response, 400, { error: 'Enter a category up to 40 characters, or clear it to restore the original.' });
        }
        const result = await pool.query(
          "UPDATE finance_transactions SET category_override=$3 WHERE subject=$1 AND id=$2 AND kind<>'transfer'",
          [subject,input.id,input.category.trim() || null]);
        return result.rowCount ? json(response, 200, { ok: true }) : json(response, 404, { error: 'Transaction unavailable for categorization.' });
      }
      if (cashImportPath) {
        let entries;
        try { entries = parseCashImport(input?.csv); }
        catch (error) { return json(response, 400, { error:error.message }); }
        const result = await importCashTransactions(pool, subject, entries);
        return json(response, result.status, result.error ? { error:result.error } : { created:result.created, existing:result.existing });
      }
      const fields = parseCashTransaction(input);
      if (!fields) return json(response, 400, { error: 'Enter a valid dated transaction and amount.' });
      const status = await recordCashTransaction(pool, subject, fields);
      return json(response, status, status < 300 ? { ok: true } :
        { error: status === 404 ? 'Tracked account unavailable.' : 'Transaction key already used.' });
    }
    if (scanPath) {
      if (method !== 'POST') return json(response, 405, { error: 'Use POST to filter the cached market.' });
      if (request.headers['sec-fetch-site'] && request.headers['sec-fetch-site'] !== 'same-origin') {
        return json(response, 403, { error: 'A same-origin request is required.' });
      }
      if (!request.headers['content-type']?.startsWith('application/json')) {
        return json(response, 415, { error: 'Use JSON for scan criteria.' });
      }
      const filter = scanFilters(await readBody(request));
      if (!filter) return json(response, 400, { error: 'Check the filters and enter up to 50 symbols when using symbol scope.' });
      if (['watch', 'portfolio'].includes(filter.scope) && !subject) {
        return json(response, 401, { error: 'Sign in to scan your saved watchlist or holdings.' });
      }
      const snapshot = await market();
      if (!snapshot) return json(response, 503, { error: 'Market snapshot unavailable.' });
      const workspace = filter.scope === 'watch' ? await readWorkspace(pool, subject) : null;
      const portfolio = filter.scope === 'portfolio' ? await readPortfolio(pool, subject) : null;
      return json(response, 200, scanSnapshot(snapshot, filter, {
        watch: workspace?.watch, holdings: portfolio?.holdings, evidenceFor: researchEvidence, scoreAsset
      }));
    }
    if (intelligencePath) {
      if (!pool) return json(response, 503, { error: 'Intelligence is unavailable.' });
      if (!subject) return json(response, 401, { error: 'Sign in to access your intelligence feed.' });
      if (!['GET', 'PUT'].includes(method)) return json(response, 405, { error: 'Method not allowed.' });
      let input;
      if (method === 'PUT') {
        if (request.headers['sec-fetch-site'] && request.headers['sec-fetch-site'] !== 'same-origin') return json(response, 403, { error: 'A same-origin request is required.' });
        if (!/^application\/json(?:;|$)/i.test(request.headers['content-type'] ?? '')) return json(response, 415, { error: 'Send JSON.' });
        input = await readBody(request);
        if (!input || typeof input.id !== 'string' || !/^[a-f0-9]{64}$/.test(input.id) ||
            typeof input.read !== 'boolean' || typeof input.saved !== 'boolean') return json(response, 400, { error: 'Invalid event state.' });
      }
      const [snapshot, workspace] = await Promise.all([market(), readWorkspace(pool, subject)]);
      const items = await readIntelligence(pool, subject, snapshot, workspace.watch);
      if (method === 'GET') return json(response, 200, { items, generatedAt: snapshot?.generatedAt ?? null });
      const savedEvent = items.find(item => item.id === input.id);
      if (!savedEvent) return json(response, 404, { error: 'Event unavailable.' });
      await pool.query(`INSERT INTO intelligence_event_state(subject,event_id,is_read,is_saved,saved_event) VALUES($1,$2,$3,$4,$5)
        ON CONFLICT(subject,event_id) DO UPDATE SET is_read=excluded.is_read,is_saved=excluded.is_saved,saved_event=excluded.saved_event,updated_at=now()`,
        [subject,input.id,input.read,input.saved,input.saved ? JSON.stringify(savedEvent) : null]);
      return json(response, 200, { ok: true });
    }
    if (healthPath) {
      if (!pool) return json(response, 503, { error: 'Financial health is unavailable.' });
      if (!subject) return json(response, 401, { error: 'Sign in to access Financial Health.' });
      if (path === '/api/health-finance' && method === 'GET') return json(response, 200, await readFinancialHealth(pool, subject));
      if (method !== 'PUT' || path === '/api/health-finance') return json(response, 405, { error: 'Method not allowed.' });
      if (request.headers['sec-fetch-site'] && request.headers['sec-fetch-site'] !== 'same-origin') return json(response, 403, { error: 'A same-origin request is required.' });
      if (!/^application\/json(?:;|$)/i.test(request.headers['content-type'] ?? '')) return json(response, 415, { error: 'Send JSON.' });
      const input = await readBody(request);
      if (path.endsWith('/scores')) {
        const fields = parseCreditScore(input);
        if (!fields) return json(response, 400, { error: 'Invalid credit score observation.' });
        await pool.query(`INSERT INTO finance_credit_scores VALUES($1,$2,$3,$4,$5,$6)
          ON CONFLICT(subject,bureau,model,version,observed_on) DO UPDATE SET score=excluded.score`, [subject,...fields]);
      } else {
        const fields = parseDebtTerms(input);
        if (!fields) return json(response, 400, { error: 'Invalid debt terms.' });
        const updated = await pool.query(`INSERT INTO finance_debt_terms
          SELECT subject,id,$3,$4,$5,$6,$7 FROM finance_accounts WHERE subject=$1 AND id=$2 AND category='debt'
          ON CONFLICT(subject,account_id) DO UPDATE SET kind=excluded.kind,apr_bps=excluded.apr_bps,
          minimum_cents=excluded.minimum_cents,limit_cents=excluded.limit_cents,due_day=excluded.due_day`, [subject,...fields]);
        if (!updated.rowCount) return json(response, 404, { error: 'Tracked debt unavailable.' });
      }
      return json(response, 200, { ok: true });
    }
    if (financePath) {
      if (!pool) return json(response, 503, { error: 'Financial tracking is unavailable.' });
      if (!subject) return json(response, 401, { error: 'Sign in to access Morning Pulse.' });
      if (method === 'GET') {
        const accounts = await readManualAccounts(pool, subject);
        if (path.endsWith('/accounts')) return json(response, 200, { accounts });
        const [trend, workspace, snapshot] = await Promise.all([
          manualTrend(pool, subject), readWorkspace(pool, subject), market()
        ]);
        return json(response, 200, { accounts, totals: totals(accounts), trend,
          markets: morningMarkets(snapshot, workspace.watch) });
      }
      if (!path.endsWith('/accounts') || !['POST','DELETE'].includes(method)) return json(response, 405, { error: 'Method not allowed.' });
      if (request.headers['sec-fetch-site'] && request.headers['sec-fetch-site'] !== 'same-origin') return json(response, 403, { error: 'A same-origin request is required.' });
      if (method === 'DELETE') {
        const id = url.searchParams.get('id');
        if (!accountId(id)) return json(response, 400, { error: 'Invalid tracked account.' });
        const result = await pool.query('DELETE FROM finance_accounts WHERE subject=$1 AND id=$2', [subject,id]);
        return result.rowCount ? json(response, 200, { ok: true }) : json(response, 404, { error: 'Tracked account unavailable.' });
      }
      if (!/^application\/json(?:;|$)/i.test(request.headers['content-type'] ?? '')) return json(response, 415, { error: 'Send JSON.' });
      const balance = parseManualBalance(await readBody(request));
      if (!balance) return json(response, 400, { error: 'Provide a valid account and dated USD balance.' });
      const result = await saveManualBalance(pool, subject, balance);
      return json(response, result.status, result.error ? { error: result.error } : { id: result.id });
    }
    if (adminPath) {
      if (method !== 'GET') return json(response, 405, { error: 'Method not allowed.' });
      if (!subject) return json(response, 401, { error: 'Sign in to continue.' });
      if (!adminAllowed) return json(response, 403, { error: 'Operations access is restricted.' });
      if (path === '/api/admin/status') return json(response, 200, await adminStatus(pool));
    }
    if (academyPath) {
      if (!pool || !subject) return json(response, 401, { error: 'Sign in to sync Academy progress.' });
      if (method === 'PUT') {
        if (request.headers['sec-fetch-site'] && request.headers['sec-fetch-site'] !== 'same-origin') return json(response, 403, { error: 'A same-origin request is required.' });
        if (!/^application\/json(?:;|$)/i.test(request.headers['content-type'] ?? '')) return json(response, 415, { error: 'Send JSON.' });
        const input = await readBody(request);
        const ids = new Set(lessons.map(([id]) => id));
        if (!Array.isArray(input?.completed) || input.completed.length > ids.size || input.completed.some(id => !ids.has(id))) {
          return json(response, 400, { error: 'Invalid lesson progress.' });
        }
        await pool.query(
          `INSERT INTO academy_progress(subject,lesson_id) SELECT $1,unnest($2::text[]) ON CONFLICT DO NOTHING`,
          [subject, input.completed]);
      } else if (method !== 'GET') return json(response, 405, { error: 'Method not allowed.' });
      const { rows } = await pool.query('SELECT lesson_id FROM academy_progress WHERE subject=$1 ORDER BY lesson_id', [subject]);
      return json(response, 200, { completed: rows.map(row => row.lesson_id) });
    }
    if (exportPath) {
      if (method !== 'GET') return json(response, 405, { error: 'Method not allowed.' });
      if (!pool) return json(response, 503, { error: 'Account export is unavailable.' });
      if (!subject) return json(response, 401, { error: 'Sign in to export your account data.' });
      response.setHeader('Content-Disposition', 'attachment; filename="ondapulse-account.json"');
      return json(response, 200, await exportAccountData(pool, subject));
    }
    if (investmentsPath) {
      if (!pool) return json(response, 503, { error: 'Investment history is unavailable.' });
      if (!subject) return json(response, 401, { error: 'Sign in to access your investment history.' });
      if (method === 'GET') {
        const entries = await investmentEntries(pool, subject);
        const snapshot = await market();
        const quotes = new Map((snapshot?.assets ?? []).map(asset => [asset.id, asset.price]));
        return json(response, 200, { ...summarizeInvestments(entries, quotes), snapshotAt: snapshot?.generatedAt ?? null });
      }
      if (!['POST', 'PUT'].includes(method)) return json(response, 405, { error: 'Method not allowed.' });
      if (request.headers['sec-fetch-site'] && request.headers['sec-fetch-site'] !== 'same-origin') return json(response, 403, { error: 'A same-origin request is required.' });
      if (!/^application\/json(?:;|$)/i.test(request.headers['content-type'] ?? '')) return json(response, 415, { error: 'Send JSON.' });
      const input = await readBody(request);
      const result = await (method === 'PUT' ? correctInvestment : recordInvestment)(pool, subject, input);
      return json(response, result.status, result.error ? { error: result.error } : { ok: true });
    }
    if (alertsPath) {
      if (!pool) return json(response, 503, { error: 'Notification storage is unavailable.' });
      if (!subject) return json(response, 401, { error: 'Sign in to access synced alerts.' });
      const alerts = path === '/api/alerts';
      if (method === 'GET') {
        const result = await pool.query(alerts
          ? 'SELECT asset_id AS id,direction,target FROM account_price_alerts WHERE subject=$1 ORDER BY asset_id'
          : 'SELECT id,asset_id,direction,target,observed_price,created_at,read_at FROM account_notifications WHERE subject=$1 ORDER BY id DESC LIMIT 100', [subject]);
        return json(response, 200, { items: result.rows });
      }
      if (request.headers['sec-fetch-site'] && request.headers['sec-fetch-site'] !== 'same-origin') return json(response, 403, { error: 'A same-origin request is required.' });
      if (alerts && method === 'DELETE' && assetId(url.searchParams.get('id'))) {
        await pool.query('DELETE FROM account_price_alerts WHERE subject=$1 AND asset_id=$2', [subject,url.searchParams.get('id')]);
        return json(response, 200, { ok: true });
      }
      if (!alerts && method === 'PUT' && /^\d{1,18}$/.test(url.searchParams.get('id') ?? '')) {
        await pool.query('UPDATE account_notifications SET read_at=COALESCE(read_at,now()) WHERE subject=$1 AND id=$2', [subject,url.searchParams.get('id')]);
        return json(response, 200, { ok: true });
      }
      if (alerts && method === 'PUT') {
        if (!/^application\/json(?:;|$)/i.test(request.headers['content-type'] ?? '')) return json(response, 415, { error: 'Send JSON.' });
        const status = await saveAlert(pool, subject, await readBody(request));
        return json(response, status, status === 200 ? { ok: true }
          : { error: status === 409 ? 'Your synced alert limit is reached.' : 'Invalid price alert.' });
      }
      return json(response, 405, { error: 'Method not allowed.' });
    }
    if (portfolioPath) {
      if (!pool) return json(response, 503, { error: 'Portfolio storage is unavailable.' });
      if (!subject) return json(response, 401, { error: 'Sign in to access your portfolio.' });
      const csv = path.endsWith('/import');
      if (!csv && method === 'GET') return json(response, 200, await readPortfolio(pool, subject));
      if (method !== (csv ? 'POST' : 'PUT')) return json(response, 405, { error: 'Method not allowed.' });
      if (request.headers['sec-fetch-site'] && request.headers['sec-fetch-site'] !== 'same-origin') return json(response, 403, { error: 'A same-origin request is required.' });
      if (!/^application\/json(?:;|$)/i.test(request.headers['content-type'] ?? '')) return json(response, 415, { error: 'Send JSON.' });
      const result = await writePortfolio(pool, subject, await readBody(request), csv);
      return json(response, result.status, result.portfolio ?? { error: result.error });
    }
    if (path === '/api/workspace') {
      if (!pool || (!google && !process.env.WORKSPACE_PROXY_SECRET)) return json(response, 503, { error: 'Account sync is unavailable.' });
      if (!subject) return json(response, 401, { error: 'Sign in to your OndaPulse account to sync.' });
      if (method === 'GET') return json(response, 200, await readWorkspace(pool, subject));
      if (method !== 'PUT') return json(response, 405, { error: 'Method not allowed.' });
      if (request.headers['sec-fetch-site'] && request.headers['sec-fetch-site'] !== 'same-origin') return json(response, 403, { error: 'A same-origin request is required.' });
      if (!/^application\/json(?:;|$)/i.test(request.headers['content-type'] ?? '')) return json(response, 415, { error: 'Send JSON.' });
      const workspace = validateWorkspace(await readBody(request));
      if (!workspace) return json(response, 400, { error: 'Workspace data is invalid or exceeds its limits.' });
      const saved = await writeWorkspace(pool, subject, workspace);
      return saved ? json(response, 200, saved) : json(response, 409, { error: 'Workspace changed on another device. Load the latest version first.' });
    }
    if (method !== 'GET') return json(response, 405, { error: 'Method not allowed.' });
    if (path === '/api/wallet/config') return json(response, 200, { publishableKey: /^pk_[a-zA-Z0-9_-]+$/.test(process.env.MAGIC_PUBLISHABLE_KEY ?? '') ? process.env.MAGIC_PUBLISHABLE_KEY : null });
    if (path === '/wallet-sdk.js') return reply(response, 200, 'application/javascript', await readFile(new URL('../node_modules/magic-sdk/dist/magic.js', import.meta.url)));
    if (path === '/api/health') {
      if (pool) await pool.query('SELECT 1');
      return json(response, 200, { status: 'ok', database: Boolean(pool), abyssRules:RULES_VERSION, abyssPlanet:process.env.ABYSS_ENCOUNTERS_V2==='1'&&process.env.ABYSS_PLANET_V1==='1', abyssLive:Boolean(sheet&&rewardsEnabled(process.env,rewardLedger)) });
    }
    if (path === '/api/market/status') {
      if (!pool) return json(response, 503, { error: 'Market status is unavailable.' });
      const { rows } = await pool.query(
        'SELECT kind,last_started_at,last_finished_at,last_success_at,outcome FROM market_job_health ORDER BY kind');
      return json(response, 200, { jobs: rows });
    }
    if (path === '/api/market') {
      const snapshot = await market();
      return json(response, snapshot ? 200 : 503, snapshot ?? { error: 'Market snapshot unavailable' }, snapshot ? 'public, max-age=60' : 'no-store');
    }
    if (path === '/api/radar') {
      const snapshot = await market();
      return snapshot ? json(response, 200, radarEvents(snapshot), 'public, max-age=60')
        : json(response, 503, { error: 'Radar coverage is unavailable.' });
    }
    if (path === '/api/market/history') {
      const id = url.searchParams.get('id');
      if (!assetId(id)) return json(response, 400, { error: 'Invalid asset ID.' });
      if (!pool) return json(response, 503, { error: 'Price history is unavailable.' });
      const { rows } = await pool.query(
        `SELECT observed_at AS time,price FROM market_price_observations WHERE asset_id=$1
         AND observed_at >= now() - interval '30 days' ORDER BY observed_at DESC LIMIT 3000`, [id]);
      return json(response, 200, { points: rows.reverse() }, 'public, max-age=60');
    }
    if (path === '/api/research') {
      const id = url.searchParams.get('id');
      if (!assetId(id)) return json(response, 400, { error: 'Invalid asset ID.' });
      if (!pool) return json(response, 503, { error: 'Research storage is unavailable.' });
      const { rows } = await pool.query('SELECT generated_at, brief FROM research_briefs WHERE asset_id = $1', [id]);
      return rows.length
        ? json(response, 200, { ...rows[0].brief, generatedAt: rows[0].generated_at.toISOString() }, 'public, max-age=60')
        : json(response, 404, { error: 'No cached research brief for this asset.' });
    }
    if (path === '/api/swap/price') {
      if (!pool || !process.env.ZEROX_API_KEY) return json(response, 503, { error: 'Swap estimates are unavailable in this deployment.' });
      if (!subject) return json(response, 401, { error: 'Sign in to request swap estimates.' });
      if (request.headers['sec-fetch-site'] && request.headers['sec-fetch-site'] !== 'same-origin') return json(response, 403, { error: 'A same-origin request is required.' });
      const input = parseSwap(url.searchParams);
      if (!input) return json(response, 400, { error: 'Provide a supported chain, two different token addresses, and an amount in base units.' });
      if (!await reserveQuote(pool, subject)) return json(response, 429, { error: 'The daily estimate limit has been reached.' });
      return json(response, 200, await getSwapPrice(input, process.env.ZEROX_API_KEY));
    }
    if (path.startsWith('/api/')) return json(response, 404, { error: 'Unknown API route.' });
    const routes = { '/': 'index.html', '/start': 'start.html', '/dashboard': 'dashboard.html', '/account/history': 'history.html' };
    let file = Object.hasOwn(routes, path) ? routes[path] : path.slice(1);
    if (process.env.ONDA_PUBLIC_WORKSPACE !== 'true' && staticTypes.get(file)==='text/html' && !['account.html','coming-soon.html'].includes(file) && !(file==='admin.html'&&adminAllowed)) file='coming-soon.html';
    if (!staticTypes.has(file)) return reply(response, 404, 'text/plain', 'Not found');
    const body = await readFile(new URL('../dist/' + file, import.meta.url));
    return reply(response, 200, staticTypes.get(file), body, 'no-store', file === 'wallet.html', file === 'coming-soon.html');
  } catch (error) {
    console.error(error.code ?? error.name);
    return reply(response, 503, 'application/json', '{"error":"Service temporarily unavailable"}');
  }
});

const stopCommunity=startCommunityJob(rewardLedger,process.env,pool);
const stopAbyssSweeper=startAbyssSweeper(pool);
service.listen(Number(process.env.PORT ?? 3000), process.env.BIND_ADDRESS ?? '127.0.0.1');
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => {stopCommunity();stopAbyssSweeper();service.close(async () => {await flushLive().catch(() => {});void pool?.end();void rewardLedger?.end();});});
