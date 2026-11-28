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
  return { revision: value.revision, payload: { watch: [...new Set(value.watch)], notes: [...new Map(value.notes)] } };
}

export async function readWorkspace(pool, subject) {
  const { rows } = await pool.query('SELECT revision, payload FROM user_workspaces WHERE subject = $1', [subject]);
  return rows.length ? { revision: rows[0].revision, ...rows[0].payload } : { revision: 0, watch: [], notes: [] };
}

export async function writeWorkspace(pool, subject, { revision, payload }) {
  const result = revision === 0
    ? await pool.query('INSERT INTO user_workspaces(subject,payload) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING revision', [subject, JSON.stringify(payload)])
    : await pool.query('UPDATE user_workspaces SET payload=$2,revision=revision+1 WHERE subject=$1 AND revision=$3 RETURNING revision', [subject, JSON.stringify(payload), revision]);
  return result.rowCount ? { revision: result.rows[0].revision, ...payload } : null;
}
