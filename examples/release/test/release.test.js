import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { request } from "node:http";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

// Runs the real program in its own process, so a crash cannot take the tests with it.
const script = fileURLToPath(new URL("../src/server.js", import.meta.url));
let port, child;

async function start() {
  const { createServer } = await import("node:net");
  const probe = createServer().listen(0);
  await once(probe, "listening");
  port = probe.address().port;
  probe.close();
  child = spawn(process.execPath, [script], { env: { ...process.env, PORT: String(port) }, stdio: "ignore" });
  for (let i = 0; i < 100; i++) {
    try { return await get("/version"); } catch { await new Promise((r) => setTimeout(r, 50)); }
  }
  throw new Error("server did not start");
}

const get = (path) => new Promise((resolve, reject) => {
  request({ port, path, agent: false }, (res) => {
    let body = "";
    res.on("data", (c) => (body += c));
    res.on("end", () => resolve({ status: res.statusCode, body: JSON.parse(body) }));
  }).on("error", reject).end();
});

before(start);
after(() => child.kill());

test("reports version 1.1.0", async () => {
  assert.deepEqual(await get("/version"), { status: 200, body: { version: "1.1.0" } });
});

test("each listed author gets only their own quote, repeatedly", async () => {
  for (const author of ["Ada", "Grace"]) {
    for (let i = 0; i < 10; i++) assert.equal((await get(`/quote?author=${author}`)).body.author, author);
  }
});

test("a name that is not exact gets the documented 404", async () => {
  for (const q of ["ada", "GRACE", "Ada%20", "Ad", "Adaa", "%3Cscript%3E", "a".repeat(2000)]) {
    assert.deepEqual(await get(`/quote?author=${q}`), { status: 404, body: { error: "no quote by this author" } }, q);
  }
});

test("no author, or an empty one, gets any quote", async () => {
  for (const path of ["/quote", "/quote?author=", "/quote?other=1"]) {
    assert.equal((await get(path)).status, 200, path);
  }
});

test("a repeated author parameter uses the first", async () => {
  assert.equal((await get("/quote?author=Grace&author=Ada")).body.author, "Grace");
});

// Known bug, also in the live 1.0.0: request target "//" throws and ends the process.
test("a malformed path does not stop the server", { todo: "crashes the server" }, async () => {
  await get("//").catch(() => {});
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(child.exitCode, null);
});
