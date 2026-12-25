'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { startApp, formHeaders } = require('./helpers.js');
const { BODY_LIMIT, HEADERS } = require('../src/security.js');

const BODY = 'date=2027-03-06&places=8';

const classCount = (app) => app.db.prepare('SELECT count(*) AS n FROM classes').get().n;

function hasHeaders(res) {
  for (const [name, value] of Object.entries(HEADERS)) {
    assert.strictEqual(res.headers[name.toLowerCase()], value, `${res.status} ${name}`);
  }
  assert.strictEqual(res.headers['access-control-allow-origin'], undefined);
}

test('only the local Host names with the listening port are served', async (t) => {
  const app = await startApp(t);
  for (const host of [`127.0.0.1:${app.port}`, `LocalHost:${app.port}`]) {
    assert.strictEqual((await app.send('GET', '/', { headers: { Host: host } })).status, 200, host);
  }
  for (const host of [`evil.example:${app.port}`, '127.0.0.1', 'localhost:1']) {
    const res = await app.send('GET', '/', { headers: { Host: host } });
    assert.strictEqual(res.status, 421, host);
    hasHeaders(res);
  }
  const missing = await app.send('GET', '/', { setHost: false });
  assert.strictEqual(missing.status, 421);
  hasHeaders(missing);
});

test('a POST from elsewhere, of another type or too large changes nothing', async (t) => {
  const app = await startApp(t);
  const good = formHeaders(app.port);
  const { Origin, ...noOrigin } = good;
  const cases = [
    [403, noOrigin, BODY],
    [403, { ...good, Origin: 'null' }, BODY],
    [403, { ...good, Origin: 'http://evil.example' }, BODY],
    [403, { ...good, 'Sec-Fetch-Site': 'cross-site' }, BODY],
    [403, { ...good, 'Sec-Fetch-Site': 'same-site' }, BODY],
    [415, { ...good, 'Content-Type': 'text/plain' }, BODY],
    [415, { Origin }, BODY],
    [413, good, `${BODY}&x=${'a'.repeat(BODY_LIMIT)}`],
  ];
  for (const [status, headers, body] of cases) {
    const res = await app.send('POST', '/classes', { headers, body });
    assert.strictEqual(res.status, status, JSON.stringify(headers));
    hasHeaders(res);
  }
  assert.strictEqual(classCount(app), 0);

  const ok = await app.send('POST', '/classes', {
    headers: { ...good, 'Content-Type': `${good['Content-Type']}; charset=UTF-8`, 'Sec-Fetch-Site': 'same-origin' },
    body: `${BODY}&x=`.padEnd(BODY_LIMIT, 'a'),
  });
  assert.strictEqual(ok.status, 303);
  hasHeaders(ok);
});

test('wrong methods, the stylesheet and unexpected errors', async (t) => {
  const app = await startApp(t);
  for (const [method, url, allow] of [
    ['POST', '/', 'GET'], ['GET', '/classes', 'POST'], ['GET', '/bookings/1/cancel', 'POST'],
    ['HEAD', '/', 'GET'], ['DELETE', '/classes/1', 'GET'],
  ]) {
    const res = await app.send(method, url);
    assert.strictEqual(res.status, 405, `${method} ${url}`);
    assert.strictEqual(res.headers.allow, allow);
    hasHeaders(res);
  }

  const css = await app.get('/style.css');
  assert.strictEqual(css.status, 200);
  assert.strictEqual(css.headers['content-type'], 'text/css; charset=utf-8');
  hasHeaders(css);
  assert.strictEqual((await app.get('/../package.json')).status, 404);

  t.mock.method(console, 'error', () => {});
  t.mock.method(app.db, 'prepare', () => { throw new Error('secret detail'); });
  const res = await app.get('/');
  assert.strictEqual(res.status, 500);
  assert.ok(!res.body.includes('secret detail'));
  hasHeaders(res);
});
