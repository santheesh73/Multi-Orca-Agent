import { createServer } from "node:http";
import { addBooking, changeBooking, deleteBooking, listBookings } from "./bookings.js";
import { Refused } from "./errors.js";
import { door, minutesOf } from "./reports.js";
import { addSeries, cancelDate, changeDate, changeFrom, endFrom } from "./series.js";
import { addRoom, deleteRoom, freeRooms, listRooms } from "./rooms.js";

const routes = [
  ["GET", /^\/rooms$/, async () => [200, await listRooms()]],
  ["POST", /^\/rooms$/, async (_, body) => [201, await addRoom(body)]],
  ["DELETE", /^\/rooms\/(\d+)$/, async ([id]) => [200, await deleteRoom(id)]],
  ["GET", /^\/bookings$/, async (_, body, query) => [200, await listBookings(query)]],
  ["POST", /^\/bookings$/, async (_, body) => [201, await addBooking(body)]],
  ["PUT", /^\/bookings\/(\d+)$/, async ([id], body) => [200, await changeBooking(id, body)]],
  ["DELETE", /^\/bookings\/(\d+)$/, async ([id]) => [200, await deleteBooking(id)]],
  ["POST", /^\/series$/, async (_, body) => [201, await addSeries(body)]],
  ["PUT", /^\/series\/(\d+)\/dates\/([^/]+)$/, async ([id, date], body) => [200, await changeDate(id, date, body)]],
  ["DELETE", /^\/series\/(\d+)\/dates\/([^/]+)$/, async ([id, date]) => [200, await cancelDate(id, date)]],
  ["PUT", /^\/series\/(\d+)\/from\/([^/]+)$/, async ([id, date], body) => [200, await changeFrom(id, date, body)]],
  ["DELETE", /^\/series\/(\d+)\/from\/([^/]+)$/, async ([id, date]) => [200, await endFrom(id, date)]],
  ["GET", /^\/free$/, async (_, body, query) => [200, await freeRooms(query)]],
  ["GET", /^\/door$/, async () => [200, await door()]],
  ["GET", /^\/months\/(\d{4}-\d\d)\/minutes$/, async ([month]) => [200, await minutesOf(month)]],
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
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  };
  try {
    const { pathname, searchParams } = new URL(req.url, "http://house");
    for (const [method, path, handle] of routes) {
      const match = req.method === method && pathname.match(path);
      if (match) return send(...(await handle(match.slice(1), await readJson(req), Object.fromEntries(searchParams))));
    }
    send(404, { error: "not found" });
  } catch (error) {
    if (!(error instanceof Refused)) console.error(error);
    send(error.status ?? 500, { error: error.status ? error.message : "something went wrong", ...error.more });
  }
});

if (process.argv[1] === import.meta.filename) server.listen(process.env.PORT ?? 3000);
