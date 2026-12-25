import { createServer } from "node:http";
import { Refused } from "./errors.js";
import { addItem, changeItem, deleteItem, listItems, lowItems, takeItem } from "./items.js";
import { sync } from "./changes.js";

const routes = [
  ["GET", /^\/items$/, async () => [200, await listItems()]],
  ["POST", /^\/items$/, async (_, body) => [201, await addItem(body)]],
  ["PUT", /^\/items\/([^/]+)$/, async (id, body) => [200, await changeItem(id, body)]],
  ["POST", /^\/items\/([^/]+)\/take$/, async (id, body) => [200, await takeItem(id, body)]],
  ["DELETE", /^\/items\/([^/]+)$/, async (id) => [200, await deleteItem(id)]],
  ["POST", /^\/sync$/, async (_, body) => [200, await sync(body)]],
  ["GET", /^\/low$/, async () => [200, await lowItems()]],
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
    const { pathname } = new URL(req.url, "http://house");
    for (const [method, path, handle] of routes) {
      const match = req.method === method && pathname.match(path);
      if (match) return send(...(await handle(match[1] && decodeURIComponent(match[1]), await readJson(req))));
    }
    send(404, { error: "not found" });
  } catch (error) {
    if (!(error instanceof Refused)) console.error(error);
    send(error.status ?? 500, { error: error.status ? error.message : "something went wrong" });
  }
});

if (process.argv[1] === import.meta.filename) server.listen(process.env.PORT ?? 3000);
