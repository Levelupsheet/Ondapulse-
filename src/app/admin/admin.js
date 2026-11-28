const response = await fetch('./api/admin/status').catch(() => null);
const status = document.querySelector('#status');
if (!response?.ok) {
  status.textContent = response?.status === 401 ? 'Sign in to continue.' :
    response?.status === 403 ? 'Operations access is restricted.' : 'Operations status is unavailable.';
} else {
  const data = await response.json();
  status.textContent = 'Operational data from PostgreSQL';
  const usd = micros => '$' + (micros / 1_000_000).toFixed(2);
  const costs = data.costs;
  const fields = [
    ['Operating ceiling', usd(costs.limit)],
    ['Fixed cost plus metered reservations', costs.fixedConfigured ? usd(costs.reserved) : 'Fixed costs not configured'],
    ['Month-end forecast', costs.forecast === null ? 'Unavailable' : usd(costs.forecast)],
    ['Budget notices reached', costs.notices.length ? costs.notices.map(value => value + '%').join(', ') : 'None'],
    ...costs.providers.map(provider => [provider.provider + ' requests this month', provider.requests]),
    ['Signed-in accounts', data.signed_in_accounts],
    ['Active paid memberships', data.active_paid_memberships],
    ['Cached research briefs', data.cached_briefs],
    ['AI reserved this month', '$' + (Number(data.reserved_microusd) / 1_000_000).toFixed(2)],
    ['Stored market assets', data.market?.assets ?? 'Unavailable'],
    ['Full snapshot', data.market?.generated_at ? new Date(data.market.generated_at).toLocaleString() : 'Unavailable'],
    ...Object.entries(data.market?.sources ?? {}).map(([source, outcome]) => ['Source ' + source, outcome]),
    ...data.jobs.map(job => [job.kind + ' scan', job.outcome +
      (job.last_success_at ? ' · Last success ' + new Date(job.last_success_at).toLocaleString() : '')])
  ];
  const report = document.querySelector('#report');
  const stats = document.createElement('dl');
  for (const [label, value] of fields) {
    const cell = document.createElement('div');
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = label;
    detail.textContent = value;
    cell.append(term, detail);
    stats.append(cell);
  }
  report.append(stats);
}
