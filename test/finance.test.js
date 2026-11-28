import assert from 'node:assert/strict';
import { test } from 'node:test';
import { morningMarkets, parseManualBalance, totals } from '../server/finance.js';

test('stores exact USD cents and rejects invalid calendar dates', () => {
  const base = { name: 'Cash', category: 'bank', date: '2020-01-01', balance: '0.29' };
  assert.equal(parseManualBalance(base).cents, '29');
  assert.equal(parseManualBalance({ ...base, date: '2020-02-31' }), null);
  assert.equal(parseManualBalance({ ...base, balance: '-1' }), null);
  assert.equal(parseManualBalance({ ...base, balance: '0.029' }), null);
});

test('tracked net worth subtracts liabilities and remains unavailable without accounts', () => {
  assert.deepEqual(totals([{ category: 'bank', cents: '1001' }, { category: 'debt', cents: '2002' }]),
    { assets: '1001', debts: '2002', netWorth: '-1001' });
  assert.equal(totals([]).netWorth, null);
});

test('morning market brief uses cached data scoped to watched asset IDs', () => {
  const assets = [{ id: 'stock:A', symbol: 'A' }, { id: 'stock:B', symbol: 'B' }];
  assert.deepEqual(morningMarkets({ assets }, ['stock:B']).watchlist.map(asset => asset.symbol), ['B']);
  assert.deepEqual(morningMarkets(null, ['stock:B']).watchlist, []);
});
