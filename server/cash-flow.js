import { accountId } from './finance.js';

export function parseCashTransaction(input, today = new Date().toISOString().slice(0, 10)) {
  const { id, account, destination = null, date, kind, amount, category = '', memo = '' } = input ?? {};
  const day = new Date(typeof date === 'string' ? date : '');
  if (!accountId(id) || !accountId(account) || !['income','expense','transfer'].includes(kind) ||
      !Number.isFinite(day.getTime()) || day.toISOString().slice(0,10) !== date || date > today ||
      typeof amount !== 'string' || !/^\d{1,12}(\.\d{1,2})?$/.test(amount) ||
      typeof memo !== 'string' || memo.length > 200 || typeof category !== 'string' || category.length > 40) return null;
  if (kind === 'transfer' ? !accountId(destination) || account.toLowerCase() === destination.toLowerCase() : destination !== null) return null;
  const [whole, fraction = ''] = amount.split('.');
  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2,'0'));
  if (cents === 0n) return null;
  return [id, account, destination, date, kind, kind === 'transfer' ? 'Transfer' : category.trim() || 'Uncategorized', cents.toString(), memo.trim()];
}

export async function recordCashTransaction(pool, subject, fields) {
  const result = await pool.query(`
    INSERT INTO finance_transactions(subject,id,account_id,destination_id,occurred_on,kind,category,cents,memo)
    SELECT $1,$2,$3,$4,$5,$6,$7,$8,$9
    WHERE EXISTS(SELECT 1 FROM finance_accounts WHERE subject=$1 AND id=$3)
    AND ($4::uuid IS NULL OR EXISTS(SELECT 1 FROM finance_accounts WHERE subject=$1 AND id=$4))
    ON CONFLICT(subject,id) DO NOTHING`, [subject,...fields]);
  if (result.rowCount) return 201;
  const existing = await pool.query(`
    SELECT (account_id,destination_id,occurred_on,kind,category,cents,memo)
      IS NOT DISTINCT FROM ($3::uuid,$4::uuid,$5::date,$6::text,$7::text,$8::bigint,$9::text) AS matches
    FROM finance_transactions WHERE subject=$1 AND id=$2`, [subject,...fields]);
  return !existing.rowCount ? 404 : existing.rows[0].matches ? 200 : 409;
}

export async function readCashFlow(pool, subject, month) {
  const { rows: [result] } = await pool.query(`
    WITH entries AS (
      SELECT id,account_id,destination_id,occurred_on,kind,COALESCE(category_override,category) AS category,cents,memo FROM finance_transactions
      WHERE subject=$1 AND occurred_on >= $2::date AND occurred_on < $2::date + interval '1 month'
    ), categories AS (
      SELECT category,sum(cents)::text AS cents FROM entries WHERE kind='expense' GROUP BY category
    )
    SELECT COALESCE((SELECT sum(cents) FROM entries WHERE kind='income'),0)::text AS income,
      COALESCE((SELECT sum(cents) FROM entries WHERE kind='expense'),0)::text AS expenses,
      (SELECT count(*)::integer FROM entries) AS transaction_count,
      COALESCE((SELECT jsonb_agg(c ORDER BY c.cents::numeric DESC,c.category) FROM categories c),'[]'::jsonb) AS categories,
      COALESCE((SELECT jsonb_agg(to_jsonb(t) || jsonb_build_object('cents',t.cents::text)
        ORDER BY occurred_on DESC,id) FROM (SELECT * FROM entries ORDER BY occurred_on DESC,id LIMIT 100) t),'[]'::jsonb) AS transactions`,
    [subject,month + '-01']);
  return { ...result, net: (BigInt(result.income)-BigInt(result.expenses)).toString() };
}
