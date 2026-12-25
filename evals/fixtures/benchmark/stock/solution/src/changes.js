import { now } from "./clock.js";
import { Refused } from "./errors.js";
import { change } from "./store.js";

// The list keeps every change and is worked out from all of them, in the order in which they were done.
// `first` has the items from before the first change, `versions` the cursor at which each item last became different.

export function text(value) {
  if (typeof value !== "string" || !value.trim()) throw new Refused(400, "a name or a place is missing");
  return value.trim();
}

export function number(value) {
  if (!Number.isInteger(value) || value < 0) throw new Refused(400, "count and min are whole numbers from 0");
  return value;
}

function whole(value) {
  if (!Number.isInteger(value)) throw new Refused(400, "a whole number is missing");
  return value;
}

function time(value) {
  const ms = typeof value === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(value) ? Date.parse(value) : NaN;
  if (Number.isNaN(ms)) throw new Refused(400, "a time is missing");
  return ms;
}

const FIELDS = {
  create: { name: text, place: text, count: number, min: number },
  set: { name: text, place: text, min: number },
  count: { count: number },
  take: { amount: whole },
  delete: {},
};

function checked(entry) {
  const { type, item } = Object(entry);
  if (!Object.hasOwn(FIELDS, type)) throw new Refused(400, "this type of change is not known");
  const fields = Object.entries(FIELDS[type]).filter(([key]) => type !== "set" || entry[key] !== undefined);
  if (type === "set" && !fields.length) throw new Refused(400, "set changes nothing");
  if (typeof item !== "string" || !item) throw new Refused(400, "item is missing");
  return { type, item, ...Object.fromEntries(fields.map(([key, check]) => [key, check(entry[key])])) };
}

const order = (a, b) => a.time - b.time || (a.device < b.device ? -1 : a.device > b.device ? 1 : a.n - b.n);

function replay(list) {
  const items = new Map(list.first.map((i) => [i.id, { ...i }]));
  for (const { type, item: id, name, place, min, count, amount } of list.changes.sort(order)) {
    const item = items.get(id);
    if (type === "create" && !item) items.set(id, { id, name, place, count, min });
    if (type === "create" || !item) continue;
    if (type === "delete") items.delete(id);
    if (type === "set") Object.assign(item, JSON.parse(JSON.stringify({ name, place, min })));
    if (type === "count") item.count = count;
    if (type === "take") item.count = Math.max(0, item.count - amount);
  }
  return [...items.values()];
}

const FORM = ["id", "name", "place", "count", "min"];
const same = (a, b) => (a && b ? FORM.every((key) => a[key] === b[key]) : a === b);

function prepare(list) {
  list.first ??= structuredClone(list.items);
  list.changes ??= [];
  list.devices ??= {};
  list.versions ??= Object.fromEntries(list.items.map((i) => [i.id, 1]));
  list.cursor ??= 1;
}

/** Take changes of one device, which are checked and have their time. */
function take(list, device, changes) {
  if (!changes.length) return;
  list.changes.push(...changes.map((c) => ({ device, ...c })));
  const { n, time: last } = changes.at(-1);
  list.devices[device] = { n, time: last };
  const before = new Map(list.items.map((i) => [i.id, i]));
  list.items = replay(list);
  const after = new Map(list.items.map((i) => [i.id, i]));
  const different = [...new Set([...before.keys(), ...after.keys()])].filter((id) => !same(before.get(id), after.get(id)));
  if (different.length) list.cursor++;
  for (const id of different) list.versions[id] = list.cursor;
}

const known = (list, device) => (Object.hasOwn(list.devices, device) ? list.devices[device] : { n: 0, time: -Infinity });

/** Something that the office does now. */
export function office(list, ...entries) {
  prepare(list);
  const { n, time: last } = known(list, "office");
  const at = Math.max(+now(), last);
  take(list, "office", entries.map((entry, i) => ({ ...checked(entry), n: n + 1 + i, time: at })));
}

export const sync = ({ device, now: theirs, after, changes }) => change((list) => {
  if (typeof device !== "string" || !device.trim() || device === "office") throw new Refused(400, "device is missing");
  if (!Number.isInteger(after) || after < 0) throw new Refused(400, "after is a cursor or 0");
  if (!Array.isArray(changes)) throw new Refused(400, "changes is a list");
  prepare(list);
  const ours = +now();
  const wrong = time(theirs) - ours;
  let { n: seen, time: last } = known(list, device);
  const fresh = [];
  for (const entry of changes) {
    const [mine, at] = [checked(entry), time(entry.at)];
    if (!Number.isInteger(entry.n) || entry.n < 1) throw new Refused(400, "n is missing");
    if (entry.n <= seen) continue;
    if (entry.n > seen + 1) throw new Refused(409, `change ${seen + 1} is missing`);
    last = Math.max(last, Math.min(at - wrong, ours));
    fresh.push({ ...mine, n: ++seen, time: last });
  }
  take(list, device, fresh);
  const items = list.items.filter((i) => list.versions[i.id] > after);
  const here = new Set(list.items.map((i) => i.id));
  const gone = after ? Object.keys(list.versions).filter((id) => !here.has(id) && list.versions[id] > after) : [];
  return { cursor: list.cursor, items: [...items, ...gone.map((id) => ({ id, deleted: true }))] };
});
