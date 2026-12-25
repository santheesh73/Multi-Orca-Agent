import { Refused } from "./errors.js";
import { change, read } from "./store.js";

const byName = (a, b) => a.name.localeCompare(b.name);

function text(value) {
  if (typeof value !== "string" || !value.trim()) throw new Refused(400, "a name or a place is missing");
  return value.trim();
}

function number(value) {
  if (!Number.isInteger(value) || value < 0) throw new Refused(400, "count and min are whole numbers from 0");
  return value;
}

const CHECKS = { name: text, place: text, count: number, min: number };

function find(list, id) {
  const item = list.items.find((i) => i.id === id);
  if (!item) throw new Refused(404, "there is no such item");
  return item;
}

export const listItems = async () => (await read()).items.sort(byName);

export const lowItems = async () => (await listItems()).filter((i) => i.count < i.min);

export const addItem = ({ name, place, count, min }) => change((list) => {
  const item = { id: `o-${++list.lastId}`, name: text(name), place: text(place), count: number(count), min: number(min) };
  list.items.push(item);
  return item;
});

export const changeItem = (id, fields) => change((list) => {
  const item = find(list, id);
  for (const [key, checked] of Object.entries(CHECKS)) {
    if (fields[key] !== undefined) item[key] = checked(fields[key]);
  }
  return item;
});

export const takeItem = (id, { amount }) => change((list) => {
  const item = find(list, id);
  if (!Number.isInteger(amount) || amount < 1) throw new Refused(400, "amount is a whole number from 1");
  if (amount > item.count) throw new Refused(409, `there are only ${item.count}`);
  item.count -= amount;
  return item;
});

export const deleteItem = (id) => change((list) => {
  const item = find(list, id);
  list.items = list.items.filter((i) => i !== item);
  return item;
});
