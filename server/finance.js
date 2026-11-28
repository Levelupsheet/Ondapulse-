import { randomUUID } from 'node:crypto';

export const categories = ['bank', 'brokerage', 'crypto', 'wallet', 'retirement', 'debt'];
export const accountId = value => typeof value === 'string' &&
  /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value);

export function parseManualBalance(input, now = new Date()) {
  const { id, name, category, date, balance } = input ?? {};
  const day = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date) : null;
  if (!day || !Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date ||
      date > now.toISOString().slice(0, 10) || typeof balance !== 'string' || !/^\d{1,12}(\.\d{1,2})?$/.test(balance)) return null;
  const [whole, fraction = ''] = balance.split('.');
  const cents = (BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'))).toString();
  if (id !== undefined) return accountId(id) ? { id, date, cents } : null;
  return typeof name === 'string' && name.trim() && name.trim().length <= 80 && categories.includes(category)
    ? { name: name.trim(), category, date, cents } : null;
}

export async function saveManualBalance(pool, subject, entry) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(818220,hashtext($1))', [subject]);
    const id = entry.id ?? randomUUID();
    if (!entry.id) {
      const result = await client.query('SELECT count(*)::integer AS count FROM finance_accounts WHERE subject=$1', [subject]);
      if (result.rows[0].count >= 100) {
        await client.query('ROLLBACK');
        return { status: 409, error: 'Tracked account limit reached.' };
      }
      await client.query('INSERT INTO finance_accounts(subject,id,name,category) VALUES($1,$2,$3,$4)',
        [subject,id,entry.name,entry.category]);
    }
    const written = await client.query(`
      INSERT INTO finance_balance_observations(subject,account_id,balance_date,cents)
      SELECT subject,id,$3,$4 FROM finance_accounts WHERE subject=$1 AND id=$2
      ON CONFLICT(subject,account_id,balance_date) DO UPDATE SET cents=excluded.cents`,
      [subject,id,entry.date,entry.cents]);
    await client.query('COMMIT');
    return written.rowCount ? { status: entry.id ? 200 : 201, id } : { status: 404, error: 'Tracked account unavailable.' };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}

export async function readManualAccounts(pool, subject) {
  const { rows } = await pool.query(`
    SELECT a.id,a.name,a.category,b.balance_date::text AS date,b.cents::text AS cents
    FROM finance_accounts a JOIN LATERAL (
      SELECT balance_date,cents FROM finance_balance_observations
      WHERE subject=a.subject AND account_id=a.id ORDER BY balance_date DESC LIMIT 1
    ) b ON true WHERE a.subject=$1 ORDER BY a.name,a.id`, [subject]);
  return rows;
}

export function totals(accounts) {
  let assets = 0n;
  let debts = 0n;
  for (const account of accounts) {
    if (account.category === 'debt') debts += BigInt(account.cents);
    else assets += BigInt(account.cents);
  }
  return { assets: assets.toString(), debts: debts.toString(),
    netWorth: accounts.length ? (assets - debts).toString() : null };
}

export async function manualTrend(pool, subject) {
  const { rows } = await pool.query(`
    WITH days AS (
      SELECT CURRENT_DATE - n AS day FROM generate_series(0,30) n
    ), values_by_day AS (
      SELECT d.day,a.category,b.cents FROM days d
      CROSS JOIN finance_accounts a
      JOIN LATERAL (
        SELECT cents FROM finance_balance_observations
        WHERE subject=a.subject AND account_id=a.id AND balance_date<=d.day
        ORDER BY balance_date DESC LIMIT 1
      ) b ON true WHERE a.subject=$1
    )
    SELECT day::text AS date,sum(CASE WHEN category='debt' THEN -cents ELSE cents END)::text AS net_worth
    FROM values_by_day GROUP BY day
    HAVING count(*)=(SELECT count(*) FROM finance_accounts WHERE subject=$1)
    ORDER BY day`, [subject]);
  return rows;
}

export function morningMarkets(snapshot, watched) {
  const assets = snapshot?.assets ?? [];
  const symbols = new Set(watched);
  return {
    generatedAt: snapshot?.generatedAt ?? null,
    watchlist: assets.filter(asset => symbols.has(asset.id)).slice(0, 25)
      .map(({ id, symbol, price, change, quotedAt, source }) => ({ id, symbol, price, change, quotedAt, source })),
    filings: (snapshot?.filings ?? []).filter(filing => symbols.has(filing.assetId)).slice(0, 8)
  };
}
