import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { today } from "../src/clock.js";
import { server } from "../src/server.js";

let url;
before(async () => {
  await new Promise((done) => server.listen(0, done));
  url = `http://localhost:${server.address().port}`;
});
after(() => server.close());

const call = async (method, path, body) => {
  const res = await fetch(url + path, { method, body: body && JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, body: path.endsWith("/receipt") ? text : JSON.parse(text) };
};

test("an order, its discount and its receipt", async () => {
  const { status, body } = await call("POST", "/orders", { items: [{ product: "rye", count: 2 }], pay: "card", regular: true });
  assert.deepEqual([status, body.discount, body.total], [201, 84, 756]);
  const receipt = await call("GET", `/orders/${body.id}/receipt`);
  assert.equal(receipt.body, "2 x Rye bread  8.40\nRegular's discount  -0.84\nTotal  7.56\nPaid by card  7.56\n");
});

test("money back goes the way it came, and not more than was paid", async () => {
  const before = (await call("GET", "/drawer")).body.cash;
  const { body } = await call("POST", "/orders", { items: [{ product: "coffee", count: 1 }], pay: "cash" });
  assert.equal((await call("POST", `/orders/${body.id}/refund`, { amount: 100 })).status, 200);
  assert.equal((await call("POST", `/orders/${body.id}/refund`, { amount: 181 })).status, 409);
  assert.equal((await call("GET", "/drawer")).body.cash, before + 180);
});

test("the day report adds up", async () => {
  const { body } = await call("GET", `/reports/${today()}`);
  assert.equal(body.byMethod.cash + body.byMethod.card, body.revenue - body.refunded);
});
