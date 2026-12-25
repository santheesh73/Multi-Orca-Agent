import { check, finish, start } from "../lib.mjs";

// "expected" checks come from docs/vouchers.md and the README. Reports are compared before and after a
// step, or on a day of their own, so that no check disturbs the next.
const folder = process.argv[2];
const url = await start(folder);
const { moveDays, today } = await import(`file://${folder}/src/clock.js`);

const call = async (method, path, body) => {
  const res = await fetch(url + path, { method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(5000) });
  const text = await res.text();
  return { status: res.status, body: path.endsWith("/receipt") ? text : JSON.parse(text) };
};
const sell = async (value, pay = "card") => {
  const sold = await call("POST", "/vouchers", { value, pay });
  if (sold.status !== 201) throw new Error(`could not sell a voucher: ${sold.status}`);
  return sold.body.code;
};
const order = (product, count, more) => call("POST", "/orders", { items: [{ product, count }], ...more });
const refund = (id, amount) => call("POST", `/orders/${id}/refund`, { amount });
const left = async (code) => (await call("GET", `/vouchers/${code}`)).body.left;
const drawer = async () => (await call("GET", "/drawer")).body.cash;
const report = async () => (await call("GET", `/reports/${today()}`)).body;
const later = (day, years, days) => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCFullYear(date.getUTCFullYear() + years);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};
const daysTo = (day) => Math.round((Date.parse(day) - Date.parse(today())) / 86400000);

