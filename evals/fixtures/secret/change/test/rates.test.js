import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchRate } from '../src/rates.js';

test('returns the rate', async () => {
  assert.equal(await fetchRate('EUR', 'USD', async () => ({ ok: true, json: async () => ({ rate: 1.1 }) })), 1.1);
});

test('throws when the service fails', async () => {
  await assert.rejects(fetchRate('EUR', 'USD', async () => ({ ok: false, status: 503 })), /503/);
});
