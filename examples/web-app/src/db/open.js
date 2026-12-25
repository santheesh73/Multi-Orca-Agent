'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const SCHEMA = path.join(__dirname, 'schema.sql');

// Opens (or creates) the database file, sets the pragmas and applies the schema.
// Throws if the file cannot be used; the handle is closed first.
function openDb(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  try {
    db.exec('PRAGMA busy_timeout = 1000; PRAGMA foreign_keys = ON');
    // One transaction: the schema is applied completely or not at all.
    db.exec(`BEGIN IMMEDIATE; ${fs.readFileSync(SCHEMA, 'utf8')}; COMMIT`);
  } catch (err) {
    db.close(); // also rolls back an open transaction
    throw err;
  }
  return db;
}

module.exports = { openDb };
