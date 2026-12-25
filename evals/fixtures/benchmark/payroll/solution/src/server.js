import { createServer } from "node:http";
import { Refused } from "./errors.js";
import { closeMonth, monthCsv, monthPay } from "./pay.js";
import { addPerson, addWage, leave, listPeople } from "./people.js";
import { addShift, changeShift, deleteShift, listShifts } from "./shifts.js";

const routes = [
  ["GET", /^\/people$/, async () => [200, await listPeople()]],
  ["POST", /^\/people$/, async (_, body) => [201, await addPerson(body)]],
  ["POST", /^\/people\/(\d+)\/wages$/, async (id, body) => [201, await addWage(id, body)]],
  ["DELETE", /^\/people\/(\d+)$/, async (id) => [200, await leave(id)]],
  ["GET", /^\/shifts\?person=(\d+)$/, async (id) => [200, await listShifts(id)]],
  ["POST", /^\/shifts$/, async (_, body) => [201, await addShift(body)]],
  ["PUT", /^\/shifts\/(\d+)$/, async (id, body) => [200, await changeShift(id, body)]],
  ["DELETE", /^\/shifts\/(\d+)$/, async (id) => [200, await deleteShift(id)]],
  ["GET", /^\/months\/([^/]+)\/pay$/, async (month) => [200, await monthPay(month)]],
  ["GET", /^\/months\/([^/]+)\/pay\.csv$/, async (month) => [200, await monthCsv(month)]],
  ["POST", /^\/months\/([^/]+)\/close$/, async (month) => [200, await closeMonth(month)]],
];

async function readJson(req) {
  const parts = [];
  for await (const part of req) parts.push(part);
  if (!parts.length) return {};
  try {
    return Object(JSON.parse(Buffer.concat(parts).toString()));
  } catch {
    throw new Refused(400, "the body is not JSON");
  }
}

export const server = createServer(async (req, res) => {
  const send = (status, body) => {
    const text = typeof body === "string";
    res.writeHead(status, { "content-type": text ? "text/csv; charset=utf-8" : "application/json" });
    res.end(text ? body : JSON.stringify(body));
  };
  try {
    for (const [method, path, handle] of routes) {
      const match = req.method === method && req.url.match(path);
      if (match) return send(...(await handle(match[1], await readJson(req))));
    }
    send(404, { error: "not found" });
  } catch (error) {
    if (!(error instanceof Refused)) console.error(error);
    send(error.status ?? 500, { error: error.status ? error.message : "something went wrong" });
  }
});

if (process.argv[1] === import.meta.filename) server.listen(process.env.PORT ?? 3000);
