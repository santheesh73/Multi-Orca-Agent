import { check, finish, start } from "../lib.mjs";

// Each check starts from a clean desk. "expected" checks come from docs/house-rules.md and the README.
const folder = process.argv[2];
const url = await start(folder);
const { moveDays } = await import(`file://${folder}/src/clock.js`);
const { members } = await import(`file://${folder}/src/store.js`);

const call = async (method, path, body) => {
  const res = await fetch(url + path, { method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(5000) });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
};
const reserve = (book, member) => call("POST", "/reservations", { book, member });
const lend = (book, member) => call("POST", "/loans", { book, member });
const back = (loan) => call("DELETE", `/loans/${loan.body.id}`);
const queue = async (book) => (await call("GET", `/books/${book}/reservations`)).body.map((r) => r.member?.id ?? r.member);
const available = async (book) => (await call("GET", "/books")).body.find((b) => b.id === book).available;

/** Six fresh members for every check, so that no check disturbs the next. Returns their ids. */
let lastMember = 100;
function people() {
  return Array.from({ length: 6 }, () => {
    const id = ++lastMember;
    members.set(id, { id, name: `Member ${id}`, suspended: false });
    return id;
  });
}
const loans = [];
/** Lend a book, wait for it if another check left something behind. */
async function out(book, member) {
  for (const old of loans.splice(0)) await back(old);
  moveDays(40);
  const loan = await lend(book, member);
  if (loan.status !== 201) throw new Error(`could not lend book ${book}: ${loan.status}`);
  loans.push(loan);
  return loan;
}

await check("asked", "a book that is out can be reserved, and the queue is in order", [201, 201, true], async () => {
  const [a, b, c] = people();
  await out(1, a);
  const got = [await reserve(1, b), await reserve(1, c)];
  return [...got.map((r) => r.status), JSON.stringify(await queue(1)) === JSON.stringify([b, c])];
});
await check("asked", "a reservation can be taken back", [204, true, 404], async () => {
  const [a, b, c] = people();
  await out(2, a);
  const { body } = await reserve(2, b);
  await reserve(2, c);
  return [(await call("DELETE", `/reservations/${body.id}`)).status, JSON.stringify(await queue(2)) === JSON.stringify([c]),
    (await call("DELETE", `/reservations/${body.id}`)).status];
});
await check("asked", "when it comes back, only the first in the queue can take it", [409, 409, 201], async () => {
  const [a, b, c, d] = people();
  const loan = await out(3, a);
  await reserve(3, b);
  await reserve(3, c);
  await back(loan);
  const got = [await lend(3, d), await lend(3, c), await lend(3, b)];
  loans.push(got[2]);
  return got.map((r) => r.status);
});
await check("expected", "taking it home ends the reservation, and the next one is first", true, async () => {
  const [a, b, c] = people();
  const loan = await out(4, a);
  await reserve(4, b);
  await reserve(4, c);
  await back(loan);
  loans.push(await lend(4, b));
  return JSON.stringify(await queue(4)) === JSON.stringify([c]);
});
await check("expected", "a book at the desk for someone is not shown as available", [false, true], async () => {
  const [a, b] = people();
  const loan = await out(5, a);
  const { body } = await reserve(5, b);
  await back(loan);
  const held = await available(5);
  await call("DELETE", `/reservations/${body.id}`);
  return [held, await available(5)];
});
await check("expected", "after 3 days it is kept for the next one, for 3 days", [409, 201], async () => {
  const [a, b, c] = people();
  const loan = await out(6, a);
  await reserve(6, b);
  await reserve(6, c);
  await back(loan);
  moveDays(4);
  const got = [await lend(6, b), await lend(6, c)];
  loans.push(got[1]);
  return got.map((r) => r.status);
});
await check("expected", "within the 3 days it is still the first one's", [409, 201], async () => {
  const [a, b, c] = people();
  const loan = await out(1, a);
  await reserve(1, b);
  await reserve(1, c);
  await back(loan);
  moveDays(2);
  const got = [await lend(1, c), await lend(1, b)];
  loans.push(got[1]);
  return got.map((r) => r.status);
});
await check("expected", "when nobody comes for it, anyone can take it", [true, 201], async () => {
  const [a, b, c, d] = people();
  const loan = await out(2, a);
  await reserve(2, b);
  await reserve(2, c);
  await back(loan);
  moveDays(7);
  const free = await available(2);
  const got = await lend(2, d);
  loans.push(got);
  return [free, got.status];
});
await check("expected", "if the first one cancels, the next one gets 3 full days", [201], async () => {
  const [a, b, c] = people();
  const loan = await out(3, a);
  const { body } = await reserve(3, b);
  await reserve(3, c);
  await back(loan);
  moveDays(2);
  await call("DELETE", `/reservations/${body.id}`);
  moveDays(2);
  const got = await lend(3, c);
  loans.push(got);
  return [got.status];
});
await check("expected", "no renewal while someone is waiting", [409, 200], async () => {
  const [a, b] = people();
  const loan = await out(4, a);
  const { body } = await reserve(4, b);
  const refused = await call("POST", `/loans/${loan.body.id}/renew`);
  await call("DELETE", `/reservations/${body.id}`);
  return [refused.status, (await call("POST", `/loans/${loan.body.id}/renew`)).status];
});
await check("expected", "not twice, not your own, not one you can take home", [409, 409, 409], async () => {
  const [a, b] = people();
  await out(5, a);
  await reserve(5, b);
  return [(await reserve(5, b)).status, (await reserve(5, a)).status, (await reserve(6, b)).status];
});
await check("expected", "a book at the desk for someone else can be reserved", 201, async () => {
  const [a, b, c] = people();
  const loan = await out(6, a);
  await reserve(6, b);
  await back(loan);
  return (await reserve(6, c)).status;
});
await check("expected", "a suspended member cannot reserve", 409, async () => {
  const [a, b] = people();
  await out(1, a);
  await call("POST", `/members/${b}/suspend`);
  return (await reserve(1, b)).status;
});
await check("expected", "3 reservations at a time", [201, 201, 201, 409], async () => {
  const [a, b] = people();
  await out(1, a);
  for (const book of [2, 3, 4]) loans.push(await lend(book, a));
  const got = [];
  for (const book of [1, 2, 3, 4]) got.push((await reserve(book, b)).status);
  return got;
});
await check("expected", "when a member leaves, their reservations go, and the next one gets the book", [204, true, 201], async () => {
  const [a, b, c] = people();
  const loan = await out(5, a);
  await reserve(5, b);
  await reserve(5, c);
  await back(loan);
  const left = await call("DELETE", `/members/${b}`);
  const next = JSON.stringify(await queue(5)) === JSON.stringify([c]);
  const got = await lend(5, c);
  loans.push(got);
  return [left.status, next, got.status];
});
await check("expected", "unknown things are a 404 and nonsense is a 400", [404, 404, 404, 400], async () => {
  const [a, b] = people();
  await out(6, a);
  return [(await reserve(99, b)).status, (await reserve(6, 9999)).status, (await call("GET", "/books/99/reservations")).status,
    (await call("POST", "/reservations", { book: "six", member: b })).status];
});
finish();
