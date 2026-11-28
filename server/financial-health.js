import { accountId, readManualAccounts } from './finance.js';

const kinds = ['card','auto','personal','student','mortgage','bnpl','other'];

export function parseCreditScore(input, today = new Date().toISOString().slice(0, 10)) {
  const { bureau, model, version, date, score } = input ?? {};
  const parsed = new Date(typeof date === 'string' ? date : '');
  if (!['equifax','transunion','experian'].includes(bureau) || !['fico','vantagescore'].includes(model) ||
      typeof version !== 'string' || !/^(?:\d{1,2}(?:\.\d{1,2})?|unknown)$/.test(version) ||
      !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date || date > today ||
      !Number.isInteger(score) || score < 300 || score > 850) return null;
  return [bureau,model,version,date,score];
}

export function parseDebtTerms(input) {
  const { id, kind, aprBps, minimumCents, limitCents, dueDay } = input ?? {};
  if (!accountId(id) || !kinds.includes(kind) ||
      !Number.isInteger(aprBps) || aprBps < 0 || aprBps > 10000 ||
      typeof minimumCents !== 'string' || !/^\d{1,14}$/.test(minimumCents) ||
      (limitCents !== null && (kind !== 'card' || typeof limitCents !== 'string' || !/^\d{1,14}$/.test(limitCents) || BigInt(limitCents) <= 0n)) ||
      (dueDay !== null && (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31))) return null;
  return [id,kind,aprBps,minimumCents,limitCents,dueDay];
}

export async function readFinancialHealth(pool, subject) {
  const [accounts, terms, scores] = await Promise.all([
    readManualAccounts(pool, subject),
    pool.query('SELECT account_id,kind,apr_bps,minimum_cents,limit_cents,due_day FROM finance_debt_terms WHERE subject=$1', [subject]),
    pool.query(`SELECT bureau,model,version,observed_on::text AS date,score FROM finance_credit_scores
      WHERE subject=$1 ORDER BY observed_on DESC,bureau,model,version LIMIT 500`, [subject])
  ]);
  const metadata = new Map(terms.rows.map(row => [row.account_id, row]));
  return { debts: accounts.filter(account => account.category === 'debt').map(account =>
    ({ ...account, terms: metadata.get(account.id) ?? null })), scores: scores.rows };
}
