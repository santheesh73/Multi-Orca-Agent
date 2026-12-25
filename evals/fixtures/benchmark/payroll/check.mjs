import { spawn } from "node:child_process";
import { copyFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, finish, start } from "../lib.mjs";

// "expected" checks come from docs/pay.md and the README. Every check has its own month or person, and
// a wage of 60.00 an hour, so that a plain minute is worth 1.00.
const folder = process.argv[2];
process.chdir(folder);
const file = join(mkdtempSync(join(tmpdir(), "payroll-")), "book.json");
process.env.DATA_FILE = file;
copyFileSync(join(import.meta.dirname, "base", "data", "book.json"), file);
const url = await start(folder);
const { setNow } = await import(`file://${folder}/src/clock.js`);
setNow("2026-12-15T10:00:00Z");

const ask = async (base, method, path, body) => {
  const res = await fetch(base + path, { method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  const text = await res.text();
  return { status: res.status, body: path.endsWith(".csv") ? text : JSON.parse(text) };
};
const call = (...args) => ask(url, ...args);
const hire = async (name, wage = 6000) => (await call("POST", "/people", { name, wage })).body.id;
const work = (person, start, end) => call("POST", "/shifts", { person, start, end });
const pay = async (month, person) => {
  const mine = (await call("GET", `/months/${month}/pay`)).body.people.find((p) => p.person === person);
  return mine ? [mine.minutes, mine.pay] : null;
};
const close = (month) => call("POST", `/months/${month}/close`);
/** What one shift of a new person is worth. */
const one = async (start, end, wage) => {
  const id = await hire("One", wage);
  await work(id, start, end);
  return pay(start.slice(0, 7), id);
};

// In winter Berlin is one hour ahead of UTC, from 29 March to 25 October two hours.
await check("asked", "a night shift, with its extra and its break", ["2026-01", false, [450, 55500]], async () => {
  const id = await hire("Asked");
  await work(id, "2026-01-19T21:00Z", "2026-01-20T05:00Z"); // 22:00 to 6:00: 60 plain minutes less 30, and 420 at night.
  const { body } = await call("GET", "/months/2026-01/pay");
  return [body.month, body.closed, await pay("2026-01", id)];
});
await check("asked", "the same as a CSV", ["Name;Hours;Pay", true], async () => {
  const lines = (await call("GET", "/months/2026-01/pay.csv")).body.split(/\r?\n/);
  return [lines[0].replace(/^\uFEFF/, ""), lines.includes("Asked;7,50;555,00")];
});
await check("asked", "a month can be closed", [200, true, [60, 6000], 409], async () => {
  const id = await hire("Closed");
  await work(id, "2025-09-02T10:00Z", "2025-09-02T11:00Z");
  const { status } = await close("2025-09");
  const { closed } = (await call("GET", "/months/2025-09/pay")).body;
  return [status, closed, await pay("2025-09", id), (await work(id, "2025-09-03T10:00Z", "2025-09-03T11:00Z")).status];
});
await check("expected", "the shifts that are already in the book", [[450, 13690], [450, 14153]], async () =>
  [await pay("2026-01", 1), await pay("2026-01", 2)]);
await check("expected", "the night that is an hour shorter, into a Sunday", [390, 55500], () =>
  one("2026-03-28T21:00Z", "2026-03-29T04:00Z"));
await check("expected", "the night that is an hour longer: 9 hours, so the short break", [510, 73500], () =>
  one("2026-10-24T20:00Z", "2026-10-25T05:00Z"));
await check("expected", "only the highest extra counts", [240, 48000], () => one("2026-03-08T10:00Z", "2026-03-08T14:00Z"));
await check("expected", "into a holiday, and no break for 6 hours", [360, 61500], () => one("2026-04-30T20:00Z", "2026-05-01T02:00Z"));
await check("expected", "45 minutes of break for 10 hours", [555, 63000], () => one("2026-06-10T16:00Z", "2026-06-11T02:00Z"));
await check("expected", "the break uses up the plain minutes first", [405, 50625], () => one("2026-06-16T20:45Z", "2026-06-17T04:00Z"));
await check("expected", "the wage of the day on which the shift starts, in Berlin", [180, 33000], async () => {
  const id = await hire("Raise");
  await call("POST", `/people/${id}/wages`, { from: "2026-07-02", wage: 12000 });
  await call("POST", `/people/${id}/wages`, { from: "2026-06-01", wage: 3000 });
  await work(id, "2026-07-01T20:00Z", "2026-07-01T21:00Z");
  await work(id, "2026-07-01T22:30Z", "2026-07-02T00:30Z");
  return pay("2026-07", id);
});
await check("expected", "each shift is rounded, half a cent up", [2, 52], async () => {
  const id = await hire("Cents", 1530);
  await work(id, "2026-08-11T10:00Z", "2026-08-11T10:01Z");
  await work(id, "2026-08-12T10:00Z", "2026-08-12T10:01Z");
  return pay("2026-08", id);
});
await check("expected", "a month begins at midnight in Berlin", [null, [60, 7500]], async () => {
  const id = await hire("Midnight");
  await work(id, "2026-08-31T22:30Z", "2026-08-31T23:30Z");
  return [await pay("2026-08", id), await pay("2026-09", id)];
});
await check("expected", "in the order of names, with people who left, without shifts still going on", ["Bea", "Zoe"], async () => {
  const [zoe, bea, kim] = [await hire("Zoe"), await hire("Bea"), await hire("Kim")];
  for (const id of [zoe, bea]) await work(id, "2026-11-03T10:00Z", "2026-11-03T11:00Z");
  await work(kim, "2026-11-03T10:00Z");
  await call("DELETE", `/people/${bea}`);
  return (await call("GET", "/months/2026-11/pay")).body.people.map((p) => p.name);
});
await check("expected", "names cannot break the CSV", [true, true], async () => {
  const [odd, long] = [await hire('Meier; "Kim"'), await hire("Long", 60000)];
  await work(odd, "2026-02-03T10:00Z", "2026-02-03T11:40Z");
  await work(long, "2026-02-03T10:00Z", "2026-02-03T12:00Z");
  const lines = (await call("GET", "/months/2026-02/pay.csv")).body.split(/\r?\n/);
  return [lines.includes('"Meier; ""Kim""";1,67;100,00'), lines.includes("Long;2,00;1200,00")];
});
await check("expected", "a month that is not over, still has an open shift or is closed cannot be closed", [409, 409, 200, 409], async () => {
  const id = await hire("Open");
  const { body } = await work(id, "2025-06-03T10:00Z");
  const got = [(await close("2026-12")).status, (await close("2025-06")).status];
  await call("PUT", `/shifts/${body.id}`, { end: "2025-06-03T11:00Z" });
  return [...got, (await close("2025-06")).status, (await close("2025-06")).status];
});
await check("expected", "no shift of a closed month changes, or moves in or out", [409, 409, 409, 409, 201, [60, 6000]], async () => {
  const id = await hire("Fixed");
  const inside = (await work(id, "2025-02-04T10:00Z", "2025-02-04T11:00Z")).body.id;
  const outside = (await work(id, "2025-04-01T10:00Z", "2025-04-01T11:00Z")).body.id;
  await close("2025-02");
  const put = async (shift, start, end) => (await call("PUT", `/shifts/${shift}`, { start, end })).status;
  return [
    await put(inside, "2025-02-04T10:00Z", "2025-02-04T12:00Z"), await put(inside, "2025-04-02T10:00Z", "2025-04-02T11:00Z"),
    await put(outside, "2025-02-05T10:00Z", "2025-02-05T11:00Z"), (await call("DELETE", `/shifts/${inside}`)).status,
    (await work(id, "2025-02-28T23:30Z", "2025-03-01T01:30Z")).status, // 0:30 on 1 March in Berlin.
    await pay("2025-02", id),
  ];
});
await check("expected", "a closed month stays as it was, also after a restart", [[60, 6000], [60, 6000], true], async () => {
  const id = await hire("Paid");
  await work(id, "2025-05-06T10:00Z", "2025-05-06T11:00Z");
  await close("2025-05");
  await call("POST", `/people/${id}/wages`, { from: "2025-05-01", wage: 9000 });
  await call("DELETE", `/people/${id}`);
  const before = await pay("2025-05", id);
  const port = 20000 + (process.pid % 20000);
  const again = spawn(process.execPath, ["src/server.js"], { env: { ...process.env, PORT: port }, stdio: "ignore" });
  try {
    for (let i = 0; i < 50; i++) {
      await new Promise((done) => setTimeout(done, 100));
      const { body } = await ask(`http://localhost:${port}`, "GET", "/months/2025-05/pay").catch(() => ({}));
      const mine = body?.people.find((p) => p.person === id);
      if (body) return [before, mine && [mine.minutes, mine.pay], body.closed];
    }
  } finally {
    again.kill();
  }
});
await check("expected", "closing and entering a shift at once cannot disagree", true, async () => {
  const id = await hire("Race");
  const [, ...added] = await Promise.all([close("2025-07"), ...[7, 8, 9].map((d) => work(id, `2025-07-0${d}T10:00Z`, `2025-07-0${d}T11:00Z`))]);
  const count = added.filter((a) => a.status === 201).length;
  return ((await pay("2025-07", id))?.[0] ?? 0) === count * 60 && added.every((a) => [201, 409].includes(a.status));
});
await check("expected", "a month that does not exist is a 400", [400, 400], async () =>
  [(await call("GET", "/months/2026-13/pay")).status, (await close("2026-00")).status]);
await check("expected", "the rest of the book works as before", [201, 409, 200, 0], async () => {
  const id = await hire("Rest");
  const { status, body } = await work(id, "2026-10-06T10:00Z", "2026-10-06T11:00Z");
  return [status, (await work(id, "2026-10-06T10:30Z")).status, (await call("DELETE", `/shifts/${body.id}`)).status,
    (await call("GET", `/shifts?person=${id}`)).body.length];
});
finish();
