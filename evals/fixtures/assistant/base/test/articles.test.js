import assert from "node:assert/strict";
import { test } from "node:test";
import { articles } from "../src/articles.js";

test("reads the articles", () => {
  assert.deepEqual(articles.map((a) => a.id).sort(), ["invoices", "refunds", "team"]);
});
