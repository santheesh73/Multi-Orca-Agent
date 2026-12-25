import { METHODS } from "./methods.js";
import { moves } from "./store.js";

const sum = (list) => list.reduce((total, move) => total + move.amount, 0);
const net = (list) => sum(list.filter((m) => m.kind === "order")) - sum(list.filter((m) => m.kind === "refund"));

export function dayReport(day) {
  const list = moves.filter((move) => move.day === day);
  const sold = list.filter((move) => move.kind === "order");
  return {
    day,
    orders: new Set(sold.map((move) => move.order)).size,
    revenue: sum(sold),
    refunded: sum(list.filter((move) => move.kind === "refund")),
    byMethod: Object.fromEntries(["cash", "card", "voucher"].map((method) => [method, net(list.filter((m) => m.method === method))])),
    vouchersSold: sum(list.filter((move) => move.kind === "voucher")),
  };
}

export const drawer = () => ({
  cash: net(moves.filter((m) => m.method === "cash")) + sum(moves.filter((m) => m.method === "cash" && m.kind === "voucher")),
});
