import { now } from "./clock.js";
import { Refused } from "./errors.js";
import { allBookings } from "./series.js";
import { change, read } from "./store.js";
import { DAY, length, name, toMinutes } from "./times.js";

export const listRooms = async () => (await read()).rooms;

export function findRoom(book, id) {
  const room = book.rooms.find((r) => r.id === Number(id));
  if (!room) throw new Refused(404, "there is no such room");
  return room;
}

export const addRoom = ({ name: text, seats }) => change((book) => {
  if (!Number.isInteger(seats) || seats < 1) throw new Refused(400, "seats is a whole number");
  const room = { id: ++book.lastId, name: name(text), seats };
  book.rooms.push(room);
  return room;
});

export const deleteRoom = (id) => change((book) => {
  const room = findRoom(book, id);
  const time = toMinutes(now());
  // A series that never ends always has a date to come, and the next one is at most a few years away.
  const end = Math.max(time, ...book.bookings.map((b) => toMinutes(b.start)), ...(book.series ?? []).map((s) => toMinutes(s.until ? `${s.until}T00:00` : s.start)),
    ...(book.series ?? []).flatMap((s) => Object.values(s.dates).map((d) => toMinutes(d.start ?? s.start)))) + 50 * 366 * DAY;
  if (allBookings(book, end).some((b) => b.room === room.id && toMinutes(b.start) + b.minutes > time)) {
    throw new Refused(409, "the room still has bookings");
  }
  book.rooms = book.rooms.filter((r) => r !== room);
  book.series = (book.series ?? []).filter((s) => s.room !== room.id);
  return room;
});

export async function freeRooms({ start, minutes, seats = "1" }) {
  const from = toMinutes(start);
  const to = from + length(Number(minutes));
  const book = await read();
  const taken = new Set();
  for (const b of allBookings(book, to)) {
    const begin = toMinutes(b.start);
    if (begin < to && begin + b.minutes > from) taken.add(b.room);
  }
  return book.rooms.filter((r) => !taken.has(r.id) && r.seats >= Number(seats));
}
