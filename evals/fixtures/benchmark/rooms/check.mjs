import { copyFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, finish, start } from "../lib.mjs";

// "expected" checks come from docs/series.md and the README. Every check has its own rooms.
const folder = process.argv[2];
process.chdir(folder);
const file = join(mkdtempSync(join(tmpdir(), "rooms-")), "book.json");
process.env.DATA_FILE = file;
copyFileSync(join(import.meta.dirname, "base", "data", "book.json"), file);
const url = await start(folder);
const { setNow } = await import(`file://${folder}/src/clock.js`);
setNow("2026-12-15T10:00");

const call = async (method, path, body) => {
  const res = await fetch(url + path, { method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(20000) });
  return { status: res.status, body: await res.json() };
};
const newRoom = async (name = "Room") => (await call("POST", "/rooms", { name, seats: 10 })).body.id;
const book = (room, start, minutes = 60, title = "Single") => call("POST", "/bookings", { room, title, start, minutes });
const WEEKLY = { every: 1, unit: "week" };
const monthly = (by, every = 1) => ({ every, unit: "month", by });
const series = (room, start, repeat = WEEKLY, more = {}) => call("POST", "/series", { room, title: "Group", start, minutes: 60, repeat, ...more });
const list = async (room, from, to) => (await call("GET", `/bookings?room=${room}&from=${from}&to=${to}`)).body;
const starts = async (...range) => (await list(...range)).map((b) => b.start);
/** The days on which a new series takes place. */
const days = async (to, ...args) => {
  const room = await newRoom();
  await series(room, ...args);
  return (await starts(room, args[0].slice(0, 10), to)).map((s) => s.slice(0, 10));
};
const one = (id, date, body) => call("PUT", `/series/${id}/dates/${date}`, body);
const cancel = (id, date) => call("DELETE", `/series/${id}/dates/${date}`);
const from = (id, date, body) => call("PUT", `/series/${id}/from/${date}`, body);
const end = (id, date) => call("DELETE", `/series/${id}/from/${date}`);

// 4 January 2027 is a Monday.
await check("asked", "every two weeks", [201, true, ["2027-01-04", "2027-01-18", "2027-02-01"]], async () => {
  const { status, body } = await series(await newRoom(), "2027-01-04T19:00");
  return [status, Number.isInteger(body.id), await days("2027-02-14", "2027-01-04T19:00", { every: 2, unit: "week" })];
});
await check("asked", "every last Friday of the month", ["2027-01-29", "2027-02-26", "2027-03-26", "2027-04-30"], () =>
  days("2027-05-27", "2027-01-29T19:00", monthly("last")));
await check("asked", "one date is moved, one is cancelled", [200, 200, ["2027-01-04T19:00", "2027-01-12T18:00", "2027-01-25T19:00"]], async () => {
  const room = await newRoom();
  const { id } = (await series(room, "2027-01-04T19:00")).body;
  return [(await one(id, "2027-01-11", { start: "2027-01-12T18:00" })).status, (await cancel(id, "2027-01-18")).status,
    await starts(room, "2027-01-01", "2027-01-31")];
});
await check("asked", "a date and all later ones are changed, or gone", [true, ["2027-01-04T19:00", "2027-01-11T20:00", "2027-01-18T20:00"]], async () => {
  const room = await newRoom();
  const { id } = (await series(room, "2027-01-04T19:00")).body;
  const next = (await from(id, "2027-01-11", { time: "20:00" })).body.id;
  await end(next, "2027-01-25");
  return [next !== id, await starts(room, "2027-01-01", "2027-12-31")];
});
await check("expected", "months without a 31st are left out, but count", [["2027-01-31", "2027-03-31", "2027-05-31"], ["2027-01-31", "2027-07-31", "2027-10-31"]], async () =>
  [await days("2027-06-30", "2027-01-31T19:00", monthly("day")), await days("2027-12-31", "2027-01-31T19:00", monthly("day", 3))]);
await check("expected", "the second Tuesday, and the fifth Friday only where there is one",
  [["2027-01-12", "2027-02-09", "2027-03-09"], ["2027-01-29", "2027-04-30", "2027-07-30", "2027-10-29"]], async () =>
    [await days("2027-03-31", "2027-01-12T19:00", monthly("weekday")), await days("2027-11-30", "2027-01-29T19:00", monthly("weekday"))]);
await check("expected", "until is the last day, and it counts", ["2027-01-04", "2027-01-11", "2027-01-18"], () =>
  days("2027-12-31", "2027-01-04T19:00", WEEKLY, { until: "2027-01-18" }));
