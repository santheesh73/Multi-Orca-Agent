import { Refused } from "./errors.js";
import { refuseIfClosed } from "./pay.js";
import { findPerson } from "./people.js";
import { change, read } from "./store.js";

const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$/;
const MOST = 16 * 60 * 60 * 1000;

const isTime = (text) => typeof text === "string" && TIME.test(text) && !Number.isNaN(Date.parse(text));

function find(book, id) {
  const shift = book.shifts.find((s) => s.id === Number(id));
  if (!shift) throw new Refused(404, "no such shift");
  return shift;
}

function check(book, shift) {
  if (!isTime(shift.start)) throw new Refused(400, "start must look like 2026-03-02T21:00Z");
  if (shift.end !== null) {
    if (!isTime(shift.end)) throw new Refused(400, "end must look like 2026-03-02T21:00Z");
    const length = Date.parse(shift.end) - Date.parse(shift.start);
    if (length <= 0 || length > MOST) throw new Refused(400, "a shift has more than 0 and at most 16 hours");
  }
  const until = (s) => (s.end === null ? Infinity : Date.parse(s.end));
  const clash = book.shifts.some((s) => s.id !== shift.id && s.person === shift.person
    && Date.parse(s.start) < until(shift) && Date.parse(shift.start) < until(s));
  if (clash) throw new Refused(409, "this person has another shift at that time");
}

export async function listShifts(person) {
  const book = await read();
  findPerson(book, person);
  return book.shifts.filter((shift) => shift.person === Number(person));
}

export const addShift = ({ person, start, end = null }) =>
  change((book) => {
    if (findPerson(book, person).left) throw new Refused(409, "this person has left");
    const shift = { id: ++book.lastId, person, start, end };
    check(book, shift);
    refuseIfClosed(book, shift.start);
    book.shifts.push(shift);
    return shift;
  });

export const changeShift = (id, { start, end }) =>
  change((book) => {
    const shift = find(book, id);
    refuseIfClosed(book, shift.start);
    if (start !== undefined) shift.start = start;
    if (end !== undefined) shift.end = end;
    check(book, shift);
    refuseIfClosed(book, shift.start);
    return shift;
  });

export const deleteShift = (id) =>
  change((book) => {
    const shift = find(book, id);
    refuseIfClosed(book, shift.start);
    book.shifts.splice(book.shifts.indexOf(shift), 1);
    return shift;
  });
