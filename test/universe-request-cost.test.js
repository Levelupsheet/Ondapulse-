import assert from 'node:assert/strict';
import test from 'node:test';
import { estimateRequestMicros } from '../universe/request-cost.mjs';

test('rounds a fractional microdollar up and accounts for tools', () => {
  const input = { maxInputTokens: 1, maxOutputTokens: 1,
    inputMicrosPerMillion: 500_000, outputMicrosPerMillion: 1_000_000 };
  assert.equal(estimateRequestMicros(input), 2n);
  assert.equal(estimateRequestMicros({ ...input, maxToolCalls: 2, toolMicrosPerCall: 250 }), 502n);
  assert.throws(() => estimateRequestMicros({ ...input, maxOutputTokens: -1 }), TypeError);
  assert.throws(() => estimateRequestMicros({ ...input, inputMicrosPerMillion: undefined }), TypeError);
});
