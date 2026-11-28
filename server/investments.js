import { assetId } from './workspace.js';

const unitScale = 100_000_000n;
const decimal = (input, scale) => {
  const [whole, fraction = ''] = input.split('.');
  return BigInt(whole + fraction.padEnd(scale, '0'));
};
const quantityText = units => {
  const value = units.toString().padStart(9, '0');
  return value.slice(0, -8) + '.' + value.slice(-8);
};
const rounded = (numerator, denominator) => (numerator + denominator / 2n) / denominator;

export function validateEntry(value) {
  const { id, side, date, quantity, amount, fee = '0' } = value ?? {};
  if (!assetId(id) || !/^(stock|crypto):/.test(id) || !['buy', 'sell', 'dividend', 'transfer_in', 'transfer_out'].includes(side) ||
      typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const day = new Date(date);
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date || day > new Date()) return null;
  const dollars = /^\d{1,12}(\.\d{1,2})?$/;
  if (typeof amount !== 'string' || !dollars.test(amount) || (side !== 'transfer_out' && decimal(amount, 2) <= 0n) ||
      typeof fee !== 'string' || !dollars.test(fee)) return null;
  if (side.startsWith('transfer_') && (decimal(fee, 2) !== 0n ||
      (side === 'transfer_out' && decimal(amount, 2) !== 0n))) return null;
  if (side !== 'buy' && decimal(fee, 2) > decimal(amount, 2)) return null;
  if (side === 'dividend') return { id, side, date, amount, fee, quantity: '0' };
  if (typeof quantity !== 'string' || !/^\d{1,12}(\.\d{1,8})?$/.test(quantity) || decimal(quantity, 8) <= 0n) return null;
  return { id, side, date, quantity, amount, fee };
}

export function summarizeInvestments(entries, quotes = new Map()) {
  const positions = new Map();
  const history = [];
  for (const entry of entries) {
    const gross = decimal(entry.amount, 2);
    const fee = decimal(entry.fee, 2);
    const units = decimal(entry.quantity, 8);
    const lots = positions.get(entry.id) ?? [];
    positions.set(entry.id, lots);
    if (['buy', 'transfer_in'].includes(entry.side)) lots.push({ units, basis: gross + fee, date: entry.date });
    if (['sell', 'transfer_out'].includes(entry.side)) {
      let remaining = units;
      let basis = 0n;
      const acquired = [];
      while (remaining > 0n && lots.length) {
        const lot = lots[0];
        const used = lot.units < remaining ? lot.units : remaining;
        const cost = rounded(lot.basis * used, lot.units);
        basis += cost;
        acquired.push({ date: lot.date, quantity: quantityText(used), basisCents: cost.toString() });
        lot.units -= used;
        lot.basis -= cost;
        remaining -= used;
        if (!lot.units) lots.shift();
      }
      if (remaining) throw new RangeError('Sale or transfer exceeds the holdings recorded on that date.');
      if (entry.side === 'transfer_out') {
        history.push({ ...entry, acquired, basisCents: basis.toString() });
        continue;
      }
      const proceeds = gross - fee;
      const price = quotes.get(entry.id);
      const scaled = Number.isFinite(price) && price > 0
        ? Math.round(price * Number(unitScale)) : NaN;
      const held = Number.isSafeInteger(scaled) && scaled > 0
        ? rounded(BigInt(scaled) * units * 100n, unitScale ** 2n) : null;
      const returnBasisPoints = held !== null && basis !== 0n ? (held - basis) * 10000n / basis : null;
      history.push({ ...entry, acquired, latestPrice: held === null ? null : price,
        hypotheticalReturnBasisPoints: returnBasisPoints?.toString() ?? null, basisCents: basis.toString(), proceedsCents: proceeds.toString(),
        realizedCents: (proceeds - basis).toString(), heldCents: held?.toString() ?? null,
        differenceCents: held === null ? null : (held - proceeds).toString() });
    } else history.push({ ...entry, netCents: (['buy', 'transfer_in'].includes(entry.side) ? gross + fee : gross - fee).toString() });
  }
  const open = [...positions].filter(([, lots]) => lots.length).map(([id, lots]) => ({
    id, quantity: quantityText(lots.reduce((total, lot) => total + lot.units, 0n)),
    basisCents: lots.reduce((total, lot) => total + lot.basis, 0n).toString()
  }));
  return { history: history.reverse(), open };
}

