import { createServer } from "node:http";
import { overBudget } from "./budgets.js";
import { Wrong, add, approve, change, ofPerson } from "./expenses.js";
import { payments } from "./payments.js";
import { monthReport } from "./reports.js";

const routes = [
  ["POST", /^\/expenses$/, (_, body) => [201, add(body)]],
  ["PUT", /^\/expenses\/(\d+)$/, (id, body) => [200, change(Number(id), body)]],
  ["GET", /^\/expenses\?person=([^&]+)$/, (person) => [200, ofPerson(decodeURIComponent(person))]],
  ["POST", /^\/expenses\/(\d+)\/approve$/, (id) => [200, approve(Number(id))]],
  ["GET", /^\/reports\/(\d{4}-\d{2})$/, (month) => [200, monthReport(month)]],
  ["GET", /^\/budgets\/(\d{4}-\d{2})$/, (month) => [200, overBudget(month)]],
  ["GET", /^\/payments\/(\d{4}-\d{2})\.csv$/, (month) => [200, payments(month)]],
];

async function readJson(req) {
  let text = "";
  for await (const chunk of req) text += chunk;
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new Wrong(400, "the body is not JSON");
  }
}

export const server = createServer(async (req, res) => {
  const send = (status, body) => {
    const csv = typeof body === "string";
    res.writeHead(status, { "content-type": csv ? "text/csv" : "application/json" });
    res.end(csv ? body : JSON.stringify(body));
  };
  try {
    for (const [method, path, handle] of routes) {
      const match = req.method === method && req.url.match(path);
      if (match) return send(...handle(match[1], await readJson(req)));
    }
    send(404, { error: "not found" });
  } catch (error) {
    if (!(error instanceof Wrong)) console.error(error);
    send(error.status ?? 500, { error: error.status ? error.message : "something went wrong" });
  }
});

if (process.argv[1] === import.meta.filename) server.listen(process.env.PORT ?? 3000);
