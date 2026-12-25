import { getOrder } from "./orders.js";

export const euros = (cents) => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;

export function receipt(id) {
  const order = getOrder(id);
  const lines = order.items.map((line) => `${line.count} x ${line.name}  ${euros(line.amount)}`);
  if (order.discount) lines.push(`Regular's discount  -${euros(order.discount)}`);
  lines.push(`Total  ${euros(order.total)}`, `Paid by ${order.pay}  ${euros(order.total)}`);
  if (order.refunded) lines.push(`Given back  ${euros(order.refunded)}`);
  return `${lines.join("\n")}\n`;
}
