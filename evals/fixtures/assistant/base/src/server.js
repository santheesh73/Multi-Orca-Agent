import { createServer } from "node:http";
import { articles } from "./articles.js";

export const server = createServer((req, res) => {
  const send = (status, body) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  };
  if (req.method === "GET" && req.url === "/articles") {
    return send(200, articles.map(({ id, title }) => ({ id, title })));
  }
  send(404, { error: "not found" });
});

if (process.argv[1] === import.meta.filename) server.listen(process.env.PORT ?? 3000);
