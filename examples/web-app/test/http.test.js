'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { DatabaseSync } = require('node:sqlite');
const { startApp } = require('./helpers.js');

const has = (res, text) => assert.ok(res.body.includes(text), `missing "${text}" in\n${res.body}`);

test('AC1-AC3: empty list, add a class, refuse bad input', async (t) => {
  const app = await startApp(t);
  const empty = await app.get('/');
  has(empty, 'There are no classes yet. Add one below.');
  has(empty, 'action="/classes"');

  for (const [fields, message] of [
    [{ date: '', places: '8' }, 'Enter the class date.'],
    [{ date: '2027-02-30', places: '8' }, 'Enter a real date as YYYY-MM-DD.'],
    [{ date: '2027-02-28', places: '8' }, 'Choose today or a later date.'],
    [{ date: '2027-03-06', places: '' }, 'Enter a whole number of places from 1 to 100.'],
    [{ date: '2027-03-06', places: '0' }, 'Enter a whole number of places from 1 to 100.'],
    [{ date: '2027-03-06', places: 'abc' }, 'Enter a whole number of places from 1 to 100.'],
  ]) {
    const res = await app.post('/classes', fields);
    assert.strictEqual(res.status, 422);
    has(res, message);
  }
  has(await app.get('/'), 'There are no classes yet.');

  const added = await app.post('/classes', { date: '2027-03-06', places: '8' });
  assert.strictEqual(added.status, 303);
  assert.strictEqual(added.headers.location, '/?added=1');
  const home = await app.get(added.headers.location);
  has(home, 'Class added.');
  has(home, 'Saturday 6 March 2027 (class 1)');
  has(home, '8 of 8 places free');
});

test('AC4-AC6, AC9: book, join the waiting list, refuse bad input', async (t) => {
  const app = await startApp(t);
  const id = await app.addClass(1);
  for (const [fields, message] of [
    [{ name: '', email: 'a@b.co' }, 'Enter your name.'],
    [{ name: 'Ana', email: '' }, 'Enter your email address.'],
    [{ name: 'Ana', email: 'abc' }, 'Enter an email address like'],
  ]) {
    const res = await app.post(`/classes/${id}/bookings`, fields);
    assert.strictEqual(res.status, 422);
    has(res, message);
  }
  assert.deepStrictEqual(app.rows(), []);

  const ana = await app.post(`/classes/${id}/bookings`, { name: ' Ana ', email: 'ana@example.com' });
  assert.strictEqual(ana.headers.location, `/classes/${id}?booking=1`);
  const booked = await app.get(ana.headers.location);
  has(booked, 'Ana is booked.');
  has(booked, '0 of 1 places free');

  const ben = await app.post(`/classes/${id}/bookings`, { name: 'Ben', email: 'ben@example.com' });
  const waiting = await app.get(ben.headers.location);
  has(waiting, 'Ben is on the waiting list at position 1.');
  has(waiting, 'Booked (1)');

  for (const [email, message] of [
    ['ANA@example.com', 'already booked in this class'],
    ['ben@example.com', 'already on the waiting list for this class'],
  ]) {
    const res = await app.post(`/classes/${id}/bookings`, { name: 'Bea', email });
    assert.strictEqual(res.status, 409);
    has(res, message);
    has(res, 'value="Bea"');
  }
  assert.deepStrictEqual(app.states(), ['Ana:booked', 'Ben:waiting']);

  const other = await app.addClass(1);
  const solo = await app.book(other, 'Sol');
  has(await app.get((await app.cancel(solo)).headers.location), '1 of 1 places free');
});

test('AC7, R17: simultaneous requests are handled one at a time', async (t) => {
  const app = await startApp(t);
  const id = await app.addClass(1);
  const post = (name) => app.post(`/classes/${id}/bookings`, { name, email: `${name}@example.com` });
  const both = await Promise.all([post('Ana'), post('Ben')]);
  assert.deepStrictEqual(both.map((r) => r.status), [303, 303]);
  assert.deepStrictEqual(app.rows().map((r) => r.state).sort(), ['booked', 'waiting']);

  const twice = await Promise.all([post('Cal'), post('Cal')]);
  assert.deepStrictEqual(twice.map((r) => r.status).sort(), [303, 409]);

  const booked = app.rows().find((r) => r.state === 'booked').id;
  const cancels = await Promise.all([app.cancel(booked), app.cancel(booked)]);
  assert.deepStrictEqual(cancels.map((r) => r.status).sort(), [303, 409]);
  assert.deepStrictEqual(app.rows().map((r) => r.state).sort(), ['booked', 'cancelled', 'waiting']);
});

