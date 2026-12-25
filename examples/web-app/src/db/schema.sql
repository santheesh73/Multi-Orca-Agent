-- Applied by openDb at every start, so every statement must be safe to repeat.
CREATE TABLE IF NOT EXISTS classes (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,  -- the class number shown (R4)
  date   TEXT    NOT NULL CHECK (date IS date(date, '+0 days')),  -- real 'YYYY-MM-DD' (R1)
  places INTEGER NOT NULL CHECK (typeof(places) = 'integer' AND places BETWEEN 1 AND 100)  -- R3
);

CREATE TABLE IF NOT EXISTS bookings (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,  -- also the waiting list order (R12)
  class_id INTEGER NOT NULL REFERENCES classes(id),
  name     TEXT    NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
  email    TEXT    NOT NULL CHECK (length(email) BETWEEN 1 AND 254),
  state    TEXT    NOT NULL CHECK (state IN ('booked', 'waiting', 'cancelled'))
);

-- R9: one active booking per email and class. lower() is ASCII only, as are emails (R8).
CREATE UNIQUE INDEX IF NOT EXISTS bookings_active_email
  ON bookings (class_id, lower(email)) WHERE state IN ('booked', 'waiting');

CREATE INDEX IF NOT EXISTS bookings_class_state ON bookings (class_id, state, id);
