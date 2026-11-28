import assert from 'node:assert/strict';
import { test } from 'node:test';
import { intelligenceEvents } from '../server/intelligence.js';

test('feed deduplicates source evidence and keeps provider observations unverified', () => {
  const filing = { assetId: 'stock:ABC', symbol: 'ABC', form: 'S-1', date: '2020-02-02', url: 'https://www.sec.gov/example' };
  const asset = { id: 'stock:XYZ', symbol: 'XYZ', market: 'stock', firstSeen: Date.parse('2020-02-03') };
  const events = intelligenceEvents({ filings: [filing, filing], assets: [asset] }, ['stock:ABC'], []);
  assert.equal(events.length, 2);
  assert.equal(events[0].type, 'listing');
  assert.match(events[0].detail, /unverified/);
  assert.equal(events[1].watched, true);
  assert.equal(events[1].id, intelligenceEvents({ filings: [filing] }, [], [])[0].id);
});
