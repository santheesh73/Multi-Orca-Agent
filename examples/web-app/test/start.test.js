'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { tempDir, send, postForm } = require('./helpers.js');

const ROOT = path.join(__dirname, '..');

function listen(port = 0) {
  return new Promise((resolve) => {
    const server = net.createServer().listen(port, '127.0.0.1', () => resolve(server));
  });
}

async function freePort() {
  const server = await listen();
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}

// `npm start` in its own process group, so that stop() also ends the server.
function npmStart(t, env) {
  const child = spawn('npm', ['start'], { cwd: ROOT, env: { ...process.env, ...env }, detached: true });
  let out = '';
  let err = '';
  child.stdout.on('data', (chunk) => { out += chunk; });
  child.stderr.on('data', (chunk) => { err += chunk; });
  const exited = new Promise((resolve) => child.on('close', (code) => resolve({ code, err })));
  const stop = async () => {
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch {
      // already gone
    }
    await exited;
  };
  t.after(stop);
  const ready = new Promise((resolve, reject) => {
    child.stdout.on('data', () => { if (out.includes('Listening on')) resolve(); });
    exited.then(({ code }) => reject(new Error(`exited ${code}: ${err}`)));
  });
  ready.catch(() => {}); // the failure tests only wait for the exit
  return { ready, exited, stop };
}

const connects = (host, port) => new Promise((resolve) => {
  const socket = net.connect({ host, port, timeout: 1000 });
  const done = (result) => { socket.destroy(); resolve(result); };
  socket.on('connect', () => done(true));
  socket.on('error', () => done(false));
  socket.on('timeout', () => done(false));
});

test('AC13, AC14: npm start serves PORT on this computer only and keeps data', async (t) => {
  const port = await freePort();
  const env = { PORT: String(port), DB_FILE: path.join(tempDir(t), 'studio.db') };
  const first = npmStart(t, env);
  await first.ready;

  const outside = Object.values(os.networkInterfaces()).flat()
    .filter((a) => a.family === 'IPv4' && !a.internal);
  if (outside.length === 0) t.diagnostic('no network address: refusal from outside not checked');
  for (const { address } of outside) assert.strictEqual(await connects(address, port), false, address);

  assert.strictEqual((await postForm(port, '/classes', { date: '2999-01-01', places: '1' })).status, 303);
  for (const name of ['Ana', 'Ben', 'Cal']) {
    await postForm(port, '/classes/1/bookings', { name, email: `${name}@example.com` });
  }
  assert.strictEqual((await postForm(port, '/bookings/1/cancel')).status, 303);
  const before = [await send(port, 'GET', '/'), await send(port, 'GET', '/classes/1')];
  await first.stop();

  await npmStart(t, env).ready;
  const after = [await send(port, 'GET', '/'), await send(port, 'GET', '/classes/1')];
  assert.deepStrictEqual(after.map((r) => r.body), before.map((r) => r.body));
  assert.ok(after[1].body.includes('Booked (1)') && after[1].body.includes('Waiting list (1)'));
});

test('AC15: startup failures exit non-zero and name the cause', async (t) => {
  const dir = tempDir(t);
  const text = path.join(dir, 'notes.txt');
  fs.writeFileSync(text, 'this is not a database, just some notes\n'.repeat(5));
  const taken = await listen();
  t.after(() => taken.close());
  const { port } = taken.address();
  const good = path.join(dir, 'studio.db');

  for (const [env, message] of [
    [{ PORT: String(port), DB_FILE: good }, `Port ${port} is already in use`],
    [{ PORT: String(await freePort()), DB_FILE: dir }, `Cannot open database ${dir}: `],
    [{ PORT: String(await freePort()), DB_FILE: text }, `Cannot open database ${text}: `],
    [{ PORT: 'abc', DB_FILE: good }, 'PORT must be a number'],
    [{ PORT: '65536', DB_FILE: good }, 'PORT must be a number'],
  ]) {
    const { code, err } = await npmStart(t, env).exited;
    assert.notStrictEqual(code, 0, message);
    assert.ok(err.includes(message), `missing "${message}" in ${err}`);
  }
});

test('AC17: package.json lists no dependencies', () => {
  const pkg = require('../package.json');
  for (const key of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
    assert.strictEqual(pkg[key], undefined, key);
  }
});
