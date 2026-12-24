import test from 'node:test';
import assert from 'node:assert/strict';
import { countWords } from '../src/count.js';

test('counts and sorts', () => {
  assert.deepEqual(countWords('b a B'), [['b', 2], ['a', 1]]);
});
