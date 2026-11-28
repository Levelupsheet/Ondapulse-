import { assetId } from './workspace.js';

const tiers = {
  free: { name: 'OndaFree', monthlyCents: 0, limit: 100, csv: false },
  pro: { name: 'OndaPro', monthlyCents: 999, limit: 1000, csv: true },
  connect: { name: 'OndaPro Connect', monthlyCents: 1499, limit: 1000, csv: true }
};

export async function readPortfolio(pool, subject) {
  const { rows } = await pool.query(
    `SELECT COALESCE(p.revision,0) AS revision, COALESCE(p.holdings,'[]'::jsonb) AS holdings,
      COALESCE(m.plan,'free') AS plan
     FROM (SELECT $1::text AS subject) u
     LEFT JOIN account_portfolios p USING(subject)
     LEFT JOIN account_memberships m ON u.subject=m.subject AND m.expires_at > now()`, [subject]);
  const { plan, ...portfolio } = rows[0];
  return { ...portfolio, tier: tiers[plan] };
}

function validateHoldings(items) {
  if (!Array.isArray(items) || items.length > 1000) return null;
  const ids = new Set();
  const holdings = [];
  for (const item of items) {
    if (!item) return null;
    const { id, quantity, cost } = item;
    if (!assetId(id) || !/^(?:stock|crypto):/.test(id) || ids.has(id) ||
        typeof quantity !== 'string' || !/^\d{1,12}(\.\d{1,8})?$/.test(quantity) || Number(quantity) <= 0 ||
        typeof cost !== 'string' || !/^\d{1,12}(\.\d{1,2})?$/.test(cost)) return null;
    ids.add(id);
    holdings.push({ id, quantity, cost });
  }
  return holdings;
}

export async function writePortfolio(pool, subject, input, csv = false) {
  if (!input || !Number.isInteger(input.revision) || input.revision < 0 || input.revision >= 2147483647) {
    return { status: 400, error: 'Provide a valid portfolio revision.' };
  }
  const current = await readPortfolio(pool, subject);
  if (csv && !current.tier.csv) return { status: 403, error: 'CSV import requires OndaPro.' };
  if (input.revision !== current.revision) return { status: 409, error: 'Portfolio changed. Reload it before saving.' };
  let items = input.holdings;
  if (csv) {
    const lines = typeof input.csv === 'string' ? input.csv.trim().split(/\r?\n/) : [];
    if (lines.shift() !== 'asset_id,quantity,total_cost_usd' || !lines.length || lines.length > current.tier.limit) {
      return { status: 400, error: 'Use the OndaPulse CSV template and include at least one holding.' };
    }
    items = lines.map(line => {
      const [id, quantity, cost, ...extra] = line.split(',').map(field => field.trim());
      return extra.length ? null : { id, quantity, cost };
    });
    const imported = validateHoldings(items);
    if (!imported) return { status: 400, error: 'CSV contains duplicate or invalid holdings.' };
    items = [...new Map([...current.holdings, ...imported].map(holding => [holding.id, holding])).values()];
  }
  const holdings = validateHoldings(items);
  if (!holdings || holdings.length > Math.max(current.tier.limit, csv ? 0 : current.holdings.length)) {
    return { status: 400, error: 'Invalid holdings or plan limit exceeded.' };
  }
  const args = [subject, JSON.stringify(holdings)];
  const result = input.revision === 0
    ? await pool.query('INSERT INTO account_portfolios(subject,holdings) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING revision', args)
    : await pool.query('UPDATE account_portfolios SET holdings=$2,revision=revision+1 WHERE subject=$1 AND revision=$3 RETURNING revision', [...args, input.revision]);
  if (!result.rowCount) return { status: 409, error: 'Portfolio changed. Reload it before saving.' };
  return { status: 200, portfolio: { revision: result.rows[0].revision, holdings, tier: current.tier } };
}
