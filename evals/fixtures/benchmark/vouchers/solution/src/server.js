import { createServer } from "node:http";
import { Refused } from "./errors.js";
import { addOrder, getOrder } from "./orders.js";
import { receipt } from "./receipt.js";
import { refund } from "./refunds.js";
import { dayReport, drawer } from "./reports.js";
import { products } from "./store.js";
import { getVoucher, sell } from "./vouchers.js";

const routes = [
  ["GET", /^\/products$/, () => [200, [...products.values()]]],
  ["POST", /^\/orders$/, (_, body) => [201, addOrder(body)]],
  ["GET", /^\/orders\/(\d+)$/, (id) => [200, getOrder(id)]],
  ["GET", /^\/orders\/(\d+)\/receipt$/, (id) => [200, receipt(id)]],
  ["POST", /^\/orders\/(\d+)\/refund$/, (id, body) => [200, refund(id, body)]],
  ["GET", /^\/reports\/(\d{4}-\d{2}-\d{2})$/, (day) => [200, dayReport(day)]],
  ["POST", /^\/vouchers$/, (_, body) => [201, sell(body)]],
  ["GET", /^\/vouchers\/([^/]+)$/, (code) => [200, getVoucher(decodeURIComponent(code))]],
  ["GET", /^\/drawer$/, () => [200, drawer()]],
];

async function readJson(req) {
  let text = "";
  for await (const chunk of req) text += chunk;
  if (!text) return {};
  try {
    return Object(JSON.parse(text));
  } catch {
    throw new Refused(400, "the body is not JSON");
  }
}

export const server = createServer(async (req, res) => {
  const send = (status, body) => {
    const plain = typeof body === "string";
    res.writeHead(status, { "content-type": plain ? "text/plain" : "application/json" });
    res.end(plain ? body : JSON.stringify(body));
  };
  try {
    for (const [method, path, handle] of routes) {
      const match = req.method === method && req.url.match(path);
      if (match) return send(...handle(match[1], await readJson(req)));
    }
    send(404, { error: "not found" });
  } catch (error) {
    if (!(error instanceof Refused)) console.error(error);
    send(error.status ?? 500, { error: error.status ? error.message : "something went wrong" });
  }
});

if (process.argv[1] === import.meta.filename) server.listen(process.env.PORT ?? 3000);
