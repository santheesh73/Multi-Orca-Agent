import { ofMonth } from "./expenses.js";
import { inCents } from "./money.js";

function sumBy(expenses, field) {
  const totals = {};
  for (const e of expenses) totals[e[field]] = (totals[e[field]] ?? 0) + inCents(e);
  return totals;
}

export function monthReport(month) {
  const expenses = ofMonth(month);
  return {
    month,
    count: expenses.length,
    total: expenses.reduce((sum, e) => sum + inCents(e), 0),
    perPerson: sumBy(expenses, "person"),
    perCategory: sumBy(expenses, "category"),
    largest: expenses.reduce((top, e) => (top && inCents(top) >= inCents(e) ? top : e), null)?.id ?? null,
  };
}