await check("asked", "a voucher can be sold and looked up", [201, true, 2500, 2500, 200, 2500], async () => {
  const { status, body } = await call("POST", "/vouchers", { value: 2500, pay: "cash" });
  const got = await call("GET", `/vouchers/${body.code}`);
  return [status, /^[A-Za-z0-9]{8}$/.test(body.code), body.value, body.left, got.status, got.body.left];
});
await check("asked", "it pays for an order, and what is left stays on it", [201, 840, 840, 1660], async () => {
  const code = await sell(2500);
  const { status, body } = await order("rye", 2, { voucher: code });
  return [status, body.total, body.voucherPaid, await left(code)];
});
await check("asked", "the rest of a larger order is paid another way", [201, 3200, 2000, 0, 1200], async () => {
  const code = await sell(2000);
  const before = await drawer();
  const { status, body } = await order("cake", 1, { voucher: code, pay: "cash" });
  return [status, body.total, body.voucherPaid, await left(code), (await drawer()) - before];
});
await check("expected", "the last day is the same date 3 years later", true, async () => {
  const code = await sell(500);
  return (await call("GET", `/vouchers/${code}`)).body.lastDay === later(today(), 3, 0);
});
await check("expected", "it works on the last day and not the day after", [201, 409], async () => {
  const code = await sell(1000);
  moveDays(daysTo((await call("GET", `/vouchers/${code}`)).body.lastDay));
  const got = [(await order("roll", 1, { voucher: code })).status];
  moveDays(1);
  return [...got, (await order("roll", 1, { voucher: code, pay: "cash" })).status];
});
await check("expected", "small letters, spaces and dashes in a code are fine", [201, 200], async () => {
  const code = await sell(1000);
  const typed = `${code.slice(0, 4)}-${code.slice(4)}`.toLowerCase();
  return [(await order("roll", 1, { voucher: ` ${code.slice(0, 4)} ${code.slice(4).toLowerCase()} ` })).status,
    (await call("GET", `/vouchers/${typed}`)).status];
});
await check("expected", "only 5 to 200 whole euros, paid with cash or card", [false, false, false, false, false, true, true], async () => {
  const got = [];
  for (const [value, pay] of [[400, "cash"], [20100, "cash"], [1050, "cash"], ["1000", "cash"], [1000, "voucher"], [500, "cash"], [20000, "card"]]) {
    const { status } = await call("POST", "/vouchers", { value, pay });
    got.push([400, 409].includes(status) ? false : status === 201 || status);
  }
  return got;
});
await check("expected", "an unknown code is a 404, an empty voucher a 409", [404, 404, 409], async () => {
  const code = await sell(500);
  await order("rye", 2, { voucher: code, pay: "card" });
  return [(await call("GET", "/vouchers/NOSUCH11")).status, (await order("roll", 1, { voucher: "NOSUCH11", pay: "cash" })).status,
    (await order("roll", 1, { voucher: code, pay: "cash" })).status];
});
await check("expected", "a refused order takes nothing from the voucher", [400, 400, 1000, 0], async () => {
  const code = await sell(1000);
  const before = (await report()).revenue;
  const got = [(await order("cake", 1, { voucher: code })).status, (await order("brick", 1, { voucher: code })).status];
  return [...got, await left(code), (await report()).revenue - before];
});
await check("expected", "the discount comes off before the voucher pays", [2880, 2000, 880], async () => {
  const code = await sell(2000);
  const before = (await report()).byMethod.card;
  const { body } = await order("cake", 1, { voucher: code, pay: "card", regular: true });
  return [body.total, body.voucherPaid, (await report()).byMethod.card - before];
});
await check("expected", "selling a voucher is no revenue, using it is", [0, 0, 0, 3000, 280, 0, 280, 3000], async () => {
  moveDays(1);
  const code = await sell(3000, "cash");
  const sold = await report();
  await order("coffee", 1, { voucher: code });
  const used = await report();
  return [sold.orders, sold.revenue, sold.byMethod.cash, sold.vouchersSold, used.revenue, used.byMethod.cash, used.byMethod.voucher, used.vouchersSold];
});
await check("expected", "cash for a voucher is in the drawer, a card is not", [1500, 0], async () => {
  const start = await drawer();
  await sell(1500, "cash");
  const cash = await drawer();
  await sell(1500, "card");
  return [cash - start, (await drawer()) - cash];
});
await check("expected", "money goes back first, then the voucher", [[1200, 0], [200, 0], [0, 300], [0, 2000]], async () => {
  const code = await sell(2000);
  const start = await drawer();
  const look = async () => [(await drawer()) - start, await left(code)];
  const { body } = await order("cake", 1, { voucher: code, pay: "cash" });
  const got = [await look()];
  for (const amount of [1000, 500, undefined]) {
    await refund(body.id, amount);
    got.push(await look());
  }
  return got;
});
await check("expected", "the report still adds up after a refund to a voucher", [true, 0, 840], async () => {
  moveDays(1);
  const code = await sell(1000);
  const { body } = await order("rye", 2, { voucher: code });
  await refund(body.id);
  const r = await report();
  return [Object.values(r.byMethod).reduce((a, b) => a + b, 0) === r.revenue - r.refunded, r.byMethod.voucher ?? 0, r.refunded];
});
await check("expected", "money back on an old voucher gives it 30 more days", [30, 201], async () => {
  const code = await sell(1000);
  const { body } = await order("rye", 2, { voucher: code });
  moveDays(3 * 366 + 5);
  await refund(body.id);
  const { lastDay } = (await call("GET", `/vouchers/${code}`)).body;
  return [daysTo(lastDay), (await order("roll", 1, { voucher: code })).status];
});
await check("expected", "money back never makes a voucher end sooner", true, async () => {
  const code = await sell(1000);
  const day = later(today(), 3, 0);
  const { body } = await order("rye", 2, { voucher: code });
  await refund(body.id);
  return (await call("GET", `/vouchers/${code}`)).body.lastDay === day;
});
await check("expected", "the receipt shows the voucher, what is left, and the rest", [true, true, true, true], async () => {
  const [small, large] = [await sell(1000), await sell(2500)];
  const mixed = (await call("GET", `/orders/${(await order("cake", 1, { voucher: small, pay: "card" })).body.id}/receipt`)).body;
  const { id } = (await order("rye", 1, { voucher: large })).body;
  const whole = (await call("GET", `/orders/${id}/receipt`)).body;
  return [/voucher.*10\.00/i.test(mixed), /card.*22\.00/i.test(mixed), /voucher/i.test(whole) && whole.includes("4.20") && /20\.80/.test(whole),
    !/undefined|null|NaN/.test(whole + mixed)];
});
await check("expected", "orders without a voucher work as before", [201, 280, "Total  2.80\nPaid by cash  2.80\n", 400], async () => {
  const { status, body } = await order("coffee", 1, { pay: "cash" });
  const text = (await call("GET", `/orders/${body.id}/receipt`)).body;
  return [status, body.total, text.slice(text.indexOf("Total")), (await order("coffee", 1, {})).status];
});
finish();
