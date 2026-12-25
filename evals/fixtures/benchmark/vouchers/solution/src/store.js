export const products = new Map(
  [
    { id: "rye", name: "Rye bread", price: 420 },
    { id: "roll", name: "Roll", price: 65 },
    { id: "cake", name: "Birthday cake", price: 3200 },
    { id: "coffee", name: "Coffee", price: 280 },
  ].map((product) => [product.id, product]),
);
export const orders = new Map();
export const vouchers = new Map();
/** Money that moved: { day, kind: "order" | "refund" | "voucher", order, method, amount }. */
export const moves = [];

let lastId = 0;
export const newId = () => ++lastId;
