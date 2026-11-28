import assert from 'node:assert/strict';
import { test } from 'node:test';
import { paperPerformance } from '../src/lib/data.js';

test('reports paper performance from partial sales and open basis', () => {
  const id = 'stock:TST';
  const trades = [
    { id, side: 'buy', units: 30000, cents: 3000 },
    { id, side: 'sell', units: 10000, cents: 1600 },
    { id, side: 'sell', units: 10000, cents: 800 }
  ];
  const result = paperPerformance(trades, [{ id, price: 12 }]);
  assert.equal(result.realized, 400);
  assert.equal(result.unrealized, 200);
  assert.equal(result.winRate, .5);
  assert.equal(result.profitFactor, 3);
  assert.equal(paperPerformance(trades, []).totalReturn, null);
});
