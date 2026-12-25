'use strict';

// QA: the examples in .team/docs/rules.md, sent over HTTP to the app.

const test = require('node:test');
const assert = require('node:assert');
const { startApp, TODAY } = require('./helpers.js'); // TODAY is 2027-03-01

const count = (app, table) => app.db.prepare(`SELECT count(*) AS n FROM ${table}`).get().n;

test('R1-R3 examples: class date and places', async (t) => {
  const app = await startApp(t);
  const add = async (date, places) => (await app.post('/classes', { date, places })).status;
  for (const [date, places] of [['2028-02-29', '1'], [TODAY, '100'], ['9999-12-31', '8'], [' 2027-03-08 ', ' 8 ']]) {
    assert.strictEqual(await add(date, places), 303, `${date} ${places}`);
  }
  for (const date of ['2027-02-28', '2029-02-29', '28/02/2028', '', '10000-01-01']) {
    assert.strictEqual(await add(date, '8'), 422, `date ${date}`);
  }
  for (const places of ['', '0', '101', '-1', '2.5', '1e1', 'abc']) {
    assert.strictEqual(await add(TODAY, places), 422, `places ${places}`);
  }
  assert.strictEqual(count(app, 'classes'), 4);
});

test('R7, R8 examples: name and email limits', async (t) => {
  const app = await startApp(t);
  const id = await app.addClass('100');
  const book = async (name, email) => (await app.post(`/classes/${id}/bookings`, { name, email })).status;
  const domain = (n) => `${'a'.repeat(64)}@${'b'.repeat(n)}.com`;
  const accepted = [
    ['é'.repeat(100), 'a@b.co'], ['😀'.repeat(100), 'ana+pot@example.com'],
    ['<script>alert(1)</script>', 'x@example.com'], ['Long', domain(185)],
  ];
  for (const [name, email] of accepted) assert.strictEqual(await book(name, email), 303, email);
  for (const name of ['a'.repeat(101), '   ', 'An\ta', 'An\u0000a', 'An\u0085a']) {
    assert.strictEqual(await book(name, 'n@example.com'), 422, JSON.stringify(name));
  }
  for (const email of ['abc', 'a@b', 'a@@b.co', 'a b@c.co', 'a@b..co', 'josé@example.com',
    domain(186), `${'a'.repeat(65)}@b.co`]) {
    assert.strictEqual(await book('Ana', email), 422, email);
  }
  assert.strictEqual(count(app, 'bookings'), accepted.length);
});

test('R4, R9-R16 examples: duplicates, order, cancel and rebook', async (t) => {
  const app = await startApp(t);
  const first = await app.addClass('1', '2027-03-08');
  const second = await app.addClass('1', '2027-03-08');
  assert.notStrictEqual(first, second);

  const ana = await app.book(first, 'Ana', 'Ana@Example.com');
  const again = await app.post(`/classes/${first}/bookings`, { name: 'Bea', email: ' ana@example.com ' });
  assert.strictEqual(again.status, 409);
  await app.book(second, 'Ana', 'ana@example.com'); // R10: another class
  const ben = await app.book(first, 'Ben');
  const cal = await app.book(first, 'Cal');
  await app.book(first, 'Dee');
  await app.book(first, 'Ana', 'ana+2@example.com');

  await app.cancel(cal); // R14
  const waiting = () => app.db.prepare(
    "SELECT name FROM bookings WHERE class_id = ? AND state = 'waiting' ORDER BY id").all(first).map((r) => r.name);
  assert.deepStrictEqual(waiting(), ['Ben', 'Dee', 'Ana']);

  await app.cancel(ana); // R13
  assert.deepStrictEqual(waiting(), ['Dee', 'Ana']);
  const rebooked = await app.book(first, 'Ana', 'ana@example.com'); // R16
  assert.strictEqual((await app.cancel(ana)).status, 409); // R15
  assert.deepStrictEqual(waiting(), ['Dee', 'Ana', 'Ana']);
  assert.ok(rebooked > ana);

  await app.cancel(ben); // R15: Ben was promoted, so his place passes on
  assert.deepStrictEqual(waiting(), ['Ana', 'Ana']);
});

test('R5, R6, R18 examples: class day, past class, unknown ids', async (t) => {
  const app = await startApp(t);
  const id = await app.addClass('1');
  const own = await app.book(id, 'Own');
  assert.strictEqual((await app.cancel(own)).status, 303);
  const ana = await app.book(id, 'Ana');
  const ben = await app.book(id, 'Ben');
  app.clock.today = '2027-03-02';
  const late = await app.post(`/classes/${id}/bookings`, { name: 'Cal', email: 'cal@example.com' });
  assert.strictEqual(late.status, 409);
  assert.strictEqual((await app.cancel(ana)).status, 409);
  assert.strictEqual((await app.cancel(ben)).status, 409);
  assert.deepStrictEqual(app.states(), ['Own:cancelled', 'Ana:booked', 'Ben:waiting']);
  assert.match((await app.get(`/classes/${id}`)).body, /This class has passed/);
  for (const url of ['/classes/999999/bookings', '/bookings/999999/cancel']) {
    assert.strictEqual((await app.post(url, { name: 'A', email: 'a@b.co' })).status, 404, url);
  }
});
