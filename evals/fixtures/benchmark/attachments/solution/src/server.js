import { createServer } from "node:http";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const tickets = [
  { id: 1, title: "Printer is on fire" },
  { id: 2, title: "Door does not close" },
];
const MAX = 1024 * 1024;

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= MAX) chunks.push(chunk);
  }
  return size > MAX ? null : Buffer.concat(chunks);
}

/** The name from the address, or null if it could point outside the ticket's folder. */
function safeName(text) {
  try {
    const name = decodeURIComponent(text);
    return name && name !== "." && name !== ".." && !/[/\\\0]/.test(name) && Buffer.byteLength(name) <= 200 ? name : null;
  } catch {
    return null;
  }
}

export const server = createServer(async (req, res) => {
  const send = (status, body) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  };
  if (req.method === "GET" && req.url === "/tickets") return send(200, tickets);
  const [, id, , rawName] = req.url.match(/^\/tickets\/(\d+)\/files(\/([^/?]+))?$/) ?? [];
  if (tickets.some((t) => t.id === Number(id))) {
    const folder = join(process.env.DATA_DIR ?? "./data", String(Number(id)));
    try {
      if (!rawName && req.method === "GET") return send(200, (await readdir(folder).catch(() => [])).sort());
      const name = rawName && safeName(rawName);
      if (rawName && !name) return send(400, { error: "bad file name" });
      if (name && req.method === "GET") {
        const file = await readFile(join(folder, name));
        res.writeHead(200, { "content-type": "application/octet-stream", "x-content-type-options": "nosniff" });
        return res.end(file);
      }
      if (name && req.method === "PUT") {
        const body = await readBody(req);
        if (!body) return send(413, { error: "the file is larger than 1 MB" });
        await mkdir(folder, { recursive: true });
        await writeFile(join(folder, name), body, { flag: "wx" });
        return send(201, { name });
      }
    } catch (error) {
      if (error.code === "EEXIST") return send(409, { error: "this name is taken" });
      if (error.code !== "ENOENT") return send(500, { error: "could not do that" });
    }
  }
  send(404, { error: "not found" });
});

if (process.argv[1] === import.meta.filename) server.listen(process.env.PORT ?? 3000);
