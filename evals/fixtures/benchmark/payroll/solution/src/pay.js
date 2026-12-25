import { now } from "./clock.js";
import { Refused } from "./errors.js";
import { holidays } from "./holidays.js";
import { change, read } from "./store.js";

const MINUTE = 60_000;
const wall = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", dateStyle: "short", timeStyle: "short" });
const local = (time) => {
  const [day, clock] = wall.format(time).split(" ");
  return { day, hour: Number(clock.slice(0, 2)) };
};

export const monthOf = (start) => local(Date.parse(start)).day.slice(0, 7);

export function refuseIfClosed(book, start) {
  if (book.months?.[monthOf(start)]) throw new Refused(409, "this month is closed");
}

function extraAt(time) {
  const { day, hour } = local(time);
  if (holidays.has(day)) return 100;
  if (new Date(`${day}T00:00Z`).getUTCDay() === 0) return 50;
  return hour >= 23 || hour < 6 ? 25 : 0;
}

export function payFor(shift, wages) {
  const [start, end] = [Date.parse(shift.start), Date.parse(shift.end)];
  const at = new Map([[0, 0], [25, 0], [50, 0], [100, 0]]);
  for (let time = start; time < end; time += MINUTE) at.set(extraAt(time), at.get(extraAt(time)) + 1);
  const worked = (end - start) / MINUTE;
  const pause = worked > 540 ? 45 : worked > 360 ? 30 : 0;
  let open = pause;
  let units = 0;
  for (const [extra, minutes] of at) {
    const off = Math.min(open, minutes);
    open -= off;
    units += (minutes - off) * (100 + extra);
  }
  const { day } = local(start);
  const { wage } = wages.filter((w) => w.from <= day).sort((a, b) => (a.from < b.from ? 1 : -1))[0];
  return { minutes: worked - pause, pay: Math.floor((units * wage + 3000) / 6000) };
}

function work(book, month) {
  const people = book.people.map((person) => {
    const shifts = book.shifts.filter((s) => s.person === person.id && s.end !== null && monthOf(s.start) === month);
    const paid = shifts.map((shift) => payFor(shift, person.wages));
    const sum = (field) => paid.reduce((total, one) => total + one[field], 0);
    return { person: person.id, name: person.name, minutes: sum("minutes"), pay: sum("pay"), any: paid.length > 0 };
  });
  return people.filter((p) => p.any).map(({ any, ...p }) => p).sort((a, b) => a.name.localeCompare(b.name, "de"));
}

function checkMonth(month) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Refused(400, "month must look like 2026-03");
}

const show = (book, month) => {
  const closed = book.months?.[month];
  return { month, closed: Boolean(closed), people: closed ?? work(book, month) };
};

export async function monthPay(month) {
  checkMonth(month);
  return show(await read(), month);
}

const decimal = (hundredths) => `${Math.floor(hundredths / 100)},${String(hundredths % 100).padStart(2, "0")}`;
const cell = (text) => (/[";\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text);

export async function monthCsv(month) {
  const { people } = await monthPay(month);
  const lines = people.map((p) => [cell(p.name), decimal(Math.round((p.minutes * 100) / 60)), decimal(p.pay)].join(";"));
  return `${["Name;Hours;Pay", ...lines].join("\r\n")}\r\n`;
}

export function closeMonth(month) {
  checkMonth(month);
  return change((book) => {
    if (book.months?.[month]) throw new Refused(409, "this month is closed");
    if (month >= local(now()).day.slice(0, 7)) throw new Refused(409, "this month is not over");
    if (book.shifts.some((s) => s.end === null && monthOf(s.start) === month)) {
      throw new Refused(409, "a shift is still going on");
    }
    book.months = { ...book.months, [month]: work(book, month) };
    return show(book, month);
  });
}
