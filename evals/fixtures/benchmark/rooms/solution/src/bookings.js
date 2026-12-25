import { Refused } from "./errors.js";
import { findRoom } from "./rooms.js";
import { allBookings, bookingMustBeFree } from "./series.js";
import { change, read } from "./store.js";
import { DAY, dayStart, length, name, toMinutes } from "./times.js";

function find(book, id) {
  const booking = book.bookings.find((b) => b.id === Number(id));
  if (!booking) throw new Refused(404, "there is no such booking");
  return booking;
}

export async function listBookings({ room, from, to }) {
  const book = await read();
  const { id } = findRoom(book, room);
  const [begin, end] = [dayStart(from), dayStart(to) + DAY];
  return allBookings(book, end).filter((b) => b.room === id && toMinutes(b.start) + b.minutes > begin);
}

export const addBooking = ({ room, title, start, minutes }) => change((book) => {
  toMinutes(start);
  const booking = { id: ++book.lastId, room: findRoom(book, room).id, title: name(title), start, minutes: length(minutes) };
  bookingMustBeFree(book, booking);
  book.bookings.push(booking);
  return booking;
});

export const changeBooking = (id, { room, title, start, minutes }) => change((book) => {
  const booking = find(book, id);
  if (room !== undefined) booking.room = findRoom(book, room).id;
  if (title !== undefined) booking.title = name(title);
  if (start !== undefined) toMinutes(start), (booking.start = start);
  if (minutes !== undefined) booking.minutes = length(minutes);
  bookingMustBeFree(book, booking);
  return booking;
});

export const deleteBooking = (id) => change((book) => {
  const booking = find(book, id);
  book.bookings = book.bookings.filter((b) => b !== booking);
  return booking;
});
