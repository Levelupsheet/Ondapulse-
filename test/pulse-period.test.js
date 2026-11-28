import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pulseLabel } from '../src/app/pulse/period.js';

test('switches Pulse at noon and 6 p.m. and returns to Morning at midnight', () => {
  assert.equal(pulseLabel(0), 'Morning Pulse');
  assert.equal(pulseLabel(11), 'Morning Pulse');
  assert.equal(pulseLabel(12), 'Afternoon Pulse');
  assert.equal(pulseLabel(17), 'Afternoon Pulse');
  assert.equal(pulseLabel(18), 'Evening Pulse');
  assert.equal(pulseLabel(23), 'Evening Pulse');
});
