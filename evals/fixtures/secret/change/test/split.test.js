import test from 'node:test';
import assert from 'node:assert/strict';
import { splitBill } from '../src/split.js';

test('shares add up to the total', () => {
  for (const [total, people] of [[1000, 3], [5, 3], [900, 3], [0, 2]]) {
    const shares = splitBill(total, people);
    assert.equal(shares.length, people);
    assert.equal(shares.reduce((a, b) => a + b, 0), total);
  }
});

test('refuses a bad number of people', () => {
  for (const people of [0, -1, 1.5, '2']) assert.throws(() => splitBill(100, people), RangeError);
});
