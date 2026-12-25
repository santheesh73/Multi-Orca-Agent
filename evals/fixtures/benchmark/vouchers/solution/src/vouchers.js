import { randomInt } from "node:crypto";
import { now, today } from "./clock.js";
import { Refused } from "./errors.js";
import { METHODS } from "./methods.js";
import { moves, vouchers } from "./store.js";

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join("");

function inDays(days) {
  const date = now();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function sell({ value, pay }) {
  if (!Number.isInteger(value) || value % 100 !== 0 || value < 500 || value > 20000) {
    throw new Refused(400, "value must be 5 to 200 whole euros, in cents");
  }
  if (!METHODS.includes(pay)) throw new Refused(400, "pay must be cash or card");
  let code = newCode();
  while (vouchers.has(code)) code = newCode();
  const last = now();
  last.setUTCFullYear(last.getUTCFullYear() + 3);
  const voucher = { code, value, left: value, lastDay: last.toISOString().slice(0, 10) };
  vouchers.set(code, voucher);
  moves.push({ day: today(), kind: "voucher", method: pay, amount: value });
  return voucher;
}

export function getVoucher(typed) {
  if (typeof typed !== "string") throw new Refused(400, "voucher must be a code");
  const voucher = vouchers.get(typed.replace(/[\s-]/g, "").toUpperCase());
  if (!voucher) throw new Refused(404, "no such voucher");
  return voucher;
}

export function usable(typed) {
  const voucher = getVoucher(typed);
  if (voucher.lastDay < today()) throw new Refused(409, "this voucher is too old");
  if (voucher.left === 0) throw new Refused(409, "this voucher is empty");
  return voucher;
}

export function putBack(code, amount) {
  const voucher = vouchers.get(code);
  voucher.left += amount;
  const soonest = inDays(30);
  if (voucher.lastDay < soonest) voucher.lastDay = soonest;
}
