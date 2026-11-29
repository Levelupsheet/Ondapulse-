import { parse } from 'csv-parse/sync';
import { parseCashTransaction, recordCashTransaction } from './cash-flow.js';

const columns = ['id','account','destination','date','kind','amount','category','memo'];
export const cashImportHeader = columns.join(',');

export function parseCashImport(csv) {
  if (typeof csv !== 'string' || Buffer.byteLength(csv) > 128_000) throw new RangeError('Choose a CSV file no larger than 128 KB.');
  let records;
  try { records = parse(csv, { bom:true, skip_empty_lines:true, max_record_size:1024 }); }
  catch { throw new RangeError('CSV must have eight columns per row. Put fields containing commas inside quotes.'); }
  if (records.length < 2 || records.length > 201 || records[0].join(',') !== cashImportHeader) {
    throw new RangeError('Use the OndaPulse CSV header and include 1–200 transactions.');
  }
  const ids = new Set();
  return records.slice(1).map((values,index) => {
    const fields = Object.fromEntries(columns.map((column,i) => [column,values[i].trim()]));
    fields.destination ||= null;
    const entry = parseCashTransaction(fields);
    if (!entry) throw new RangeError('Invalid transaction at data row ' + (index + 1) + '.');
    const id = entry[0].toLowerCase();
    if (ids.has(id)) throw new RangeError('Repeated transaction ID at data row ' + (index + 1) + '.');
    ids.add(id);
    return { entry, row:index+1 };
  });
}

export async function importCashTransactions(pool, subject, entries) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    let created = 0;
    for (const { entry,row } of [...entries].sort((a,b) => a.entry[0].toLowerCase().localeCompare(b.entry[0].toLowerCase()))) {
      const result = await recordCashTransaction(client, subject, entry);
      if (result >= 400) {
        await client.query('ROLLBACK');
        return { status:result, error:(result === 404 ? 'Account unavailable' : 'Transaction ID already used with different data') + ' at data row ' + row + '. No changes were applied.' };
      }
      if (result === 201) created++;
    }
    await client.query('COMMIT');
    return { status:200, created, existing:entries.length-created };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}
