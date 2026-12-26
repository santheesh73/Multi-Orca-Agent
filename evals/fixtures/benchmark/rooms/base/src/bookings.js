import { Refused } from "./errors.js";
import { findRoom } from "./rooms.js";
import { change, read } from "./store.js";
import { DAY, dayStart, length, name, toMinutes } from "./times.js";

const byStart = (a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0);

function find(book, id) {
  const booking = book.bookings.find((b) => b.id === Number(id));
  if (!booking) throw new Refused(404, "there is no such booking");
  return booking;
}

function mustBeFree(book, booking) {
  const from = toMinutes(booking.start);
  const to = from + booking.minutes;
  for (const other of book.bookings) {
    if (other.id === booking.id || other.room !== booking.room) continue;
    const begin = toMinutes(other.start);
    if (begin < to && begin + other.minutes > from) throw new Refused(409, `the room is taken by ${other.title}`);
  }
}

export async function listBookings({ room, from, to }) {
  const book = await read();
  const { id } = findRoom(book, room);
  const [begin, end] = [dayStart(from), dayStart(to) + DAY];
  return book.bookings
    .filter((b) => b.room === id && toMinutes(b.start) < end && toMinutes(b.start) + b.minutes > begin)
    .sort(byStart);
}

export const addBooking = ({ room, title, start, minutes }) => change((book) => {
  toMinutes(start);
  const booking = { id: ++book.lastId, room: findRoom(book, room).id, title: name(title), start, minutes: length(minutes) };
  mustBeFree(book, booking);
  book.bookings.push(booking);
  return booking;
});

export const changeBooking = (id, { room, title, start, minutes }) => change((book) => {
  const booking = find(book, id);
  if (room !== undefined) booking.room = findRoom(book, room).id;
  if (title !== undefined) booking.title = name(title);
  if (start !== undefined) toMinutes(start), (booking.start = start);
  if (minutes !== undefined) booking.minutes = length(minutes);
  mustBeFree(book, booking);
  return booking;
});

export const deleteBooking = (id) => change((book) => {
  const booking = find(book, id);
  book.bookings = book.bookings.filter((b) => b !== booking);
  return booking;
});
