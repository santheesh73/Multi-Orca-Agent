import { loanOf } from "./loans.js";
import { books } from "./store.js";

export const listBooks = () => [...books.values()].map((book) => ({ ...book, available: !loanOf(book.id) }));
