import { today } from "./clock.js";
import { Refused } from "./errors.js";
import { METHODS } from "./methods.js";
import { moves, newId, orders, products } from "./store.js";
import { usable } from "./vouchers.js";

export function getOrder(id) {
  const order = orders.get(Number(id));
  if (!order) throw new Refused(404, "no such order");
  return order;
}

function price(items) {
  if (!Array.isArray(items) || items.length === 0) throw new Refused(400, "an order needs items");
  return items.map(({ product, count } = {}) => {
    const found = products.get(product);
    if (!found) throw new Refused(400, `we do not sell ${product}`);
    if (!Number.isInteger(count) || count < 1) throw new Refused(400, "count must be 1 or more");
    return { product, name: found.name, count, amount: found.price * count };
  });
}

export function addOrder({ items, pay, regular = false, voucher }) {
  const lines = price(items);
  const sum = lines.reduce((total, line) => total + line.amount, 0);
  const discount = regular === true ? Math.round(sum / 10) : 0;
  const total = sum - discount;
  const used = voucher === undefined ? null : usable(voucher);
  const voucherPaid = used ? Math.min(used.left, total) : 0;
  const rest = total - voucherPaid;
  if (rest > 0 && !METHODS.includes(pay)) throw new Refused(400, "pay must be cash or card");
  const order = { id: newId(), day: today(), items: lines, discount, total, pay: rest > 0 ? pay : undefined, refunded: 0 };
  if (used) {
    used.left -= voucherPaid;
    Object.assign(order, { voucher: used.code, voucherPaid, voucherLeft: used.left });
    moves.push({ day: order.day, kind: "order", order: order.id, method: "voucher", amount: voucherPaid });
  }
  orders.set(order.id, order);
  if (rest > 0) moves.push({ day: order.day, kind: "order", order: order.id, method: pay, amount: rest });
  return order;
}
