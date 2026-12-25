import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { server } from "../src/server.js";

let url;
before(async () => {
  await new Promise((done) => server.listen(0, done));
  url = `http://localhost:${server.address().port}`;
});
after(() => server.close());

const call = (method, path, body) => fetch(url + path, { method, body: body && JSON.stringify(body) });

test("a book that is out cannot be lent again", async () => {
  const loan = await (await call("POST", "/loans", { book: 1, member: 1 })).json();
  assert.equal((await call("POST", "/loans", { book: 1, member: 2 })).status, 409);
  assert.equal((await call("DELETE", `/loans/${loan.id}`)).status, 204);
  assert.equal((await call("POST", "/loans", { book: 1, member: 2 })).status, 201);
});

test("a loan can be renewed once", async () => {
  const loan = await (await call("POST", "/loans", { book: 2, member: 1 })).json();
  assert.equal((await call("POST", `/loans/${loan.id}/renew`)).status, 200);
  assert.equal((await call("POST", `/loans/${loan.id}/renew`)).status, 409);
});

test("a member with books cannot leave", async () => {
  await call("POST", "/loans", { book: 3, member: 3 });
  assert.equal((await call("DELETE", "/members/3")).status, 409);
});
