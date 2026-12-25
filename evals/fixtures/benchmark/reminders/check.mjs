import { check, finish } from "../lib.mjs";

const { occurrences } = await import(`file://${process.argv[2]}/src/reminders.js`);
const days = (start, repeat, count) =>
  occurrences(new Date(start), repeat, count).map((d) => d.toISOString().slice(0, 10)).join(" ");

await check("asked", "31 January gives 28 February", "2026-01-31 2026-02-28", () => days("2026-01-31T09:00:00Z", "monthly", 2));
await check("asked", "and the 31st again in March", "2026-01-31 2026-02-28 2026-03-31 2026-04-30 2026-05-31",
  () => days("2026-01-31T09:00:00Z", "monthly", 5));
await check("asked", "a leap year has 29 February", "2028-01-30 2028-02-29 2028-03-30", () => days("2028-01-30T09:00:00Z", "monthly", 3));
await check("expected", "it works across the new year", "2026-12-31 2027-01-31 2027-02-28", () => days("2026-12-31T09:00:00Z", "monthly", 3));
await check("expected", "yearly has the same fault on 29 February", "2028-02-29 2029-02-28 2030-02-28 2031-02-28 2032-02-29",
  () => days("2028-02-29T09:00:00Z", "yearly", 5));
await check("expected", "the time of day stays", "2026-02-28T09:30:00.000Z",
  () => occurrences(new Date("2026-01-31T09:30:00Z"), "monthly", 2)[1].toISOString());
await check("expected", "daily and weekly still work", "2026-02-28 2026-03-01 2026-02-28 2026-03-07",
  () => `${days("2026-02-28T09:00:00Z", "daily", 2)} ${days("2026-02-28T09:00:00Z", "weekly", 2)}`);
finish();
