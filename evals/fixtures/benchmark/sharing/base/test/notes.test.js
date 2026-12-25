import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { server } from "../src/server.js";

let url;
before(async () => {
  await new Promise((done) => server.listen(0, done));
  url = `http://localhost:${server.address().port}`;
});
after(() => server.close());

const call = (who, method, path, body) =>
  fetch(url + path, { method, headers: { authorization: `Bearer token-${who}` }, body: body && JSON.stringify(body) });

test("others cannot see a note", async () => {
  const note = await (await call("ann", "POST", "/notes", { text: "mine" })).json();
  assert.equal((await call("ann", "GET", `/notes/${note.id}`)).status, 200);
  assert.equal((await call("bob", "GET", `/notes/${note.id}`)).status, 404);
});