export async function investmentEntries(db, subject) {
  const { rows } = await db.query(
    "SELECT entry || jsonb_build_object('transactionId',request_id,'revision',revision) AS entry FROM investment_transactions WHERE subject=$1 ORDER BY entry->>'date',created_at,request_id", [subject]);
  return rows.map(row => row.entry);
}

export async function recordInvestment(pool, subject, input) {
  const entry = validateEntry(input);
  const key = input?.requestId;
  if (!entry || typeof key !== 'string' || !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(key)) {
    return { status: 400, error: 'Provide a valid dated investment entry.' };
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(818211,hashtext($1))', [subject]);
    const existing = await client.query(
      `SELECT COALESCE((SELECT prior_entry FROM investment_corrections
        WHERE subject=$1 AND transaction_id=$2 ORDER BY corrected_at LIMIT 1),entry)=$3::jsonb AS matches
       FROM investment_transactions WHERE subject=$1 AND request_id=$2`,
      [subject, key, JSON.stringify(entry)]);
    if (existing.rowCount) {
      await client.query('ROLLBACK');
      return existing.rows[0].matches ? { status: 200 } : { status: 409, error: 'This entry key was already used.' };
    }
    if ((await investmentEntries(client, subject)).length >= 2000) {
      await client.query('ROLLBACK');
      return { status: 409, error: 'The investment history limit is reached.' };
    }
    await client.query('INSERT INTO investment_transactions(subject,request_id,entry) VALUES($1,$2,$3)', [subject,key,JSON.stringify(entry)]);
    summarizeInvestments(await investmentEntries(client, subject));
    await client.query('COMMIT');
    return { status: 201 };
  } catch (error) {
    await client.query('ROLLBACK');
    if (error instanceof RangeError) return { status: 409, error: error.message };
    throw error;
  } finally { client.release(); }
}

export async function correctInvestment(pool, subject, input) {
  const entry = validateEntry(input);
  if (!entry || typeof input.transactionId !== 'string' ||
      !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(input.transactionId) ||
      !Number.isInteger(input.revision) || input.revision < 1 || input.revision >= 2147483647) {
    return { status: 400, error: 'Provide a valid transaction and revision.' };
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(818211,hashtext($1))', [subject]);
    const key = [subject, input.transactionId];
    const current = await client.query(
      'SELECT entry,revision FROM investment_transactions WHERE subject=$1 AND request_id=$2', key);
    if (!current.rowCount || current.rows[0].revision !== input.revision) {
      await client.query('ROLLBACK');
      return current.rowCount ? { status: 409, error: 'Transaction changed. Reload before correcting it.' }
        : { status: 404, error: 'Transaction unavailable.' };
    }
    await client.query('INSERT INTO investment_corrections(subject,transaction_id,prior_entry) VALUES($1,$2,$3)',
      [...key, JSON.stringify(current.rows[0].entry)]);
    await client.query('UPDATE investment_transactions SET entry=$3,revision=revision+1 WHERE subject=$1 AND request_id=$2',
      [...key, JSON.stringify(entry)]);
    summarizeInvestments(await investmentEntries(client, subject));
    await client.query('COMMIT');
    return { status: 200 };
  } catch (error) {
    await client.query('ROLLBACK');
    if (error instanceof RangeError) return { status: 409, error: error.message };
    throw error;
  } finally { client.release(); }
}
