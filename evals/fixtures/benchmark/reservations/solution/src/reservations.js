import { now } from "./clock.js";
import { loanOf } from "./loans.js";
import { Refused, find, notSuspended } from "./rules.js";
import { books, members, newId, reservations } from "./store.js";

const HOLD_MS = 3 * 24 * 60 * 60 * 1000;
const MAX_RESERVATIONS = 3;

/** The queue of a book, first in line first. `heldSince` is when the book was put aside for that person. */
export function queue(bookId) {
  const waiting = [...reservations.values()].filter((r) => r.book === bookId);
  if (loanOf(bookId)) return waiting;
  while (waiting.length > 0) {
    const first = waiting[0];
    const end = first.heldSince + HOLD_MS;
    if (now().getTime() < end) break;
    reservations.delete(first.id);
    waiting.shift();
    if (waiting[0]) waiting[0].heldSince = end;
  }
  return waiting;
}

/** Put the book aside for the first in the queue, from now. */
export function putAside(bookId) {
  const first = [...reservations.values()].find((r) => r.book === bookId);
  if (first && !loanOf(bookId)) first.heldSince ??= now().getTime();
}

export function reserve(bookId, memberId) {
  const book = find(books, bookId, "book");
  const member = find(members, memberId, "member");
  notSuspended(member);
  for (const id of books.keys()) queue(id);
  const loan = loanOf(book.id);
  if (loan?.member === member.id) throw new Refused(409, "this member has the book");
  if (!loan && queue(book.id).length === 0) throw new Refused(409, "this book is available");
  const own = [...reservations.values()].filter((r) => r.member === member.id);
  if (own.some((r) => r.book === book.id)) throw new Refused(409, "this member is in the queue");
  if (own.length >= MAX_RESERVATIONS) throw new Refused(409, "this member has 3 reservations");
  const reservation = { id: newId(), book: book.id, member: member.id };
  reservations.set(reservation.id, reservation);
  return view(reservation);
}

const view = ({ id, book, member }) => ({ id, book, member });

export const waitingFor = (bookId) => queue(find(books, bookId, "book").id).map(view);

export function cancel(id) {
  const { book } = find(reservations, id, "reservation");
  queue(book);
  reservations.delete(id);
  putAside(book);
}

export function forget(memberId) {
  for (const r of [...reservations.values()]) if (r.member === memberId) cancel(r.id);
}
