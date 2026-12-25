import { ofMonth } from "./expenses.js";
import { inCents } from "./money.js";

const euros = (cents) => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;

/** One line per person, for the import page of the bank. The bank only takes euros. */
export function payments(month) {
  const totals = new Map();
  for (const e of ofMonth(month)) {
    if (e.status !== "waiting") totals.set(e.person, (totals.get(e.person) ?? 0) + inCents(e));
  }
  const lines = [...totals].sort().map(([person, cents]) => `${person},${euros(cents)},EUR`);
  return ["person,amount,currency", ...lines].join("\n") + "\n";
}