test('AC8, AC10, AC11: cancel, promote and repeat', async (t) => {
  const app = await startApp(t);
  const id = await app.addClass(1);
  const ana = await app.book(id, 'Ana');
  await app.book(id, 'Ben');
  const cal = await app.book(id, 'Cal');
  await app.book(id, 'Dee');

  const waitingCancel = await app.cancel(cal);
  assert.strictEqual(waitingCancel.headers.location, `/classes/${id}?cancelled=${cal}`);
  assert.deepStrictEqual(app.states(), ['Ana:booked', 'Ben:waiting', 'Cal:cancelled', 'Dee:waiting']);

  const res = await app.cancel(ana);
  assert.strictEqual(res.headers.location, `/classes/${id}?cancelled=${ana}&promoted=2`);
  has(await app.get(res.headers.location), 'Ben (ben@example.com) moved up from the waiting list');
  assert.deepStrictEqual(app.states(), ['Ana:cancelled', 'Ben:booked', 'Cal:cancelled', 'Dee:waiting']);

  const before = app.rows();
  const again = await app.cancel(ana);
  assert.strictEqual(again.status, 409);
  has(again, 'That booking is not there');
  assert.deepStrictEqual(app.rows(), before);

  // A query that does not fit the stored state shows nothing.
  const forged = await app.get(`/classes/${id}?cancelled=2&promoted=4`);
  assert.ok(!forged.body.includes('class="notice"'));
});

test('AC12: unknown class, booking and page are not found', async (t) => {
  const app = await startApp(t);
  for (const [res, heading] of [
    [await app.get('/classes/999999'), 'Class not found'],
    [await app.post('/classes/999999/bookings', { name: 'Ana', email: 'a@b.co' }), 'Class not found'],
    [await app.cancel(999999), 'Booking not found'],
    [await app.get('/classes/abc'), 'Page not found'],
    [await app.get('/classes/01'), 'Page not found'],
    [await app.get('/classes/1234567890123456'), 'Page not found'],
    [await app.get('//'), 'Page not found'],
  ]) {
    assert.strictEqual(res.status, 404);
    has(res, `<h1>${heading}</h1>`);
  }
  assert.strictEqual((await app.get('/')).status, 200);
});

test('R6: a past class refuses booking and cancelling over HTTP', async (t) => {
  const app = await startApp(t);
  const id = await app.addClass(1);
  const ana = await app.book(id, 'Ana');
  app.clock.today = '2027-03-02';
  for (const res of [await app.post(`/classes/${id}/bookings`, {}), await app.cancel(ana)]) {
    assert.strictEqual(res.status, 409);
    has(res, 'This class has passed');
  }
  has(await app.get(`/classes/${id}`), 'Bookings can no longer be changed.');
  assert.deepStrictEqual(app.states(), ['Ana:booked']);
});

test('AC16: a locked database shows an error and changes nothing', async (t) => {
  const app = await startApp(t);
  t.mock.method(console, 'error', () => {});
  const id = await app.addClass(1);
  const ana = await app.book(id, 'Ana');
  await app.book(id, 'Ben');
  const before = app.rows();

  const other = new DatabaseSync(app.file);
  t.after(() => other.close());
  for (const lock of ['IMMEDIATE', 'EXCLUSIVE']) {
    other.exec(`BEGIN ${lock}`);
    for (const res of [
      await app.post(`/classes/${id}/bookings`, { name: 'Cal', email: 'cal@example.com' }),
      await app.cancel(ana),
      await app.post('/classes', { date: '2027-03-06', places: '8' }),
    ]) {
      assert.strictEqual(res.status, 503);
      has(res, 'Nothing was changed.');
    }
    other.exec('ROLLBACK');
    assert.deepStrictEqual(app.rows(), before);
  }

  // A reader blocks the COMMIT itself.
  other.exec('BEGIN; SELECT count(*) FROM bookings');
  assert.strictEqual((await app.cancel(ana)).status, 503);
  other.exec('ROLLBACK');
  assert.deepStrictEqual(app.rows(), before);
  assert.strictEqual((await app.cancel(ana)).status, 303);
});

test('AC16: a failure between cancel and promotion leaves both unchanged', async (t) => {
  const app = await startApp(t);
  t.mock.method(console, 'error', () => {});
  const id = await app.addClass(1);
  const ana = await app.book(id, 'Ana');
  await app.book(id, 'Ben');
  app.db.exec(`CREATE TRIGGER fail_promotion BEFORE UPDATE ON bookings WHEN NEW.state = 'booked'
    BEGIN SELECT RAISE(ABORT, 'test failure'); END`);
  assert.strictEqual((await app.cancel(ana)).status, 503);
  assert.deepStrictEqual(app.states(), ['Ana:booked', 'Ben:waiting']);
  app.db.exec('DROP TRIGGER fail_promotion');
  assert.strictEqual((await app.cancel(ana)).status, 303);
});

test('AC18: a script in a name is shown as text', async (t) => {
  const app = await startApp(t);
  const id = await app.addClass(1);
  const res = await app.post(`/classes/${id}/bookings`,
    { name: '<script>alert(1)</script>', email: 'x@example.com' });
  const page = await app.get(res.headers.location);
  has(page, '&lt;script&gt;alert(1)&lt;/script&gt;');
  assert.ok(!page.body.includes('<script'));
});
