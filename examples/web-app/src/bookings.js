'use strict';

// Reads and writes for classes and bookings (R4-R6, R9-R18). `today` is passed in.

const { validateClass, validateBooking } = require('./validate.js');

// R17: a change happens completely or not at all. `work` must be synchronous.
// A result with `refused` set has written nothing and is rolled back.
function transaction(db, work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec(result.refused ? 'ROLLBACK' : 'COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // SQLite had already rolled back; report the first error.
    }
    throw err;
  }
}

const CLASS_SELECT = `SELECT c.id, c.date, c.places,
  c.places - (SELECT count(*) FROM bookings b WHERE b.class_id = c.id AND b.state = 'booked') AS free
  FROM classes c`;

const toClass = (row, today) => ({ ...row, past: row.date < today });

function listClasses(db, today) {
  return db.prepare(`${CLASS_SELECT} ORDER BY c.date, c.id`).all().map((row) => toClass(row, today));
}

function findClass(db, id, today) {
  const row = db.prepare(`${CLASS_SELECT} WHERE c.id = ?`).get(id);
  return row ? toClass(row, today) : null;
}

// Active bookings of one class; waiting positions are ranks by id (R12).
function classBookings(db, classId) {
  const inState = db.prepare(
    'SELECT id, name, email, state FROM bookings WHERE class_id = ? AND state = ? ORDER BY id');
  return {
    booked: inState.all(classId, 'booked').map((b) => ({ ...b, position: null })),
    waiting: inState.all(classId, 'waiting').map((b, i) => ({ ...b, position: i + 1 })),
  };
}

// One booking of one class in any state, or null.
function findBooking(db, classId, id) {
  const row = db.prepare(
    'SELECT id, name, email, state FROM bookings WHERE id = ? AND class_id = ?').get(id, classId);
  if (!row) return null;
  let position = null;
  if (row.state === 'waiting') {
    position = db.prepare(
      "SELECT count(*) AS n FROM bookings WHERE class_id = ? AND state = 'waiting' AND id <= ?")
      .get(classId, id).n;
  }
  return { ...row, position };
}

function addClass(db, input, today) {
  const { values, errors } = validateClass(input, today);
  if (Object.keys(errors).length > 0) return { refused: 'invalid', errors };
  return transaction(db, () => {
    const { lastInsertRowid } = db.prepare('INSERT INTO classes (date, places) VALUES (?, ?)')
      .run(values.date, Number(values.places));
    return { id: Number(lastInsertRowid) };
  });
}

// Refusals in the order of the contract: not-found, passed, invalid, duplicate.
function book(db, classId, input, today) {
  return transaction(db, () => {
    const cls = findClass(db, classId, today);
    if (!cls) return { refused: 'not-found' };
    if (cls.past) return { refused: 'passed' };
    const { values, errors } = validateBooking(input);
    if (Object.keys(errors).length > 0) return { refused: 'invalid', errors };
    const existing = db.prepare(`SELECT state FROM bookings
      WHERE class_id = ? AND lower(email) = lower(?) AND state IN ('booked', 'waiting')`)
      .get(classId, values.email);
    if (existing) return { refused: 'duplicate', state: existing.state };
    const { lastInsertRowid } = db
      .prepare('INSERT INTO bookings (class_id, name, email, state) VALUES (?, ?, ?, ?)')
      .run(classId, values.name, values.email, cls.free > 0 ? 'booked' : 'waiting');
    return { id: Number(lastInsertRowid) };
  });
}

// Cancel and promotion are one transaction (R13, AC16).
function cancel(db, bookingId, today) {
  return transaction(db, () => {
    const booking = db.prepare(`SELECT b.class_id AS classId, b.state, c.date
      FROM bookings b JOIN classes c ON c.id = b.class_id WHERE b.id = ?`).get(bookingId);
    if (!booking) return { refused: 'not-found' };
    if (booking.state === 'cancelled') return { refused: 'cancelled' };
    if (booking.date < today) return { refused: 'passed' };
    db.prepare("UPDATE bookings SET state = 'cancelled' WHERE id = ?").run(bookingId);
    let promotedId = null;
    if (booking.state === 'booked') {
      const next = db.prepare(
        "SELECT id FROM bookings WHERE class_id = ? AND state = 'waiting' ORDER BY id LIMIT 1")
        .get(booking.classId);
      if (next) {
        db.prepare("UPDATE bookings SET state = 'booked' WHERE id = ?").run(next.id);
        promotedId = next.id;
      }
    }
    return { classId: booking.classId, promotedId };
  });
}

module.exports = { listClasses, findClass, classBookings, findBooking, addClass, book, cancel };
