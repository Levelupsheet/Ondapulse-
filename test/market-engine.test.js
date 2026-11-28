import assert from 'node:assert/strict';
import { test } from 'node:test';
import { directoryTypes } from '../server/security-directory.js';
import { matchesMarketFilters } from '../src/lib/data.js';

test('directory identifies ETFs and named security types and excludes test issues', () => {
  const source = 'ACT Symbol|Security Name|ETF|Test Issue\nAAA|Example Common Stock|N|N\nBBB|Example Preferred Stock|N|N\nCCC|Example Warrants|N|N\nDDD|Example Fund|Y|N\nTEST|Test stock|N|Y';
  assert.deepEqual([...directoryTypes(source)], [['AAA','common'],['BBB','preferred'],['CCC','warrant'],['DDD','etf']]);
});

test('filters exclude unavailable metrics and handle zero thresholds correctly', () => {
  const asset = { market: 'stock', securityType: 'common', price: .5, change: 0, score: { opportunity: 48, risk: null } };
  assert(matchesMarketFilters(asset, { type: 'common', maxPrice: '1', minMomentum: '0', minScore: '48' }));
  assert(!matchesMarketFilters(asset, { minRisk: '0' }));
  assert(!matchesMarketFilters(asset, { minCap: '1' }));
  assert(!matchesMarketFilters(asset, { sector: 'Technology' }));
});
