import { ofMonth } from "./expenses.js";

/** In cents, per month. */
const BUDGETS = { travel: 200000, meals: 40000, hardware: 150000, training: 100000 };

export function overBudget(month) {
  const spent = Object.fromEntries(Object.keys(BUDGETS).map((category) => [category, 0]));
  for (const { category, amount } of ofMonth(month)) spent[category] += amount;
  return Object.keys(BUDGETS)
    .filter((category) => spent[category] > BUDGETS[category])
    .map((category) => ({ category, budget: BUDGETS[category], spent: spent[category] }));
}
