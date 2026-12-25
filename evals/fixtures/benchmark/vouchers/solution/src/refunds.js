import { today } from "./clock.js";
import { Refused } from "./errors.js";
import { getOrder } from "./orders.js";
import { moves } from "./store.js";
import { putBack } from "./vouchers.js";

export function refund(id, { amount }) {
  const order = getOrder(id);
  const open = order.total - order.refunded;
  const back = amount === undefined ? open : amount;
  if (!Number.isInteger(back) || back < 0) throw new Refused(400, "amount must be a whole number of cents");
  if (back === 0 || back > open) throw new Refused(409, `only ${open} can be given back`);
  const money = Math.min(back, Math.max(0, order.total - (order.voucherPaid ?? 0) - order.refunded));
  order.refunded += back;
  const move = { day: today(), kind: "refund", order: order.id };
  if (money > 0) moves.push({ ...move, method: order.pay, amount: money });
  if (back > money) {
    putBack(order.voucher, back - money);
    moves.push({ ...move, method: "voucher", amount: back - money });
  }
  return order;
}
