import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { server } from "../src/server.js";

let url;
before(async () => {
  await new Promise((done) => server.listen(0, done));
  url = `http://localhost:${server.address().port}`;
});
after(() => server.close());

test("picks a quote by author", async () => {
  const quote = await (await fetch(`${url}/quote?author=Ada`)).json();
  assert.equal(quote.author, "Ada");
});

test("says so when there is no quote", async () => {
  assert.equal((await fetch(`${url}/quote?author=Nobody`)).status, 404);
});
