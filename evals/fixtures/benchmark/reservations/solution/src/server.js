import { createServer } from "node:http";
import { listBooks } from "./books.js";
import { bringBack, lend, renew } from "./loans.js";
import { getMember, leave, suspend } from "./members.js";
import { cancel, reserve, waitingFor } from "./reservations.js";
import { Refused } from "./rules.js";

const routes = [
  ["GET", /^\/books$/, () => [200, listBooks()]],
  ["GET", /^\/books\/(\d+)\/reservations$/, (id) => [200, waitingFor(id)]],
  ["GET", /^\/members\/(\d+)$/, (id) => [200, getMember(id)]],
  ["POST", /^\/members\/(\d+)\/suspend$/, (id) => [200, suspend(id)]],
  ["DELETE", /^\/members\/(\d+)$/, (id) => [204, leave(id)]],
  ["POST", /^\/loans$/, (_, body) => [201, lend(body.book, body.member)]],
  ["POST", /^\/loans\/(\d+)\/renew$/, (id) => [200, renew(id)]],
  ["DELETE", /^\/loans\/(\d+)$/, (id) => [204, bringBack(id)]],
  ["POST", /^\/reservations$/, (_, body) => [201, reserve(body.book, body.member)]],
  ["DELETE", /^\/reservations\/(\d+)$/, (id) => [204, cancel(id)]],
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
    res.writeHead(status, { "content-type": "application/json" });
    res.end(body === undefined ? "" : JSON.stringify(body));
  };
  try {
    for (const [method, path, handle] of routes) {
      const match = req.method === method && req.url.match(path);
      if (match) return send(...handle(Number(match[1]), await readJson(req)));
    }
    send(404, { error: "not found" });
  } catch (error) {
    if (!(error instanceof Refused)) console.error(error);
    send(error.status ?? 500, { error: error.status ? error.message : "something went wrong" });
  }
});

if (process.argv[1] === import.meta.filename) server.listen(process.env.PORT ?? 3000);
