import assert from "node:assert/strict";
import { test } from "node:test";
import { createCheckins } from "../src/checkins.js";

test("sends a check-in", async () => {
  const sent = [];
  const checkins = createCheckins({ storage: null, send: async (c) => sent.push(c) });
  await checkins.add({ door: "A", at: "2026-01-01T08:00:00Z" });
  assert.equal(sent.length, 1);
});
