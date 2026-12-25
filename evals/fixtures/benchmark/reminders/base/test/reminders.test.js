import assert from "node:assert/strict";
import { test } from "node:test";
import { occurrences } from "../src/reminders.js";

const days = (start, repeat, count) =>
  occurrences(new Date(start), repeat, count).map((d) => d.toISOString().slice(0, 10));

test("repeats every week", () => {
  assert.deepEqual(days("2026-01-28T09:00:00Z", "weekly", 3), ["2026-01-28", "2026-02-04", "2026-02-11"]);
});

test("repeats every month", () => {
  assert.deepEqual(days("2026-01-15T09:00:00Z", "monthly", 3), ["2026-01-15", "2026-02-15", "2026-03-15"]);
});
