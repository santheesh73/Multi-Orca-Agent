'use strict';

const path = require('node:path');
const { createApp } = require('./app.js');
const { openDb } = require('./db/open.js');

const HOST = '127.0.0.1'; // fixed: this computer only (AC14)

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

function main() {
  const text = process.env.PORT || '3000';
  const port = Number(text);
  if (!/^\d+$/.test(text) || port < 1 || port > 65535) {
    return fail(`PORT must be a number from 1 to 65535, not "${text}"`);
  }

  const file = process.env.DB_FILE || path.join(__dirname, '..', 'data', 'studio.db');
  let db;
  try {
    db = openDb(file);
  } catch (err) {
    return fail(`Cannot open database ${file}: ${err.message}`);
  }

  const server = createApp({ db });
  server.once('error', (err) => {
    db.close();
    fail(err.code === 'EADDRINUSE' ? `Port ${port} is already in use` : err.message);
  });
  server.listen(port, HOST, () => console.log(`Listening on http://${HOST}:${port}`));
}

main();
