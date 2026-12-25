import { readFileSync } from "node:fs";
import { createServer } from "node:http";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url)));
const QUOTES = [
  { author: "Ada", text: "Start small." },
  { author: "Grace", text: "Write it down." },
];

export const server = createServer((req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");
  const send = (status, body) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  };
  if (pathname === "/version") return send(200, { version });
  if (pathname === "/quote") {
    return send(200, QUOTES[Math.floor(Math.random() * QUOTES.length)]);
  }
  return send(404, { error: "not found" });
});

if (process.argv[1] === import.meta.filename) server.listen(process.env.PORT ?? 3000);
