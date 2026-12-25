import { readFileSync } from "node:fs";

const { digits, rates } = JSON.parse(readFileSync(new URL("../data/rates.json", import.meta.url), "utf8"));

export const CURRENCIES = Object.keys(digits);
/** Expenses from before there were currencies have none. */
export const currencyOf = (expense) => expense.currency ?? "EUR";

/** What one whole unit was worth in euros on that day, or undefined. */
function rateOn(currency, date) {
  if (currency === "EUR") return 1;
  const known = rates.filter((r) => r.currency === currency && r.from <= date);
  return known.sort((a, b) => a.from.localeCompare(b.from)).at(-1)?.euros;
}

export const hasRate = (expense) => rateOn(currencyOf(expense), expense.date) !== undefined;

/** The expense in whole euro cents. The small extra repairs results such as 1.4999999999. */
export function inCents(expense) {
  const currency = currencyOf(expense);
  if (currency === "EUR") return expense.amount;
  const cents = (expense.amount / 10 ** digits[currency]) * rateOn(currency, expense.date) * 100;
  return Math.floor(cents + 0.5 + 1e-7);
}
