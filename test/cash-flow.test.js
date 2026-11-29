import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCashTransaction } from '../server/cash-flow.js';

const account = '00000000-0000-0000-0000-000000000001';
const other = '00000000-0000-0000-0000-000000000002';
const input = { id: other, account, kind: 'expense', date: '2020-01-01', amount: '0.29' };

test('cash-flow inputs preserve exact cents and default categories', () => {
  assert.deepEqual(parseCashTransaction(input), [other,account,null,'2020-01-01','expense','Uncategorized','29','']);
  for (const amount of ['0', '0.029', '-1', '1e2']) assert.equal(parseCashTransaction({ ...input, amount }), null);
  assert.equal(parseCashTransaction({ ...input, date: '2020-02-31' }), null);
});

test('transfers require distinct source and destination accounts', () => {
  assert.equal(parseCashTransaction({ ...input, kind: 'transfer', destination: account }), null);
  assert.equal(parseCashTransaction({ ...input, destination: other }), null);
  assert.equal(parseCashTransaction({ ...input, kind: 'transfer', destination: other })[5], 'Transfer');
});

test('CSV import accepts quoted text and rejects repeated transaction IDs', async () => {
  const { parseCashImport,cashImportHeader } = await import('../server/cash-import.js');
  const sample = other + ',' + account + ',,2020-01-01,expense,12.13,Food,"Milk, eggs"';
  const [parsed] = parseCashImport(cashImportHeader + '\r\n' + sample);
  assert.deepEqual(parsed.entry.slice(-2),['1213','Milk, eggs']);
  assert.throws(() => parseCashImport(cashImportHeader + '\n' + sample + '\n' + sample),/Repeated/);
  assert.throws(() => parseCashImport(cashImportHeader + '\ninvalid,row'),/eight columns/);
});
