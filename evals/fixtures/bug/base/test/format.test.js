import test from 'node:test';
import assert from 'node:assert/strict';
import { formatCents } from '../src/format.js';

test('formats cents', () => {
  assert.equal(formatCents(1205), '12.05');
  assert.equal(formatCents(-5), '-0.05');
});
