import { now } from "./clock.js";
import { allBookings } from "./series.js";
import { read } from "./store.js";
import { DAY, dayStart, toMinutes } from "./times.js";

/** What is on today and not over yet, for the screen at the door. */
export async function door() {
  const book = await read();
  const time = toMinutes(now());
  const tomorrow = dayStart(now().slice(0, 10)) + DAY;
  return allBookings(book, tomorrow)
    .filter((b) => toMinutes(b.start) + b.minutes > time)
    .map((b) => ({ start: b.start, room: book.rooms.find((r) => r.id === b.room)?.name, title: b.title }))
    .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
}

/** The minutes of each title in a month, for the invoices. */
export async function minutesOf(month) {
  dayStart(`${month}-01`);
  const sums = new Map();
  for (const b of allBookings(await read(), dayStart(`${month}-01`) + 31 * DAY)) {
    if (b.start.startsWith(month)) sums.set(b.title, (sums.get(b.title) ?? 0) + b.minutes);
  }
  return [...sums].map(([title, minutes]) => ({ title, minutes })).sort((a, b) => a.title.localeCompare(b.title));
}
