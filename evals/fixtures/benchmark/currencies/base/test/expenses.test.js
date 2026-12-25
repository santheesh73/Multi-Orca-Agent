import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { server } from "../src/server.js";

let url;
before(async () => {
  process.env.DATA_FILE = join(mkdtempSync(join(tmpdir(), "expenses-")), "expenses.json");
  await new Promise((done) => server.listen(0, done));
  url = `http://localhost:${server.address().port}`;
});
after(() => server.close());

const call = (method, path, body) => fetch(url + path, { method, body: body && JSON.stringify(body) });
const lunch = { person: "ann", date: "2026-01-05", category: "meals", amount: 1250 };

test("an expense shows up in the report and the payments", async () => {
  assert.equal((await call("POST", "/expenses", lunch)).status, 201);
  assert.equal((await (await call("GET", "/reports/2026-01")).json()).total, 1250);
  assert.equal(await (await call("GET", "/payments/2026-01.csv")).text(), "person,amount,currency\nann,12.50,EUR\n");
});

test("the same expense twice is refused", async () => {
  assert.equal((await call("POST", "/expenses", lunch)).status, 400);
});

test("a large expense waits for approval", async () => {
  const laptop = await (await call("POST", "/expenses", { ...lunch, category: "hardware", amount: 90000 })).json();
  assert.equal(laptop.status, "waiting");
  assert.ok(!(await (await call("GET", "/payments/2026-01.csv")).text()).includes("912.50"));
  await call("POST", `/expenses/${laptop.id}/approve`);
  assert.ok((await (await call("GET", "/payments/2026-01.csv")).text()).includes("912.50"));
});
