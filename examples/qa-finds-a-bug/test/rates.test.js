import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchRate } from '../src/rates.js';

// The fetch function is injected, so no test reaches the real rate service.
const answer = (body, status = 200) => async () => new Response(body, { status });

test('AC4 returns the rate as a number', async () => {
  assert.equal(await fetchRate('USD', 'EUR', answer('{"rate":0.92}')), 0.92);
});

test('AC4 encodes the currency codes in the request', async () => {
  let asked;
  await fetchRate('U&D', 'E R', async (url) => {
    asked = new URL(url);
    return new Response('{"rate":1}');
  });
  assert.equal(asked.searchParams.get('from'), 'U&D');
  assert.equal(asked.searchParams.get('to'), 'E R');
});

for (const status of [304, 401, 404, 429, 500]) {
  test(`AC4 throws on status ${status}`, async () => {
    const body = status === 304 ? null : '{"rate":1}';
    await assert.rejects(fetchRate('USD', 'EUR', answer(body, status)), new RegExp(`answered ${status}`));
  });
}

test('AC4 throws when the service cannot be reached', async () => {
  const down = async () => { throw new TypeError('fetch failed'); };
  await assert.rejects(fetchRate('USD', 'EUR', down), /fetch failed/);
});

test('AC4 throws on a success answer that is not JSON', async () => {
  await assert.rejects(fetchRate('USD', 'EUR', answer('<html>')), SyntaxError);
});

for (const body of ['{}', '{"rate":"0.92"}', '{"rate":null}']) {
  test(`AC4 does not return a non-number for body ${body}`, async () => {
    // Either converting to a number or throwing is acceptable.
    let rate;
    try {
      rate = await fetchRate('USD', 'EUR', answer(body));
    } catch {
      return;
    }
    assert.equal(typeof rate, 'number');
  });
}
