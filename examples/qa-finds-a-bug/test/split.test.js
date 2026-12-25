import test from 'node:test';
import assert from 'node:assert/strict';
import { splitBill } from '../src/split.js';

const sum = (shares) => shares.reduce((a, b) => a + b, 0);

test('AC1 one whole-cent share per person', () => {
  assert.deepEqual(splitBill(900, 3), [300, 300, 300]);
  assert.deepEqual(splitBill(500, 1), [500]);
  assert.deepEqual(splitBill(0, 2), [0, 0]);
  const shares = splitBill(100, 3);
  assert.equal(shares.length, 3);
  assert.ok(shares.every(Number.isInteger));
});

for (const [total, people] of [[100, 3], [1, 2], [2, 3], [1001, 10], [-100, 3]]) {
  test(`AC2 shares of ${total} between ${people} add up to the total`, () => {
    assert.equal(sum(splitBill(total, people)), total);
  });
}

for (const people of [0, -1, 1.5, NaN, Infinity, '3', null, undefined]) {
  test(`AC3 people = ${typeof people} ${String(people)} throws RangeError`, () => {
    assert.throws(() => splitBill(100, people), RangeError);
  });
}

test('AC1 AC2 every total from -50 to 50 and 1 to 12 people: whole, even, exact', () => {
  for (let total = -50; total <= 50; total++) {
    for (let people = 1; people <= 12; people++) {
      const shares = splitBill(total, people);
      const label = `${total} / ${people}`;
      assert.equal(shares.length, people, label);
      assert.ok(shares.every(Number.isInteger), label);
      assert.equal(sum(shares), total, label);
      assert.ok(Math.max(...shares) - Math.min(...shares) <= 1, label);
    }
  }
});

// No criterion covers totalCents; this pins the check added with the fix.
for (const total of [10.5, NaN, Infinity, '100', undefined]) {
  test(`splitBill total = ${typeof total} ${String(total)} throws RangeError`, () => {
    assert.throws(() => splitBill(total, 2), RangeError);
  });
}
