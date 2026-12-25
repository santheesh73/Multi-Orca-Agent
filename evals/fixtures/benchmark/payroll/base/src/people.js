import { Refused } from "./errors.js";
import { change, read } from "./store.js";

export function findPerson(book, id) {
  const person = book.people.find((p) => p.id === Number(id));
  if (!person) throw new Refused(404, "no such person");
  return person;
}

function checkWage(wage) {
  if (!Number.isInteger(wage) || wage <= 0) throw new Refused(400, "wage must be in cents");
}

export const listPeople = async () => (await read()).people.filter((person) => !person.left);

export function addPerson({ name, wage }) {
  if (typeof name !== "string" || !name.trim()) throw new Refused(400, "name is missing");
  checkWage(wage);
  return change((book) => {
    const person = { id: ++book.lastId, name: name.trim(), wages: [{ from: "2000-01-01", wage }] };
    book.people.push(person);
    return person;
  });
}

export function addWage(id, { from, wage }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || Number.isNaN(Date.parse(from))) throw new Refused(400, "from must be a day");
  checkWage(wage);
  return change((book) => {
    const person = findPerson(book, id);
    person.wages = [...person.wages.filter((w) => w.from !== from), { from, wage }];
    return person;
  });
}

export const leave = (id) =>
  change((book) => {
    const person = findPerson(book, id);
    person.left = true;
    return person;
  });
