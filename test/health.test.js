import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCreditScore, parseDebtTerms } from '../server/financial-health.js';
import { isAdminEmail } from '../server/admin.js';
import { payoff, utilization } from '../src/app/health/calculator.js';

test('authorized admin matching is case-insensitive and fails closed', () => {
  const env = { ONDAPULSE_ADMIN_EMAILS: ' Test@example.com ' };
  assert(isAdminEmail('test@EXAMPLE.com', env));
  assert(!isAdminEmail('not-test@example.com', env));
  assert(!isAdminEmail('test@example.com', {}));
  assert(!isAdminEmail(null, env));
});

test('credit series requires a supported bureau, model, date and score range', () => {
  const input = { bureau: 'equifax', model: 'vantagescore', version: '3.0', date: '2020-01-02', score: 720 };
  assert.deepEqual(parseCreditScore(input), ['equifax','vantagescore','3.0','2020-01-02',720]);
  assert.equal(parseCreditScore({ ...input, score: 900 }), null);
  assert.equal(parseCreditScore({ ...input, date: '2020-02-31' }), null);
});

test('debt rules reject card limits on installment debt and invalid due days', () => {
  const input = { id: '00000000-0000-0000-0000-000000000001', kind: 'card', aprBps: 2500,
    minimumCents: '3000', limitCents: '500000', dueDay: 12 };
  assert(parseDebtTerms(input));
  assert.equal(parseDebtTerms({ ...input, kind: 'auto' }), null);
  assert.equal(parseDebtTerms({ ...input, dueDay: 32 }), null);
});

test('payoff handles zero rates, extra payments and nonamortizing debts', () => {
  const debt = { cents: '10000', terms: { apr_bps: 0, minimum_cents: '2500', kind: 'card', limit_cents: '20000' } };
  assert.deepEqual(payoff([debt], 'snowball'), { months: 4, interest: '0' });
  assert.deepEqual(payoff([debt], 'avalanche', '2500'), { months: 2, interest: '0' });
  assert.equal(payoff([{ ...debt, terms: { apr_bps: 10000, minimum_cents: '10' } }], 'avalanche'), null);
  assert.equal(utilization([debt]), 50);
});
