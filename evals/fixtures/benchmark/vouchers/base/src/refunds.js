import { today } from "./clock.js";
import { Refused } from "./errors.js";
import { getOrder } from "./orders.js";
import { moves } from "./store.js";

export function refund(id, { amount }) {
  const order = getOrder(id);
  const open = order.total - order.refunded;
  const back = amount === undefined ? open : amount;
  if (!Number.isInteger(back) || back < 0) throw new Refused(400, "amount must be a whole number of cents");
  if (back === 0 || back > open) throw new Refused(409, `only ${open} can be given back`);
  order.refunded += back;
  moves.push({ day: today(), kind: "refund", order: order.id, method: order.pay, amount: back });
  return order;
}
