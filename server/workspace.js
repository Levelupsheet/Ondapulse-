import { createHash, timingSafeEqual } from 'node:crypto';

export const assetId = value => typeof value === 'string' && /^[a-zA-Z0-9:_.-]{1,150}$/.test(value);
const digest = value => createHash('sha256').update(value).digest();

export function getSubject(request, secret) {
  const supplied = request.headers['x-ondapulse-proxy-secret'];
  const subject = request.headers['x-ondapulse-user'];
  if (!secret || secret.length < 32 || typeof supplied !== 'string' || !timingSafeEqual(digest(supplied), digest(secret))) return null;
  return typeof subject === 'string' && /^[A-Za-z0-9:_|.@-]{1,200}$/.test(subject) ? subject : null;
}

export function validateWorkspace(value) {
  if (!value || !Number.isInteger(value.revision) || value.revision < 0 || value.revision > 2_147_483_646) return null;
  if (!Array.isArray(value.watch) || value.watch.length > 250 || value.watch.some(id => !assetId(id))) return null;
  if (!Array.isArray(value.notes) || value.notes.length > 100 || value.notes.some(entry =>
    !Array.isArray(entry) || entry.length !== 2 || !assetId(entry[0]) || typeof entry[1] !== 'string' || entry[1].length > 3000)) return null;
  const payload = { watch: [...new Set(value.watch)], notes: [...new Map(value.notes)] };
  if (value.paperTrades !== undefined) {
    if (!Array.isArray(value.paperTrades) || value.paperTrades.length > 1500) return null;
    const positions = new Map();
    let cash = 1_000_000;
    payload.paperTrades = [];
    for (const item of value.paperTrades) {
      if (!item) return null;
      const { id, symbol, side, units, cents, price, date } = item;
      if (!assetId(id) || typeof symbol !== 'string' || !symbol.length || symbol.length > 64 ||
          !['buy', 'sell'].includes(side) || !Number.isSafeInteger(units) || units <= 0 ||
          !Number.isSafeInteger(cents) || cents <= 0 || !Number.isFinite(price) || price <= 0 ||
          cents !== Math.round(price * units / 10_000 * 100) || typeof date !== 'string' ||
          date.length > 30 || !Number.isFinite(Date.parse(date))) return null;
      const delta = side === 'buy' ? 1 : -1;
      const position = (positions.get(id) ?? 0) + delta * units;
      cash -= delta * cents;
      if (position < 0 || cash < 0 || !Number.isSafeInteger(position) || !Number.isSafeInteger(cash)) return null;
      positions.set(id, position);
      payload.paperTrades.push({ id, symbol, side, units, cents, price, date });
    }
  }
  return { revision: value.revision, payload };
}

export async function readWorkspace(pool, subject) {
  const { rows } = await pool.query('SELECT revision, payload FROM user_workspaces WHERE subject = $1', [subject]);
  return rows.length ? { revision: rows[0].revision, ...rows[0].payload } : { revision: 0, watch: [], notes: [] };
}

export async function writeWorkspace(pool, subject, { revision, payload }) {
  const result = revision === 0
    ? await pool.query('INSERT INTO user_workspaces(subject,payload) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING revision,payload', [subject, JSON.stringify(payload)])
    : await pool.query('UPDATE user_workspaces SET payload=payload || $2::jsonb,revision=revision+1 WHERE subject=$1 AND revision=$3 RETURNING revision,payload', [subject, JSON.stringify(payload), revision]);
  return result.rowCount ? { revision: result.rows[0].revision, ...result.rows[0].payload } : null;
}
