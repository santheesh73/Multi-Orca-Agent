import assert from "node:assert/strict";
import { test } from "node:test";
import { server } from "../src/server.js";

test("lists the tickets", async () => {
  await new Promise((done) => server.listen(0, done));
  const res = await fetch(`http://localhost:${server.address().port}/tickets`);
  assert.equal((await res.json()).length, 2);
  server.close();
});
