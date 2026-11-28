import assert from 'node:assert/strict';

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:3197');
const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname);
assert(loopback || base.protocol === 'https:', 'Remote staging verification requires HTTPS');
const allowGuest = process.argv.includes('--allow-guest');
const get = path => fetch(new URL(path, base), { redirect: 'manual', signal: AbortSignal.timeout(10_000) });
const required = async path => {
  const response = await get(path);
  assert.equal(response.status, 200, path);
  return response;
};

assert.equal((await (await required('/api/health')).json()).database, true, 'PostgreSQL health');
assert.match(await (await required('/')).text(), /Open dashboard/);
const snapshot = await (await required('/api/market')).json();
assert.equal(snapshot.mode, 'snapshot');
const { jobs } = await (await required('/api/market/status')).json();
for (const kind of ['full', 'intraday']) {
  assert(jobs.some(job => job.kind === kind && job.outcome === 'success'), kind + ' scan did not finish successfully');
}
assert(snapshot.assets.some(asset => asset.market === 'stock' && asset.price > 0), 'Priced stock data required');
assert(snapshot.assets.some(asset => asset.market === 'crypto' && asset.price > 0), 'Priced crypto data required');
assert(Date.parse(snapshot.generatedAt) > Date.now() - 8 * 3_600_000, 'Stale full scan');
assert(Date.parse(snapshot.intradayAt) > Date.now() - 35 * 60_000, 'Stale intraday scan');
for (const path of ['/api/workspace', '/api/account/export', '/api/portfolio', '/api/investments',
  '/api/alerts', '/api/notifications', '/api/academy/progress', '/api/admin/status', '/admin.html', '/api/health-finance']) {
  assert.equal((await get(path)).status, 401, path + ' authentication');
}
if (!allowGuest) {
  assert.equal((await (await required('/api/auth/session')).json()).googleEnabled, true, 'Google configuration');
  for (const path of ['/dashboard', '/dashboard.html', '/account/history', '/history.html']) {
    const response = await get(path);
    assert.equal(response.status, 303, path);
    assert.equal(response.headers.get('location'), '/account.html');
  }
}
console.log('Health, start page, snapshot freshness, and anonymous access checks passed.');
