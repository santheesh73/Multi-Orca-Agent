---
task: T6
role: database-administrator
status: done
next: T7
---

## files_changed
- src/db/schema.sql
- src/db/open.js
- test/db.test.js
- .team/handoffs/T6-database-administrator.md

## evidence
- `node --test test/db.test.js` (Node v22.24.0, no package.json, no install) -> exit 0
  > # tests 9
  > # pass 9
  > # fail 0
  - AC13: "reopening keeps classes, bookings and the waiting list"
  - AC15 (openDb part): throws for a directory, a non-SQLite file (left unchanged) and a locked database
  - AC17 (this file's part): passes with no install; covers the stored states for AC4, AC5, AC8. The `npm test` and dependency check belong to T8
  - Data rules: rows breaking each CHECK, NOT NULL, foreign key and the unique index (R9) were refused
- Starting point: no schema, no database, no rows (`src/` did not exist). `user_version` 0.
- Forward, back, forward with a throwaway script on made-up data in a temp directory (classes, bookings):
  > forward 0, 0 -> filled 200, 6000 -> openDb again on a copy 200, 6000
  > back (`DROP TABLE bookings; DROP TABLE classes`) -> no tables or indexes
  > forward again 0, 0 -> refilled 200, 6000; `PRAGMA integrity_check` = ok
  - The way back deletes every row. It is only for an empty or copied database; back up the file first.
- Query plans on that data, after (there is no "before"; no queries are written yet):
  > first waiting / booked count: SEARCH USING COVERING INDEX bookings_class_state (class_id=? AND state=?)
  > duplicate email (`lower(email)`, `state IN ('booked','waiting')`): SEARCH USING INDEX bookings_active_email
  > class list by date, id: SCAN classes; TEMP B-TREE (no index in the design; the table is small)
  - Write cost: each booking insert or state change also updates up to two indexes.
- Beyond the data model in architecture.md, the schema adds CHECKs: real `YYYY-MM-DD` date, integer places, name 1-100 characters, email 1-254. The app must still validate first; a CHECK failure is a SQLite error.

## open_issues
- minor: a `DB_FILE` that is an existing 1-byte file is not refused; SQLite treats it as empty and overwrites it (seen with a 1-byte file; 2, 6 and 122 bytes were refused and unchanged). src/db/open.js:14.
- minor: `CREATE ... IF NOT EXISTS` does not check the shape of existing tables, and there is no schema version. A later schema change needs a migration.
- minor: for T8, the duplicate query must use `lower(email)` and `state IN ('booked','waiting')` to use the unique index.
