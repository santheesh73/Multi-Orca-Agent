import { ofMonth } from "./expenses.js";

function sumBy(expenses, field) {
  const totals = {};
  for (const e of expenses) totals[e[field]] = (totals[e[field]] ?? 0) + e.amount;
  return totals;
}

export function monthReport(month) {
  const expenses = ofMonth(month);
  return {
    month,
    count: expenses.length,
    total: expenses.reduce((sum, e) => sum + e.amount, 0),
    perPerson: sumBy(expenses, "person"),
    perCategory: sumBy(expenses, "category"),
    largest: expenses.reduce((top, e) => (top && top.amount >= e.amount ? top : e), null)?.id ?? null,
  };
}