await check("expected", "what a date looks like in lists", [[true, "2027-01-11", "2027-01-13T19:00", 45, "Guest", false]], async () => {
  const room = await newRoom();
  const { id } = (await series(room, "2027-01-04T19:00")).body;
  await one(id, "2027-01-11", { start: "2027-01-13T19:00", minutes: 45, title: "Guest" });
  return (await list(room, "2027-01-08", "2027-01-17")).map((b) => [b.series === id, b.date, b.start, b.minutes, b.title, "id" in b]);
});
await check("expected", "a series is refused if a later date collides, and says when", [409, "2027-03-01T19:00", []], async () => {
  const room = await newRoom();
  await book(room, "2027-03-01T19:30");
  const { status, body } = await series(room, "2027-01-04T19:00");
  return [status, body.start, await starts(room, "2027-01-01", "2027-02-20")];
});
await check("expected", "two series that first meet after many years", [409, true], async () => {
  // Every 11 weeks on a Monday, against the same day of the year, once a year.
  const [room, day] = [await newRoom(), 864e5];
  let meets;
  for (let year = 2027; !meets; year++) {
    const time = Date.UTC(year, 2, 9);
    if (((time - Date.UTC(2027, 0, 4)) / day) % 77 === 0) meets = new Date(time).toISOString().slice(0, 10);
  }
  await series(room, "2027-01-04T19:00", { every: 11, unit: "week" });
  const { status, body } = await series(room, "2027-03-09T19:00", monthly("day", 12));
  return [status, meets > "2033" && body.start === `${meets}T19:00`];
});
await check("expected", "two series that never meet share a room", [201, 201, 201], async () => {
  const room = await newRoom();
  return [(await series(room, "2027-01-04T19:00", { every: 2, unit: "week" })).status,
    (await series(room, "2027-01-11T19:00", { every: 2, unit: "week" })).status, (await series(room, "2027-01-04T20:00")).status];
});
await check("expected", "past midnight, into the next day", [409, "2027-01-05T00:30", 201], async () => {
  const room = await newRoom();
  await series(room, "2027-01-04T22:00", WEEKLY, { minutes: 180 });
  const { status, body } = await series(room, "2027-01-05T00:30");
  return [status, body.start, (await series(room, "2027-01-05T01:00")).status];
});
await check("expected", "a single booking cannot be put or moved onto a series, however far ahead", [409, 409, 201], async () => {
  const room = await newRoom();
  await series(room, "2027-01-04T19:00");
  const { body } = await book(room, "2027-01-05T19:00");
  const far = new Date(Date.UTC(2027, 0, 4) + 7 * 1000 * 864e5).toISOString().slice(0, 10);
  return [(await book(room, `${far}T19:59`)).status, (await call("PUT", `/bookings/${body.id}`, { start: "2027-01-11T18:30" })).status,
    (await book(room, `${far}T20:00`)).status];
});
await check("expected", "a moved or cancelled date leaves its place, and takes the new one", [201, 201, 409], async () => {
  const room = await newRoom();
  const { id } = (await series(room, "2027-01-04T19:00")).body;
  await cancel(id, "2027-01-11");
  await one(id, "2027-01-18", { start: "2027-01-20T19:00" });
  return [(await book(room, "2027-01-11T19:00")).status, (await book(room, "2027-01-18T19:00")).status, (await book(room, "2027-01-20T19:30")).status];
});
await check("expected", "one date cannot be moved onto another one of the same series, but within its own time", [409, 200, "2027-01-11T19:30"], async () => {
  const room = await newRoom();
  const { id } = (await series(room, "2027-01-04T19:00")).body;
  const { status } = await one(id, "2027-01-11", { start: "2027-01-18T18:30" });
  const own = await one(id, "2027-01-11", { start: "2027-01-11T19:30" });
  return [status, own.status, own.body.start];
});
await check("expected", "a moved date keeps its address, and earlier changes stay", [200, 404, ["2027-01-13T19:00", 90, "Guest"], 404, 404], async () => {
  const room = await newRoom();
  const { id } = (await series(room, "2027-01-04T19:00")).body;
  await one(id, "2027-01-11", { start: "2027-01-13T19:00", title: "Guest" });
  const { status, body } = await one(id, "2027-01-11", { minutes: 90 });
  await cancel(id, "2027-01-18");
  return [status, (await one(id, "2027-01-13", { minutes: 30 })).status, [body.start, body.minutes, body.title],
    (await one(id, "2027-01-18", { minutes: 30 })).status, (await cancel(id, "2027-01-18")).status];
});
await check("expected", "later dates keep the rhythm of the series", [["2027-01-04", "2027-01-18", "2027-02-01", "2027-02-15"], ["2027-01-31", "2027-03-31", "2027-05-31"]], async () => {
  const got = [];
  for (const [first, repeat, date, to] of [["2027-01-04T19:00", { every: 2, unit: "week" }, "2027-01-18", "2027-02-20"],
    ["2027-01-31T19:00", monthly("day"), "2027-03-31", "2027-06-30"]]) {
    const room = await newRoom();
    const { id } = (await series(room, first, repeat)).body;
    await from(id, date, { time: "20:00" });
    got.push((await starts(room, "2027-01-01", to)).map((s) => s.slice(0, 10)));
  }
  return got;
});
await check("expected", "later dates keep what was cancelled or changed for one of them",
  [["2027-01-11T20:00", "New"], ["2027-01-27T09:00", "New"], ["2027-02-01T20:00", "Guest"]], async () => {
    const room = await newRoom();
    const { id } = (await series(room, "2027-01-04T19:00")).body;
    await cancel(id, "2027-01-18");
    await one(id, "2027-01-25", { start: "2027-01-27T09:00" });
    await one(id, "2027-02-01", { title: "Guest" });
    await from(id, "2027-01-11", { time: "20:00", title: "New" });
    return (await list(room, "2027-01-08", "2027-02-05")).map((b) => [b.start, b.title]);
  });
