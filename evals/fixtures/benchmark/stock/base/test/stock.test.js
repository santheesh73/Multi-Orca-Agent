import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

process.env.DATA_FILE = join(mkdtempSync(join(tmpdir(), "stock-")), "stock.json");
const { addItem, changeItem, deleteItem, listItems, lowItems, takeItem } = await import("../src/items.js");
const lamp = await addItem({ name: "Lamp", place: "A3", count: 12, min: 4 });

test("items are taken, but not more than there are", async () => {
  assert.equal((await takeItem(lamp.id, { amount: 9 })).count, 3);
  await assert.rejects(takeItem(lamp.id, { amount: 4 }), { status: 409 });
  assert.deepEqual((await lowItems()).map((i) => i.name), ["Lamp"]);
});

test("items are corrected and deleted", async () => {
  assert.equal((await changeItem(lamp.id, { place: "A4", count: 5 })).place, "A4");
  await assert.rejects(changeItem(lamp.id, { count: -1 }), { status: 400 });
  await deleteItem(lamp.id);
  assert.deepEqual(await listItems(), []);
  await assert.rejects(deleteItem(lamp.id), { status: 404 });
});

test("nothing gets lost when everyone writes at once", async () => {
  const items = await Promise.all(Array.from({ length: 10 }, () => addItem({ name: "Rope", place: "C", count: 1, min: 0 })));
  assert.equal(new Set(items.map((i) => i.id)).size, 10);
  assert.equal((await listItems()).length, 10);
});
