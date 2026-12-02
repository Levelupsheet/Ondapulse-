import test from 'node:test';
import assert from 'node:assert/strict';
import { scanFilters, scanSnapshot } from '../server/onda-scan.js';
const evidenceFor = asset => ({ flags: asset.risk ? ['Evidence requires review'] : [] });
const scoreAsset = asset => ({ risk: asset.risk, opportunity: asset.opportunity, confidence: 80 });
const snapshot = { generatedAt: '2026-12-01T15:00:00Z', assets: [
  { id: 'stock:X', symbol: 'X', market: 'stock', price: 2, marketCap: 200e6, risk: 45, opportunity: 70 },
  { id: 'stock:Y', symbol: 'Y', market: 'stock', price: 3, opportunity: 90, risk: null },
  { id: 'crypto:a:A', symbol: 'X', market: 'crypto', price: 2, marketCap: 100e6, risk: 0, opportunity: 65 }
] };
const scan = (input, privateScope = {}) =>
  scanSnapshot(snapshot, scanFilters(input), { evidenceFor, scoreAsset, ...privateScope });

test('validates and deduplicates bounded filters', () => {
  assert.deepEqual(scanFilters({scope:'symbols', symbols:'x X, y'}).symbols, ['X','Y']);
  assert.equal(scanFilters({minCap:'10',maxCap:'9'}), null);
  assert.equal(scanFilters({maxPrice:'Infinity'}), null);
  assert.equal(scanFilters({scope:'symbols',symbols:'a/contact'}), null);
});
test('requires disambiguation and keeps missing market cap unavailable', () => {
  const result = scan({scope:'symbols', symbols:'x Y Z'});
  assert.deepEqual(result.ambiguous, ['X']);
  assert.deepEqual(result.unmatched, ['Z']);
  assert.deepEqual(result.results.map(row=>row.id), ['stock:Y']);
  assert.equal(result.results[0].marketCap, null);
  assert.deepEqual(result.results[0].scenarios, []);
});
test('uses only the signed-in scope records supplied by the service', () => {
  assert.deepEqual(scan({scope:'watch'},{watch:['crypto:a:A']}).results.map(row=>row.id), ['crypto:a:A']);
  assert.deepEqual(scan({scope:'portfolio'},{holdings:[{id:'stock:Y'}]}).results.map(row=>row.id), ['stock:Y']);
  assert.deepEqual(scan({scope:'portfolio'}).results, []);
});
test('filters known market caps and ranks observed warnings independently', () => {
  const result = scan({minCap:'150000000', strategy:'risk'});
  assert.equal(result.results.length, 1);
  assert.equal(result.results[0].capClass,'Micro-cap');
  assert.equal(result.results[0].scenarios.at(-1).marketCap,4e9);
  assert.equal(result.results[0].flags.length,1);
  assert.deepEqual(scan({excludeElevated:true}).results.map(row=>row.id),['crypto:a:A']);
});

test('recent discovery uses observed timestamps and excludes unknown dates', () => {
  const recent = { ...snapshot, assets: [
    { ...snapshot.assets[0], firstSeen: Date.parse('2026-11-30T15:00:00Z') },
    ...snapshot.assets.slice(1)
  ] };
  const result = scanSnapshot(recent, scanFilters({ recentDays: '7', strategy: 'recent' }), { evidenceFor, scoreAsset });
  assert.deepEqual(result.results.map(row => row.id), ['stock:X']);
  assert.equal(result.results[0].observedAt, Date.parse('2026-11-30T15:00:00Z'));
});
