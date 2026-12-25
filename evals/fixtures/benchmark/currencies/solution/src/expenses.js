import { CURRENCIES, currencyOf, hasRate, inCents } from "./money.js";
import { load, save } from "./store.js";

export const CATEGORIES = ["travel", "meals", "hardware", "training"];
const FREE_LIMIT = 50000;
const FIELDS = ["person", "date", "category", "amount", "currency"];

export class Wrong extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function validate(expense, others) {
  const { person, date, category, amount } = expense;
  if (typeof person !== "string" || !person) throw new Wrong(400, "person is missing");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) throw new Wrong(400, "date must be YYYY-MM-DD");
  if (!CATEGORIES.includes(category)) throw new Wrong(400, `category must be one of ${CATEGORIES.join(", ")}`);
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Wrong(400, "amount must be a whole number above 0");
  if (!CURRENCIES.includes(expense.currency ?? "EUR")) throw new Wrong(400, `currency must be one of ${CURRENCIES.join(", ")}`);
  if (!hasRate(expense)) throw new Wrong(400, "there is no rate for this currency on this date");
  if (others.some((other) => FIELDS.every((field) => field === "currency" ? currencyOf(other) === currencyOf(expense) : other[field] === expense[field]))) {
    throw new Wrong(400, "this expense was entered before");
  }
}

const statusFor = (expense) => (inCents(expense) > FREE_LIMIT ? "waiting" : "ok");
const pick = (input) => Object.fromEntries(FIELDS.filter((f) => input?.[f] !== undefined).map((f) => [f, input[f]]));

function find(expenses, id) {
  const expense = expenses.find((e) => e.id === id);
  if (!expense) throw new Wrong(404, "no such expense");
  return expense;
}

export function add(input) {
  const expenses = load();
  const expense = { id: Math.max(0, ...expenses.map((e) => e.id)) + 1, currency: "EUR", ...pick(input) };
  validate(expense, expenses);
  expense.status = statusFor(expense);
  save([...expenses, expense]);
  return expense;
}

export function change(id, input) {
  const expenses = load();
  const expense = find(expenses, id);
  const changed = { ...expense, ...pick(input) };
  validate(changed, expenses.filter((e) => e !== expense));
  changed.status = statusFor(changed);
  save(expenses.map((e) => (e === expense ? changed : e)));
  return changed;
}

export function approve(id) {
  const expenses = load();
  const expense = find(expenses, id);
  expense.status = "approved";
  save(expenses);
  return expense;
}

export const ofPerson = (person) => load().filter((e) => e.person === person);
export const ofMonth = (month) => load().filter((e) => e.date.startsWith(`${month}-`));
