import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scoreAsset, scoreVersion } from '../src/lib/score.js';

test('does not score opportunity or assume safety when observations are missing', () => {
  const result = scoreAsset({ market: 'stock', price: 10 });
  assert.equal(result.opportunity, null);
  assert.equal(result.risk, null);
  assert.equal(result.confidence, 20);
});

test('produces a versioned score and keeps dilution risk independent', () => {
  const asset = { market: 'stock', price: 10, volume: 50_000, change: 10 };
  const baseline = scoreAsset(asset);
  const withShareHistory = scoreAsset({ ...asset, shareHistory: { previous: 100, current: 150 } });
  assert.equal(withShareHistory.version, scoreVersion);
  assert.equal(withShareHistory.momentum, 70);
  assert.equal(withShareHistory.risk, 65);
  assert.equal(withShareHistory.opportunity, baseline.opportunity);
  assert(withShareHistory.confidence > baseline.confidence);
});
