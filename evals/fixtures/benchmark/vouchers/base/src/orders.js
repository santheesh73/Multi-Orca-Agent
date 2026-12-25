import { today } from "./clock.js";
import { Refused } from "./errors.js";
import { moves, newId, orders, products } from "./store.js";

export const METHODS = ["cash", "card"];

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

export function addOrder({ items, pay, regular = false }) {
  const lines = price(items);
  if (!METHODS.includes(pay)) throw new Refused(400, "pay must be cash or card");
  const sum = lines.reduce((total, line) => total + line.amount, 0);
  const discount = regular === true ? Math.round(sum / 10) : 0;
  const order = { id: newId(), day: today(), items: lines, discount, total: sum - discount, pay, refunded: 0 };
  orders.set(order.id, order);
  moves.push({ day: order.day, kind: "order", order: order.id, method: pay, amount: order.total });
  return order;
}
