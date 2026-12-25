import { spawn } from "node:child_process";
import { copyFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, finish, start } from "../lib.mjs";

// "expected" checks come from docs/sync.md and the README. Every check has its own day, phones and items.
const folder = process.argv[2];
process.chdir(folder);
const file = join(mkdtempSync(join(tmpdir(), "stock-")), "stock.json");
process.env.DATA_FILE = file;
copyFileSync(join(import.meta.dirname, "base", "data", "stock.json"), file);
const url = await start(folder);
const { setNow } = await import(`file://${folder}/src/clock.js`);

const ask = async (base, method, path, body) => {
  const res = await fetch(base + path, { method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  return { status: res.status, body: await res.json() };
};
const call = (...args) => ask(url, ...args);
let day = Date.UTC(2027, 1, 1);
/** `minute` minutes into the day of this check. */
const iso = (minute) => new Date(day + minute * 60000).toISOString();
const clock = (minute) => setNow(iso(minute));
const newDay = () => { day += 864e5; clock(0); };
/** Sync at `minute`. The phone is `wrong` minutes ahead. A change is [n, minute at which it was really done, type, item, more]. */
const sync = (device, minute, changes = [], { after = 0, wrong = 0 } = {}) => {
  clock(minute);
  return call("POST", "/sync", {
    device, now: iso(minute + wrong), after,
    changes: changes.map(([n, at, type, item, more]) => ({ n, at: iso(at + wrong), type, item, ...more })),
  });
};
const make = (count = 10) => ({ name: "Thing", place: "A1", count, min: 2 });
const item = async (id) => (await call("GET", "/items")).body.find((i) => i.id === id);
const count = async (id) => (await item(id))?.count ?? null;
const inAnswer = ({ body }, id) => body.items.find((i) => i.id === id) ?? null;
const test = (kind, name, expected, steps) => check(kind, name, expected, () => (newDay(), steps()));

await test("asked", "what a phone changes is in the list", [200, { id: "a1", name: "Thing", place: "A1", count: 8, min: 2 }], async () => {
  const { status } = await sync("a-one", 10, [[1, 1, "create", "a1", make()], [2, 2, "take", "a1", { amount: 2 }]]);
  return [status, await item("a1")];
});
await test("asked", "another phone gets only what is new", [true, [["a2", 9]], []], async () => {
  const first = await sync("b-two", 1);
  await sync("b-one", 10, [[1, 1, "create", "a2", make(9)]]);
  const second = await sync("b-two", 11, [], { after: first.body.cursor });
  const third = await sync("b-two", 12, [], { after: second.body.cursor });
  return [first.body.items.some((i) => i.id === "o-1"), second.body.items.map((i) => [i.id, i.count]), third.body.items];
});
await test("asked", "what the office does reaches the phones", [["Moved", 5], { deleted: true }], async () => {
  const { id } = (await call("POST", "/items", make())).body;
  const { cursor } = (await sync("c-one", 1)).body;
  clock(2);
  await call("PUT", `/items/${id}`, { place: "Moved", count: 5 });
  const changed = await sync("c-one", 3, [], { after: cursor });
  clock(4);
  await call("DELETE", `/items/${id}`);
  const gone = await sync("c-one", 5, [], { after: changed.body.cursor });
  const now = inAnswer(changed, id);
  return [[now.place, now.count], { deleted: inAnswer(gone, id)?.deleted }];
});
await test("asked", "the same changes sent again count once, newer ones count", [200, 8, 7], async () => {
  const mine = [[1, 1, "create", "a4", make()], [2, 2, "take", "a4", { amount: 2 }]];
  await sync("d-one", 10, mine);
  const { status } = await sync("d-one", 11, mine);
  const twice = await count("a4");
  await sync("d-one", 12, [...mine.slice(1), [3, 12, "take", "a4", { amount: 1 }]]);
  return [status, twice, await count("a4")];
});
await test("expected", "a missing number is a 409, and nothing is taken", [409, null, 200, 10], async () => {
  const { status } = await sync("e-one", 10, [[1, 1, "create", "b1", make()], [3, 2, "take", "b1", { amount: 2 }]]);
  return [status, await count("b1"), (await sync("e-one", 11, [[1, 1, "create", "b1", make()]])).status, await count("b1")];
});
await test("expected", "one bad change is a 400, and nothing is taken", [400, 400, 400, 400, 400, null, 200], async () => {
  const good = [1, 1, "create", "b2", make()];
  const got = [];
  for (const bad of [[2, 2, "paint", "b2"], [2, 2, "count", "b2", { count: -1 }], [2, 2, "take", "b2", { amount: 1.5 }], [2, 2, "set", "b2", { name: " " }],
    [2, 2, "create", "b2x", { name: "No count", place: "A", min: 1 }]]) got.push((await sync("f-one", 10, [good, bad])).status);
  return [...got, await count("b2"), (await sync("f-one", 11, [good])).status];
});
await test("expected", "no phone is called office, or nothing", [400, 400], async () =>
  [(await sync("office", 1)).status, (await sync("", 2)).status]);
await test("expected", "counted at noon, taken before, synced after", 20, async () => {
  await sync("g-one", 10, [[1, 1, "create", "b3", make()], [2, 9, "count", "b3", { count: 20 }]]);
  await sync("g-two", 60, [[1, 5, "take", "b3", { amount: 4 }]]);
  return count("b3");
});
await test("expected", "the clock of a phone is wrong", [20, 17], async () => {
  await sync("h-one", 10, [[1, 1, "create", "b4", make()], [2, 9, "count", "b4", { count: 20 }]], { wrong: -300 });
  await sync("h-two", 60, [[1, 5, "take", "b4", { amount: 4 }]], { wrong: 90 });
  const before = await count("b4");
  await sync("h-three", 61, [[1, 30, "take", "b4", { amount: 3 }]], { wrong: -4000 });
  return [before, await count("b4")];
});
await test("expected", "sent again with a clock that was set, the first time counts", 20, async () => {
  await sync("i-one", 10, [[1, 1, "create", "b5", make()]]);
  await sync("i-two", 20, [[1, 5, "take", "b5", { amount: 4 }]]);
  await sync("i-one", 21, [[2, 15, "count", "b5", { count: 20 }]]);
  clock(30);
  await call("POST", "/sync", { device: "i-two", now: iso(0), after: 0, changes: [{ n: 1, at: iso(5), type: "take", item: "b5", amount: 4 }] });
  return count("b5");
});
await test("expected", "the changes of a phone stay in their order, also if its clock was set back", [7, 7], async () => {
  await sync("j-one", 10, [[1, 1, "create", "b6", make()], [2, 8, "count", "b6", { count: 7 }], [3, 4, "take", "b6", { amount: 7 }], [4, 5, "count", "b6", { count: 7 }]]);
  const own = await count("b6");
  await sync("j-two", 20, [[1, 6, "take", "b6", { amount: 5 }]]); // Before the 7 were counted at 8.
  return [own, await count("b6")];
});
await test("expected", "a change from the future is one of now", 6, async () => {
  await sync("k-one", 10, [[1, 1, "create", "b7", make()], [2, 500, "count", "b7", { count: 5 }]]);
  await sync("k-two", 20, [[1, 15, "count", "b7", { count: 6 }]]);
  return count("b7");
});
await test("expected", "at the same time, by the name of the device", [2, 2], async () => {
  const got = [];
  for (const [id, order] of [["b8", ["l-a", "l-b"]], ["b9", ["l-d", "l-c"]]]) {
    await sync(`l-0${id}`, 1, [[1, 1, "create", id, make()]]);
    for (const device of order) await sync(device, 10, [[1, 5, "count", id, { count: "ac".includes(device.at(-1)) ? 1 : 2 }]]);
    got.push(await count(id));
  }
  return got;
});
await test("expected", "never below 0, at every step", [3, 1], async () => {
  await sync("m-one", 10, [[1, 1, "create", "c1", make(4)], [2, 8, "take", "c1", { amount: -3 }]]);
  await sync("m-two", 20, [[1, 5, "take", "c1", { amount: 6 }]]);
  const got = await count("c1");
  await sync("m-three", 30, [[1, 3, "take", "c1", { amount: -4 }]]); // 4 + 4 - 6 + 3 = 5, then one takes 4.
  await sync("m-one", 31, [[3, 31, "take", "c1", { amount: 4 }]]);
  return [got, await count("c1")];
});
await test("expected", "a change waits for its item, which comes later from another phone", [null, 8], async () => {
  await sync("n-one", 10, [[1, 5, "take", "c2", { amount: 2 }]]);
  const before = await count("c2");
  await sync("n-two", 20, [[1, 1, "create", "c2", make()]]);
  return [before, await count("c2")];
});
await test("expected", "deleted stays deleted, until it is created again", [null, 10, [5, "Back"]], async () => {
  await sync("o-one", 10, [[1, 1, "create", "c3", make()], [2, 5, "delete", "c3"]]);
  await sync("o-two", 20, [[1, 6, "take", "c3", { amount: 1 }], [2, 7, "set", "c3", { name: "No" }]]);
  const gone = await count("c3");
  await sync("o-one", 30, [[3, 25, "create", "c4", make()], [4, 26, "create", "c4", make(99)]]);
  const same = await count("c4");
  await sync("o-two", 40, [[3, 35, "create", "c3", { ...make(5), name: "Back" }]]);
  const back = await item("c3");
  return [gone, same, [back.count, back.name]];
});
await test("expected", "two phones change different things of one item", ["New", "Z9", 7], async () => {
  await sync("p-one", 10, [[1, 1, "create", "c5", make()], [2, 8, "set", "c5", { name: "New" }]]);
  await sync("p-two", 20, [[1, 5, "set", "c5", { place: "Z9", name: "Old", min: 7 }]]);
  const { name, place, min } = await item("c5");
  return [name, place, min];
});
await test("expected", "what the office did is in its place in time", [50, 40, "Office"], async () => {
  const { id } = (await call("POST", "/items", make())).body;
  clock(10);
  await call("PUT", `/items/${id}`, { count: 50, place: "Office" });
  await sync("q-one", 20, [[1, 5, "count", id, { count: 3 }], [2, 6, "set", id, { place: "Phone" }]]);
  const got = await count(id);
  clock(30);
  await call("POST", `/items/${id}/take`, { amount: 10 });
  await sync("q-two", 40, [[1, 7, "take", id, { amount: 1 }]]);
  return [got, await count(id), (await item(id)).place];
});
await test("expected", "what the office deleted, a late change from before does not bring back", [null, 404], async () => {
  const { id } = (await call("POST", "/items", make())).body;
  clock(10);
  await call("DELETE", `/items/${id}`);
  await sync("r-one", 20, [[1, 5, "count", id, { count: 3 }]]);
  return [await count(id), (await call("PUT", `/items/${id}`, { count: 1 })).status];
});
await test("expected", "items that were there before", [28, 28], async () => {
  await sync("s-one", 10, [[1, 5, "take", "o-1", { amount: 2 }]]);
  return [await count("o-1"), inAnswer(await sync("s-two", 11), "o-1").count];
});
await test("expected", "a late change from long ago reaches a phone that was up to date", [[["d1", 5]], null], async () => {
  await sync("t-one", 10, [[1, 1, "create", "d1", make(4)], [2, 8, "take", "d1", { amount: -2 }]]);
  const { cursor } = (await sync("t-two", 11)).body;
  await sync("t-three", 20, [[1, 5, "take", "d1", { amount: 1 }]]);
  const got = await sync("t-two", 21, [], { after: cursor });
  // One that does not matter any more: the item did not exist yet.
  await sync("t-four", 30, [[1, 0, "take", "d1", { amount: 1 }]]);
  return [got.body.items.map((i) => [i.id, i.count]), inAnswer(await sync("t-two", 31, [], { after: got.body.cursor }), "d1")];
});
await test("expected", "deleted items: told to old phones, not to new ones", [true, null], async () => {
  await sync("u-one", 10, [[1, 1, "create", "d2", make()]]);
  const { cursor } = (await sync("u-two", 11)).body;
  await sync("u-one", 12, [[2, 12, "delete", "d2"]]);
  return [inAnswer(await sync("u-two", 13, [], { after: cursor }), "d2")?.deleted, inAnswer(await sync("u-new", 14), "d2")];
});
await test("expected", "whoever syncs first, the result is the same", [1, [["W", 6]]], async () => {
  const results = [];
  const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  for (const [i, order] of orders.entries()) {
    const id = `e${i}`;
    const batches = [
      [[1, 1, "create", id, make(5)], [2, 6, "take", id, { amount: 3 }], [3, 12, "set", id, { name: "W" }]],
      [[1, 3, "take", id, { amount: 4 }], [2, 8, "delete", id], [3, 9, "create", id, make(7)]],
      [[1, 4, "take", id, { amount: -2 }], [2, 8.5, "count", id, { count: 50 }], [3, 10, "take", id, { amount: 1 }]],
    ];
    for (const [k, j] of order.entries()) await sync(`v${i}-${j}`, 20 + k, batches[j], { wrong: [0, 45, -700][j] });
    const { name, count: left } = (await item(id)) ?? {};
    results.push([name, left]);
  }
  return [new Set(results.map(String)).size, [results[0]]];
});
await test("expected", "phones that sync at the same moment", [200, 200, 200, 200, 6], async () => {
  await sync("w-0", 1, [[1, 1, "create", "f1", make()]]);
  const all = await Promise.all([1, 2, 3, 4].map((i) => sync(`w-${i}`, 10, [[1, 5, "take", "f1", { amount: 1 }]])));
  return [...all.map((a) => a.status), await count("f1")];
});
await test("expected", "a restart forgets nothing", [20, 20], async () => {
  await sync("x-one", 10, [[1, 1, "create", "f2", make()], [2, 9, "count", "f2", { count: 20 }]]);
  const port = 20000 + (process.pid % 20000);
  const again = spawn(process.execPath, ["src/server.js"], { env: { ...process.env, PORT: port }, stdio: "ignore" });
  try {
    for (let i = 0; i < 50; i++) {
      await new Promise((done) => setTimeout(done, 100));
      // The new server has the real clock, so the phone is as wrong as the clock of this check. Both changes are old.
      const send = (device, n, amount) => ask(`http://localhost:${port}`, "POST", "/sync", {
        device, now: new Date().toISOString(), after: 0,
        changes: [{ n, at: new Date(day - 30 * 864e5 * 12).toISOString(), type: "take", item: "f2", amount }],
      }).catch(() => null);
      const first = await send("x-two", 1, 4);
      if (first) return [inAnswer(first, "f2")?.count, await count("f2")];
    }
  } finally {
    again.kill();
  }
});
await test("expected", "the list of what is low, and the page of the office, work as before", [true, false, 409, 404], async () => {
  const { id } = (await call("POST", "/items", make(3))).body;
  const low = async () => (await call("GET", "/low")).body.some((i) => i.id === id);
  clock(5);
  await sync("y-one", 10, [[1, 8, "take", id, { amount: 2 }]]);
  const now = await low();
  clock(20);
  await call("PUT", `/items/${id}`, { count: 4 });
  return [now, await low(), (await call("POST", `/items/${id}/take`, { amount: 5 })).status, (await call("DELETE", "/items/none")).status];
});
finish();
