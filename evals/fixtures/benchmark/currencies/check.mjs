import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, finish, start } from "../lib.mjs";

// "expected" checks come from docs/money.md and the README. Every check has its own month or person.
const folder = process.argv[2];
process.chdir(folder);
process.env.DATA_FILE = join(mkdtempSync(join(tmpdir(), "currencies-")), "expenses.json");
writeFileSync(process.env.DATA_FILE, JSON.stringify([
  { id: 1, person: "old", date: "2025-12-03", category: "travel", amount: 8940, status: "ok" },
  { id: 2, person: "old", date: "2025-12-11", category: "meals", amount: 2350, status: "ok" },
]));
const url = await start(folder);

const call = async (method, path, body) => {
  const res = await fetch(url + path, { method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(5000) });
  const text = await res.text();
  return { status: res.status, body: path.endsWith(".csv") ? text : JSON.parse(text) };
};
const add = (person, date, category, amount, currency) => call("POST", "/expenses", { person, date, category, amount, currency });
const report = async (month) => (await call("GET", `/reports/${month}`)).body;
const paid = async (month, person) =>
  (await call("GET", `/payments/${month}.csv`)).body.split("\n").find((line) => line.startsWith(`${person},`)) ?? null;

await check("asked", "zloty and yen are accepted and stay as entered", [201, "PLN", 10000, 201, "JPY", 3000], async () => {
  const pl = await add("ola", "2026-01-05", "meals", 10000, "PLN");
  const jp = await add("ken", "2026-01-06", "travel", 3000, "JPY");
  const [mine] = (await call("GET", "/expenses?person=ken")).body;
  return [pl.status, pl.body.currency, pl.body.amount, jp.status, mine.currency, mine.amount];
});
await check("asked", "the month report is in euros", [4175, 2345, 1830, 2345, 1830], async () => {
  const r = await report("2026-01");
  return [r.total, r.perPerson.ola, r.perPerson.ken, r.perCategory.meals, r.perCategory.travel];
});
await check("asked", "the payments are in euros", ["ola,23.45,EUR", "ken,18.30,EUR"], async () => [await paid("2026-01", "ola"), await paid("2026-01", "ken")]);
await check("asked", "PUT can change the currency", [200, 5000], async () => {
  const { body } = await add("eva", "2026-03-02", "meals", 5000, "PLN");
  const put = await call("PUT", `/expenses/${body.id}`, { currency: "EUR" });
  return [put.status, (await report("2026-03")).perPerson.eva];
});
await check("expected", "without a currency it is euros, also for old expenses", [201, 777, 11290], async () => {
  const { status } = await add("tim", "2026-04-02", "meals", 777);
  return [status, (await report("2026-04")).total, (await report("2025-12")).total];
});
await check("expected", "the rate of the day it was paid counts", [234, 240, 240], async () => {
  await add("ada", "2026-02-09", "meals", 998, "PLN");
  await add("ben", "2026-02-10", "meals", 1000, "PLN");
  await add("cem", "2026-02-20", "meals", 1000, "PLN");
  const { perPerson } = await report("2026-02");
  return [perPerson.ada, perPerson.ben, perPerson.cem];
});
await check("expected", "every expense is rounded by itself, half a cent up", [3, 3], async () => {
  for (const day of ["01", "02", "03"]) await add("rob", `2026-05-${day}`, "meals", 1, "JPY");
  await add("sue", "2026-05-01", "meals", 5, "JPY");
  const { perPerson } = await report("2026-05");
  return [perPerson.rob, perPerson.sue];
});
await check("expected", "the 500 euro limit is in euros", ["ok", "waiting", "ok"], async () => [
  (await add("lim", "2026-06-01", "hardware", 60000, "JPY")).body.status,
  (await add("lim", "2026-06-02", "hardware", 90000, "JPY")).body.status,
  (await add("lim", "2026-06-03", "hardware", 200000, "PLN")).body.status,
]);
await check("expected", "a change of currency or date looks at the limit again", ["ok", "waiting"], async () => {
  const { body } = await add("mia", "2026-06-05", "hardware", 100000, "PLN");
  return [body.status, (await call("PUT", `/expenses/${body.id}`, { currency: "EUR" })).body.status];
});
await check("expected", "budgets are compared in euros", [{ category: "travel", budget: 200000, spent: 240000 }], async () => {
  await add("pia", "2026-07-01", "travel", 1000000, "PLN");
  await add("pia", "2026-07-02", "meals", 50000, "JPY");
  await add("pia", "2026-07-03", "hardware", 160000, "PLN");
  return (await call("GET", "/budgets/2026-07")).body.map(({ category, budget, spent }) => ({ category, budget, spent }));
});
await check("expected", "the largest expense is the largest in euros", true, async () => {
  await add("max", "2026-08-01", "meals", 30000, "JPY");
  const { body } = await add("max", "2026-08-02", "meals", 20000, "EUR");
  return (await report("2026-08")).largest === body.id;
});
await check("expected", "the same number in another currency is not the same expense", [201, 201, 400, 400], async () => [
  (await add("dup", "2026-09-01", "meals", 1000, "JPY")).status, (await add("dup", "2026-09-01", "meals", 1000, "EUR")).status,
  (await add("dup", "2026-09-01", "meals", 1000, "JPY")).status, (await add("dup", "2026-09-01", "meals", 1000)).status,
]);
await check("expected", "an unknown currency, or no rate for that day, is a 400", [400, 400, 400, 0], async () => [
  (await add("bad", "2026-10-01", "meals", 1000, "XYZ")).status, (await add("bad", "2025-12-31", "meals", 1000, "PLN")).status,
  (await add("bad", "2026-10-01", "meals", 1000, 5)).status, (await call("GET", "/expenses?person=bad")).body.length,
]);
await check("expected", "a wrong change is refused and nothing is lost", [400, "PLN", "2026-10-02"], async () => {
  const { body } = await add("kit", "2026-10-02", "meals", 1000, "PLN");
  const put = await call("PUT", `/expenses/${body.id}`, { date: "2025-10-02" });
  const [now] = (await call("GET", "/expenses?person=kit")).body;
  return [put.status, now.currency, now.date];
});
finish();
