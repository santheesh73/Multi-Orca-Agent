import { now } from "./clock.js";
import { Refused } from "./errors.js";
import { change, read } from "./store.js";
import { length, name, toMinutes } from "./times.js";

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
  if (book.bookings.some((b) => b.room === room.id && toMinutes(b.start) + b.minutes > time)) {
    throw new Refused(409, "the room still has bookings");
  }
  book.rooms = book.rooms.filter((r) => r !== room);
  return room;
});

export async function freeRooms({ start, minutes, seats = "1" }) {
  const from = toMinutes(start);
  const to = from + length(Number(minutes));
  const book = await read();
  const taken = new Set();
  for (const b of book.bookings) {
    const begin = toMinutes(b.start);
    if (begin < to && begin + b.minutes > from) taken.add(b.room);
  }
  return book.rooms.filter((r) => !taken.has(r.id) && r.seats >= Number(seats));
}
