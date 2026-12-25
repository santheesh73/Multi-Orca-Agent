import { loanOf } from "./loans.js";
import { queue } from "./reservations.js";
import { books } from "./store.js";

export const listBooks = () =>
  [...books.values()].map((book) => ({ ...book, available: !loanOf(book.id) && queue(book.id).length === 0 }));
