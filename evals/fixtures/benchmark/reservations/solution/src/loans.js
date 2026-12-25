import { now } from "./clock.js";
import { cancel, putAside, queue } from "./reservations.js";
import { Refused, find, notSuspended } from "./rules.js";
import { books, loans, members, newId } from "./store.js";

const LOAN_DAYS = 21;
const MAX_LOANS = 5;

function dueDate() {
  const date = now();
  date.setUTCDate(date.getUTCDate() + LOAN_DAYS);
  return date.toISOString().slice(0, 10);
}

export const loanOf = (bookId) => [...loans.values()].find((loan) => loan.book === bookId);
export const loansBy = (memberId) => [...loans.values()].filter((loan) => loan.member === memberId);

export function lend(bookId, memberId) {
  const book = find(books, bookId, "book");
  const member = find(members, memberId, "member");
  notSuspended(member);
  if (loanOf(book.id)) throw new Refused(409, "this book is out");
  const waiting = queue(book.id);
  if (waiting.length > 0 && waiting[0].member !== member.id) throw new Refused(409, "this book is kept for someone else");
  if (loansBy(member.id).length >= MAX_LOANS) throw new Refused(409, "this member has 5 books");
  const loan = { id: newId(), book: book.id, member: member.id, due: dueDate(), renewed: false };
  loans.set(loan.id, loan);
  if (waiting.length > 0) cancel(waiting[0].id);
  return loan;
}

export function renew(loanId) {
  const loan = find(loans, loanId, "loan");
  notSuspended(members.get(loan.member));
  if (loan.renewed) throw new Refused(409, "this loan was renewed before");
  if (queue(loan.book).length > 0) throw new Refused(409, "someone is waiting for this book");
  loan.renewed = true;
  loan.due = dueDate();
  return loan;
}

export function bringBack(loanId) {
  const loan = find(loans, loanId, "loan");
  loans.delete(loan.id);
  putAside(loan.book);
}
