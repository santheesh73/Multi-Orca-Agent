'use strict';

// QA: black-box checks against `node src/server.js` (what `npm start` runs).

const test = require('node:test');
const assert = require('node:assert');
const net = require('node:net');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { DatabaseSync } = require('node:sqlite');
const { tempDir, send, postForm } = require('./helpers.js');

const freePort = () => new Promise((resolve) => {
  const server = net.createServer().listen(0, '127.0.0.1', () => {
    const { port } = server.address();
    server.close(() => resolve(port));
  });
});

async function start(t) {
  const file = path.join(tempDir(t), 'studio.db');
  const port = await freePort();
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'src', 'server.js')], {
    env: { ...process.env, PORT: String(port), DB_FILE: file },
  });
  t.after(() => child.kill());
  await new Promise((resolve, reject) => {
    child.stdout.on('data', resolve);
    child.once('exit', (code) => reject(new Error(`server exited ${code}`)));
  });
  const db = new DatabaseSync(file);
  t.after(() => db.close());
  return {
    db,
    post: (url, fields) => postForm(port, url, fields),
    get: (url) => send(port, 'GET', url),
    states: () => db.prepare('SELECT state FROM bookings ORDER BY id').all().map((r) => r.state),
  };
}

const person = (i) => ({ name: `P${i}`, email: `p${i}@example.com` });
const tomorrow = '2999-01-01';

test('AC7: twenty bookings at once for one place give one booked', async (t) => {
  const app = await start(t);
  await app.post('/classes', { date: tomorrow, places: '1' });
  const results = await Promise.all(Array.from({ length: 20 }, (_, i) => app.post('/classes/1/bookings', person(i))));
  assert.ok(results.every((r) => r.status === 303));
  assert.deepStrictEqual(app.states(), ['booked', ...Array(19).fill('waiting')]);
});

// An open read lets the app write but makes its COMMIT fail; a write lock makes
// its BEGIN fail.
for (const [kind, lock] of [['read lock (COMMIT fails)', 'BEGIN; SELECT * FROM bookings'],
  ['exclusive lock', 'BEGIN EXCLUSIVE']]) {
  test(`AC16: ${kind} gives 503 and no partial change`, async (t) => {
    const app = await start(t);
    await app.post('/classes', { date: tomorrow, places: '1' });
    await app.post('/classes/1/bookings', person(1));
    await app.post('/classes/1/bookings', person(2));
    app.db.exec(lock);
    if (lock.includes('SELECT')) app.db.prepare('SELECT * FROM bookings').all();
    const cancel = await app.post('/bookings/1/cancel');
    const book = await app.post('/classes/1/bookings', person(3));
    app.db.exec('ROLLBACK');
    assert.strictEqual(cancel.status, 503);
    assert.strictEqual(book.status, 503);
    assert.deepStrictEqual(app.states(), ['booked', 'waiting']);
    assert.strictEqual((await app.post('/bookings/1/cancel')).status, 303);
    assert.deepStrictEqual(app.states(), ['cancelled', 'booked']);
  });
}

test('R6, AC12: a stored past class is frozen; bad addresses do not stop the app', async (t) => {
  const app = await start(t);
  app.db.exec(`INSERT INTO classes (date, places) VALUES ('2000-01-01', 1);
    INSERT INTO bookings (class_id, name, email, state) VALUES (1, 'A', 'a@b.co', 'booked'), (1, 'B', 'b@b.co', 'waiting')`);
  assert.strictEqual((await app.post('/classes/1/bookings', person(1))).status, 409);
  assert.strictEqual((await app.post('/bookings/1/cancel')).status, 409);
  assert.deepStrictEqual(app.states(), ['booked', 'waiting']);
  for (const url of ['/classes/0', '/classes/abc', '/classes/99999999999999999999', '/classes/%', '//', '/../etc/passwd']) {
    assert.strictEqual((await app.get(url)).status, 404, url);
  }
  assert.strictEqual((await app.get('/')).status, 200);
});
