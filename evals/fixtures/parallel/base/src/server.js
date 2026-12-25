import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { kmToMiles } from "./convert.js";

const FILES = { "/": ["index.html", "text/html"], "/app.js": ["app.js", "text/javascript"] };

export const server = createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, "http://localhost");
  if (FILES[pathname]) {
    const [name, type] = FILES[pathname];
    res.writeHead(200, { "content-type": `${type}; charset=utf-8` });
    return res.end(await readFile(new URL(`../public/${name}`, import.meta.url)));
  }
  if (pathname === "/convert") {
    const result = kmToMiles(Number(searchParams.get("value")));
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ result }));
  }
  res.writeHead(404, { "content-type": "application/json" });
  res.end(JSON.stringify({ error: "not found" }));
});

if (process.argv[1] === import.meta.filename) server.listen(process.env.PORT ?? 3000);
