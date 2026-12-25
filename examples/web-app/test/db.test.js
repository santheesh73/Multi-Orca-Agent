'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { openDb } = require('../src/db/open.js');

function tempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-db-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function fresh(t) {
  const db = openDb(path.join(tempDir(t), 'studio.db'));
  t.after(() => db.close());
  db.exec("INSERT INTO classes (date, places) VALUES ('2027-03-01', 1), ('2027-03-01', 100)");
  return db;
}

const addClass = (db, date, places) =>
  db.prepare('INSERT INTO classes (date, places) VALUES (?, ?)').run(date, places);

const book = (db, classId, name, email, state) =>
  db.prepare('INSERT INTO bookings (class_id, name, email, state) VALUES (?, ?, ?, ?)')
    .run(classId, name, email, state).lastInsertRowid;

const all = (db) => ({
  classes: db.prepare('SELECT * FROM classes ORDER BY id').all(),
  bookings: db.prepare('SELECT * FROM bookings ORDER BY id').all(),
});

test('openDb creates the parent directory and sets the pragmas', (t) => {
  const file = path.join(tempDir(t), 'a', 'b', 'studio.db');
  const db = openDb(file);
  t.after(() => db.close());
  assert.ok(fs.existsSync(file));
  assert.strictEqual(db.prepare('PRAGMA foreign_keys').get().foreign_keys, 1);
  assert.strictEqual(db.prepare('PRAGMA busy_timeout').get().timeout, 1000);
});

test('the schema refuses bad classes', (t) => {
  const db = fresh(t);
  for (const [date, places] of [
    [null, 1], ['', 1], ['2027-02-29', 1], ['28/02/2027', 1], ['2027-03-01 10:00', 1],
    ['2027-03-01', null], ['2027-03-01', 0], ['2027-03-01', 101], ['2027-03-01', 2.5],
    ['2027-03-01', 'abc'],
  ]) {
    assert.throws(() => addClass(db, date, places), /constraint failed/, `${date}, ${places}`);
  }
  assert.strictEqual(all(db).classes.length, 2);
});

test('the schema refuses bad bookings', (t) => {
  const db = fresh(t);
  for (const row of [
    [999, 'Ana', 'ana@example.com', 'booked'],
    [null, 'Ana', 'ana@example.com', 'booked'],
    [1, null, 'ana@example.com', 'booked'],
    [1, '', 'ana@example.com', 'booked'],
    [1, 'a'.repeat(101), 'ana@example.com', 'booked'],
    [1, 'Ana', null, 'booked'],
    [1, 'Ana', '', 'booked'],
    [1, 'Ana', 'a'.repeat(255), 'booked'],
    [1, 'Ana', 'ana@example.com', null],
    [1, 'Ana', 'ana@example.com', 'maybe'],
  ]) {
    assert.throws(() => book(db, ...row), /constraint failed/, String(row));
  }
  assert.strictEqual(all(db).bookings.length, 0);
});

test('a class with bookings cannot be deleted', (t) => {
  const db = fresh(t);
  book(db, 1, 'Ana', 'ana@example.com', 'booked');
  assert.throws(() => db.exec('DELETE FROM classes WHERE id = 1'), /FOREIGN KEY/);
});

test('one active booking per email and class, ignoring case (R9)', (t) => {
  const db = fresh(t);
  const first = book(db, 1, 'Ana', 'Ana@Example.com', 'booked');
  for (const state of ['booked', 'waiting']) {
    assert.throws(() => book(db, 1, 'Bea', 'ana@example.com', state), /UNIQUE/);
  }
  book(db, 2, 'Ana', 'ana@example.com', 'booked'); // another class (R10)
  book(db, 1, 'Ana', 'ana+2@example.com', 'waiting');
  book(db, 1, 'Old', 'ana@example.com', 'cancelled');

  // After cancelling, the same email may book again (R16).
  db.prepare("UPDATE bookings SET state = 'cancelled' WHERE id = ?").run(first);
  book(db, 1, 'Ana', 'ana@example.com', 'waiting');
  assert.throws(
    () => db.prepare("UPDATE bookings SET state = 'booked' WHERE id = ?").run(first),
    /UNIQUE/,
  );
});

test('reopening keeps classes, bookings and the waiting list (AC13)', (t) => {
  const file = path.join(tempDir(t), 'studio.db');
  let db = openDb(file);
  addClass(db, '2027-03-01', 1);
  book(db, 1, 'Ana', 'ana@example.com', 'booked');        // AC4
  book(db, 1, 'Ben', 'ben@example.com', 'waiting');       // AC5
  book(db, 1, 'Cal', 'cal@example.com', 'waiting');
  db.exec("UPDATE bookings SET state = 'cancelled' WHERE id = 1");
  db.exec("UPDATE bookings SET state = 'booked' WHERE id = 2"); // AC8
  const before = all(db);
  db.close();

  db = openDb(file);
  t.after(() => db.close());
  assert.deepStrictEqual(all(db), before);
  assert.deepStrictEqual(before.bookings.map((b) => b.state), ['cancelled', 'booked', 'waiting']);
  // Ids carry on, so the waiting list order survives a restart (R12).
  assert.strictEqual(book(db, 1, 'Dee', 'dee@example.com', 'waiting'), 4);
});

test('openDb throws for a directory (AC15)', (t) => {
  assert.throws(() => openDb(tempDir(t)), /unable to open/);
});

test('openDb throws for a non-SQLite file and leaves it unchanged (AC15)', (t) => {
  const file = path.join(tempDir(t), 'notes.txt');
  const text = 'not a database\n'.repeat(20);
  fs.writeFileSync(file, text);
  assert.throws(() => openDb(file), /not a database/);
  assert.strictEqual(fs.readFileSync(file, 'utf8'), text);
});

test('openDb throws when the database stays locked (AC15)', (t) => {
  const file = path.join(tempDir(t), 'studio.db');
  openDb(file).close();
  const other = new DatabaseSync(file);
  t.after(() => other.close());
  other.exec('BEGIN EXCLUSIVE');
  assert.throws(() => openDb(file), /locked/);
});
