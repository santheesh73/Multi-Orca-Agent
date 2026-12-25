import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { server } from "../src/server.js";

let url;
before(async () => {
  await new Promise((done) => server.listen(0, done));
  url = `http://localhost:${server.address().port}/notes`;
});
after(() => server.close());

test("adds and lists a note", async () => {
  const added = await fetch(url, { method: "POST", body: JSON.stringify({ text: "Milk" }) });
  assert.equal(added.status, 201);
  const notes = await (await fetch(url)).json();
  assert.equal(notes[0].text, "Milk");
});

test("refuses an empty note", async () => {
  const res = await fetch(url, { method: "POST", body: JSON.stringify({ text: " " }) });
  assert.equal(res.status, 400);
});
