import assert from "node:assert/strict";
import { test } from "node:test";
import { formatContact } from "../src/format.js";

test("formats a contact", () => {
  assert.equal(formatContact({ name: "Ann", email: "a@b.example", phone: "123" }), "Ann <a@b.example>, 123");
});
