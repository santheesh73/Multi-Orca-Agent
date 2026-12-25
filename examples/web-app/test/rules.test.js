'use strict';

const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { localToday, validateClass, validateBooking } = require('../src/validate.js');
const bookings = require('../src/bookings.js');
const { openDb } = require('../src/db/open.js');
const { TODAY, tempDir } = require('./helpers.js');

function fresh(t) {
  const db = openDb(path.join(tempDir(t), 'studio.db'));
  t.after(() => db.close());
  return db;
}

const addClass = (db, places, date = TODAY) => bookings.addClass(db, { date, places: String(places) }, TODAY).id;
const book = (db, id, name, email = `${name.toLowerCase()}@example.com`, today = TODAY) =>
  bookings.book(db, id, { name, email }, today);
const names = (list) => list.map((b) => b.name);

test('localToday uses the local date', () => {
  assert.strictEqual(localToday(new Date(2027, 0, 5, 23, 59)), '2027-01-05');
  assert.strictEqual(localToday(new Date(2027, 0, 5, 0, 1)), '2027-01-05');
});

test('R1-R3: class date and places', () => {
  const fields = (date, places) => Object.keys(validateClass({ date, places }, TODAY).errors);
  for (const places of ['1', '100', ' 8 ']) assert.deepStrictEqual(fields(TODAY, places), [], places);
  for (const places of ['', '0', '101', '-1', '2.5', '1e1', 'abc']) {
    assert.deepStrictEqual(fields(TODAY, places), ['places'], places);
  }
  for (const date of ['9999-12-31', '2028-02-29']) assert.deepStrictEqual(fields(date, '1'), [], date);
  for (const date of ['', '2027-02-29', '2027-04-31', '2027-13-01', '28/02/2027', '2027-02-28']) {
    assert.deepStrictEqual(fields(date, '1'), ['date'], date); // the last one is before today
  }
});

test('R7, R8: name and email limits', () => {
  const fields = (name, email) => Object.keys(validateBooking({ name, email }).errors);
  const long = (b) => `${'a'.repeat(64)}@${'b'.repeat(b)}.com`;
  for (const name of ['é'.repeat(100), '😀'.repeat(100), '<script>alert(1)</script>']) {
    assert.deepStrictEqual(fields(name, 'a@b.co'), [], name);
  }
  for (const name of ['a'.repeat(101), '   ', 'An\ta', 'An\u0000a', 'An\u0085a']) {
    assert.deepStrictEqual(fields(name, 'a@b.co'), ['name'], JSON.stringify(name));
  }
  for (const email of ['a@b.co', 'ana+pot@example.com', long(185)]) {
    assert.deepStrictEqual(fields('Ana', email), [], email);
  }
  for (const email of ['', 'abc', 'a@b', 'a@@b.co', 'a b@c.co', 'a@b..co', 'josé@example.com',
    `${'a'.repeat(65)}@b.co`, '@b.co', long(186)]) {
    assert.deepStrictEqual(fields('Ana', email), ['email'], email);
  }
});

test('R9-R14, R16: waiting list order, promotion, duplicates and rebooking', (t) => {
  const db = fresh(t);
  const id = addClass(db, 1);
  const ana = book(db, id, 'Ana', 'Ana@Example.com').id;
  book(db, id, 'Ben');
  const cal = book(db, id, 'Cal').id;
  book(db, id, 'Dee');
  assert.deepStrictEqual(book(db, id, 'Bea', ' ana@example.com '), { refused: 'duplicate', state: 'booked' });
  assert.deepStrictEqual(book(db, id, 'Bea', 'BEN@example.com'), { refused: 'duplicate', state: 'waiting' });
  assert.deepStrictEqual(names(bookings.classBookings(db, id).waiting), ['Ben', 'Cal', 'Dee']);

  bookings.cancel(db, cal, TODAY); // a waiting booking
  assert.deepStrictEqual(bookings.classBookings(db, id).waiting.map((b) => [b.name, b.position]),
    [['Ben', 1], ['Dee', 2]]);
  const result = bookings.cancel(db, ana, TODAY);
  assert.strictEqual(result.classId, id);
  assert.deepStrictEqual(names(bookings.classBookings(db, id).booked), ['Ben']);
  assert.strictEqual(bookings.findBooking(db, id, result.promotedId).name, 'Ben');

  book(db, id, 'Ana', 'ana@example.com');
  assert.deepStrictEqual(names(bookings.classBookings(db, id).waiting), ['Dee', 'Ana']);
  assert.deepStrictEqual(bookings.cancel(db, ana, TODAY), { refused: 'cancelled' });
  assert.strictEqual(bookings.findClass(db, id, TODAY).free, 0);
});

test('R5, R6, R18: class day is open, past is frozen, unknown is not found', (t) => {
  const db = fresh(t);
  const id = addClass(db, 1);
  const ana = book(db, id, 'Ana').id;
  const ben = book(db, id, 'Ben').id;
  const tomorrow = '2027-03-02';
  assert.deepStrictEqual(book(db, id, 'Cal', 'cal@example.com', tomorrow), { refused: 'passed' });
  assert.deepStrictEqual(bookings.cancel(db, ana, tomorrow), { refused: 'passed' });
  assert.deepStrictEqual(bookings.cancel(db, ben, tomorrow), { refused: 'passed' });
  assert.deepStrictEqual(names(bookings.classBookings(db, id).waiting), ['Ben']);
  assert.strictEqual(bookings.cancel(db, ana, TODAY).promotedId, ben);
  assert.deepStrictEqual(bookings.cancel(db, ana, tomorrow), { refused: 'cancelled' });
  assert.deepStrictEqual(book(db, 999999, 'Cal'), { refused: 'not-found' });
  assert.deepStrictEqual(bookings.cancel(db, 999999, TODAY), { refused: 'not-found' });
});

test('R4: classes are listed by date, then order added', (t) => {
  const db = fresh(t);
  const later = addClass(db, 8, '2027-04-01');
  const first = addClass(db, 8);
  const second = addClass(db, 8);
  assert.deepStrictEqual(bookings.listClasses(db, TODAY).map((c) => c.id), [first, second, later]);
});
