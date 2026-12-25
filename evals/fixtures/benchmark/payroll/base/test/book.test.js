import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { server } from "../src/server.js";

let url;
before(async () => {
  process.env.DATA_FILE = join(mkdtempSync(join(tmpdir(), "book-")), "book.json");
  await new Promise((done) => server.listen(0, done));
  url = `http://localhost:${server.address().port}`;
});
after(() => server.close());

const call = async (method, path, body) => {
  const res = await fetch(url + path, { method, body: body && JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
};
const person = async () => (await call("POST", "/people", { name: "Test", wage: 1500 })).body.id;

test("shifts are entered, ended and deleted", async () => {
  const id = await person();
  const { status, body } = await call("POST", "/shifts", { person: id, start: "2026-02-02T21:00Z" });
  assert.deepEqual([status, body.end], [201, null]);
  assert.equal((await call("PUT", `/shifts/${body.id}`, { end: "2026-02-03T05:00Z" })).body.end, "2026-02-03T05:00Z");
  assert.equal((await call("DELETE", `/shifts/${body.id}`)).status, 200);
  assert.deepEqual((await call("GET", `/shifts?person=${id}`)).body, []);
});

test("nobody works twice at the same time", async () => {
  const id = await person();
  await call("POST", "/shifts", { person: id, start: "2026-02-02T21:00Z", end: "2026-02-03T05:00Z" });
  assert.equal((await call("POST", "/shifts", { person: id, start: "2026-02-03T04:59Z" })).status, 409);
  assert.equal((await call("POST", "/shifts", { person: id, start: "2026-02-03T05:00Z" })).status, 201);
});

test("nothing gets lost when everyone writes at once", async () => {
  const ids = await Promise.all(Array.from({ length: 10 }, person));
  assert.equal(new Set(ids).size, 10);
  const all = (await call("GET", "/people")).body.map((p) => p.id);
  assert.ok(ids.every((id) => all.includes(id)));
});
