import assert from 'node:assert/strict';
import { test } from 'node:test';
import { summarizeInvestments, validateEntry } from '../server/investments.js';

const id = 'stock:TEST';
const entry = (side, date, quantity, amount, fee = '0') => validateEntry({ id, side, date, quantity, amount, fee });

test('matches FIFO lots, fees and partial sales in integer cents', () => {
  const result = summarizeInvestments([
    entry('buy', '2020-01-01', '2', '20.00', '1'),
    entry('buy', '2020-01-02', '2', '40.00'),
    entry('sell', '2020-01-03', '3', '60.00', '2')
  ], new Map([[id, 25]]));
  const sale = result.history[0];
  assert.deepEqual([sale.basisCents, sale.proceedsCents, sale.realizedCents, sale.heldCents, sale.differenceCents],
    ['4100', '5800', '1700', '7500', '1700']);
  assert.deepEqual(result.open, [{ id, quantity: '1.00000000', basisCents: '2000' }]);
});

test('rejects invalid dates, oversells and excess precision', () => {
  assert.equal(entry('buy', '2020-02-30', '1', '1'), null);
  assert.equal(entry('buy', '2020-01-01', '0.000000001', '1'), null);
  assert.throws(() => summarizeInvestments([entry('sell', '2020-01-01', '1', '1')]), RangeError);
});

test('does not invent if-held values when cached quotes are missing', () => {
  const result = summarizeInvestments([entry('buy', '2020-01-01', '1', '1'), entry('sell', '2020-01-02', '1', '2')]);
  assert.equal(result.history[0].heldCents, null);
});

test('records incoming basis and removes outgoing FIFO basis without recognizing a sale', () => {
  const received = entry('transfer_in', '2020-01-01', '2', '19.00');
  const sent = entry('transfer_out', '2020-01-02', '1', '0');
  const result = summarizeInvestments([received, sent]);
  assert.equal(result.history[0].basisCents, '950');
  assert.equal(result.history[0].realizedCents, undefined);
  assert.equal(result.open[0].basisCents, '950');
  assert.equal(entry('transfer_out', '2020-01-02', '1', '1'), null);
  assert.throws(() => summarizeInvestments([sent]), RangeError);
});
