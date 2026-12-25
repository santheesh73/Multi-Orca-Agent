'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../src/app.js');
const { openDb } = require('../src/db/open.js');

const TODAY = '2027-03-01';

function tempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

// http.request, because fetch cannot set Host.
function send(port, method, url, { headers = {}, body, setHost = true } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: url, headers, setHost, agent: false }, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { text += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: text }));
    });
    req.on('error', reject);
    req.end(body);
  });
}

// The headers a browser sends with one of the app's own forms.
const formHeaders = (port) => ({
  Origin: `http://127.0.0.1:${port}`,
  'Content-Type': 'application/x-www-form-urlencoded',
});

const postForm = (port, url, fields = {}) =>
  send(port, 'POST', url, { headers: formHeaders(port), body: new URLSearchParams(fields).toString() });

// The app on a free port with a temporary database and a settable clock.
async function startApp(t) {
  const file = path.join(tempDir(t), 'studio.db');
  const db = openDb(file);
  const clock = { today: TODAY };
  const server = createApp({ db, today: () => clock.today });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
    db.close();
  });
  const { port } = server.address();

  const app = {
    db,
    file,
    clock,
    port,
    send: (method, url, options) => send(port, method, url, options),
    get: (url) => send(port, 'GET', url),
    post: (url, fields) => postForm(port, url, fields),
    async addClass(places, date = TODAY) {
      const res = await app.post('/classes', { date, places });
      assert.strictEqual(res.status, 303);
      return Number(new URL(res.headers.location, 'http://x').searchParams.get('added'));
    },
    async book(classId, name, email = `${name.toLowerCase()}@example.com`) {
      const res = await app.post(`/classes/${classId}/bookings`, { name, email });
      assert.strictEqual(res.status, 303);
      return Number(new URL(res.headers.location, 'http://x').searchParams.get('booking'));
    },
    cancel: (bookingId) => app.post(`/bookings/${bookingId}/cancel`),
    rows: () => db.prepare('SELECT id, class_id, name, email, state FROM bookings ORDER BY id')
      .all().map((row) => ({ ...row })),
    states: () => app.rows().map((row) => `${row.name}:${row.state}`),
  };
  return app;
}

module.exports = { TODAY, tempDir, send, postForm, formHeaders, startApp };
