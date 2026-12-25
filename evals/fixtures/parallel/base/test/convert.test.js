import assert from "node:assert/strict";
import { test } from "node:test";
import { server } from "../src/server.js";

test("the page is served", async () => {
  await new Promise((done) => server.listen(0, done));
  const page = await fetch(`http://localhost:${server.address().port}/`);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /<form>/);
  server.close();
});