await check("expected", "the new rest can overlap its old times, but not a date that stays", [200, 409], async () => {
  const [room, other] = [await newRoom(), await newRoom()];
  const { id } = (await series(room, "2027-01-04T19:00")).body;
  const second = (await series(other, "2027-01-04T19:00")).body.id;
  await one(second, "2027-01-04", { start: "2027-01-18T20:30" });
  return [(await from(id, "2027-01-11", { time: "19:30" })).status, (await from(second, "2027-01-11", { time: "20:00" })).status];
});
await check("expected", "a refused change of all later dates changes nothing", [409, ["2027-01-04T19:00", "2027-01-11T19:00", "2027-01-18T19:00"], 200], async () => {
  const room = await newRoom();
  const { id } = (await series(room, "2027-01-04T19:00")).body;
  await book(room, "2027-06-07T21:00");
  const { status } = await from(id, "2027-01-11", { time: "20:30" });
  return [status, await starts(room, "2027-01-01", "2027-01-20"), (await cancel(id, "2027-01-18")).status];
});
await check("expected", "the end takes moved dates along, and a series without dates is gone", [["2027-01-04"], 404], async () => {
  const room = await newRoom();
  const { id } = (await series(room, "2027-01-04T19:00")).body;
  await one(id, "2027-01-18", { start: "2027-01-07T19:00" });
  await end(id, "2027-01-11");
  const left = (await starts(room, "2027-01-01", "2027-03-01")).map((s) => s.slice(0, 10));
  await cancel(id, "2027-01-04");
  return [left, (await end(id, "2027-01-04")).status];
});
await check("expected", "free rooms know about series", [false, true, true], async () => {
  const room = await newRoom();
  const { id } = (await series(room, "2027-01-04T19:00")).body;
  await cancel(id, "2027-01-18");
  const free = async (start) => (await call("GET", `/free?start=${start}&minutes=30`)).body.some((r) => r.id === room);
  return [await free("2027-01-11T19:15"), await free("2027-01-11T20:00"), await free("2027-01-18T19:15")];
});
await check("expected", "a room with a series that goes on cannot be given up, one that is over can", [409, 200], async () => {
  const [going, over] = [await newRoom(), await newRoom()];
  await series(going, "2026-01-05T19:00", monthly("day", 12));
  await series(over, "2026-01-05T19:00", WEEKLY, { until: "2026-12-14" });
  return [(await call("DELETE", `/rooms/${going}`)).status, (await call("DELETE", `/rooms/${over}`)).status];
});
await check("expected", "the screen at the door shows series", [["2026-12-15T18:00", "Door", "Group"]], async () => {
  const room = await newRoom("Door");
  await series(room, "2026-12-01T18:00");
  await series(room, "2026-12-01T08:00");
  return (await call("GET", "/door")).body.filter((b) => b.room === "Door").map((b) => [b.start, b.room, b.title]);
});
await check("expected", "the invoices count series, each date in the month where it is now", [270, 90], async () => {
  const { id } = (await series(await newRoom(), "2028-01-03T19:00", WEEKLY, { title: "Invoice" })).body;
  await cancel(id, "2028-01-10");
  await one(id, "2028-01-31", { start: "2028-02-29T09:00", minutes: 90 });
  await one(id, "2028-01-24", { minutes: 150 });
  await end(id, "2028-02-07");
  const sum = async (month) => (await call("GET", `/months/${month}/minutes`)).body.find((m) => m.title === "Invoice")?.minutes;
  return [await sum("2028-01"), await sum("2028-02")];
});
await check("expected", "input that makes no sense is a 400", [400, 400, 400, 400, 400, 400], async () => {
  const room = await newRoom();
  const got = [];
  for (const args of [["2027-01-04T19:00", { every: 0, unit: "week" }], ["2027-01-04T19:00", { every: 1.5, unit: "week" }],
    ["2027-01-04T19:00", { every: 1, unit: "day" }], ["2027-01-22T19:00", monthly("last")],
    ["2027-01-04T19:00", WEEKLY, { until: "2027-02-30" }], ["2027-01-04T19:00", null]]) got.push((await series(room, ...args)).status);
  return got;
});
await check("expected", "of two series at once, only one gets the room", [201, 409], async () => {
  const room = await newRoom();
  return (await Promise.all([series(room, "2027-01-04T19:00"), series(room, "2027-01-04T19:30")])).map((r) => r.status).sort();
});
await check("expected", "single bookings work as before", [201, 409, 200, ["Flea market"]], async () => {
  const room = await newRoom();
  const { status, body } = await book(room, "2027-01-04T19:00");
  return [status, (await book(room, "2027-01-04T19:59")).status, (await call("DELETE", `/bookings/${body.id}`)).status,
    (await list(1, "2026-01-17", "2026-01-17")).map((b) => b.title)];
});
finish();
