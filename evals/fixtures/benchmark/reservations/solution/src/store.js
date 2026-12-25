const list = (rows) => new Map(rows.map((row) => [row.id, row]));

export const books = list([
  { id: 1, title: "The Lighthouse" },
  { id: 2, title: "Bread at Home" },
  { id: 3, title: "A Short History of Rain" },
  { id: 4, title: "Knots" },
  { id: 5, title: "The Third Bell" },
  { id: 6, title: "Winter Birds" },
]);
export const members = list(
  ["Ada", "Ben", "Cleo", "Dan", "Eve", "Finn"].map((name, i) => ({ id: i + 1, name, suspended: false })),
);
export const loans = new Map();
export const reservations = new Map();

let lastId = 0;
export const newId = () => ++lastId;
