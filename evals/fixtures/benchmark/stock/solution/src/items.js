import { number, office, text } from "./changes.js";
import { Refused } from "./errors.js";
import { change, read } from "./store.js";

const byName = (a, b) => a.name.localeCompare(b.name);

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
  const { id, ...fields } = item;
  office(list, { type: "create", item: id, ...fields });
  return item;
});

export const changeItem = (id, fields) => change((list) => {
  find(list, id);
  const { count, ...others } = Object.fromEntries(Object.entries(CHECKS)
    .filter(([key]) => fields[key] !== undefined).map(([key, checked]) => [key, checked(fields[key])]));
  const entries = [];
  if (Object.keys(others).length) entries.push({ type: "set", item: id, ...others });
  if (count !== undefined) entries.push({ type: "count", item: id, count });
  office(list, ...entries);
  return find(list, id);
});

export const takeItem = (id, { amount }) => change((list) => {
  const item = find(list, id);
  if (!Number.isInteger(amount) || amount < 1) throw new Refused(400, "amount is a whole number from 1");
  if (amount > item.count) throw new Refused(409, `there are only ${item.count}`);
  office(list, { type: "take", item: id, amount });
  return find(list, id);
});

export const deleteItem = (id) => change((list) => {
  const item = find(list, id);
  office(list, { type: "delete", item: id });
  return item;
});
