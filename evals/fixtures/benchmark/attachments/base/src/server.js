import { createServer } from "node:http";

const tickets = [
  { id: 1, title: "Printer is on fire" },
  { id: 2, title: "Door does not close" },
];

export const server = createServer((req, res) => {
  const send = (status, body) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  };
  if (req.method === "GET" && req.url === "/tickets") return send(200, tickets);
  send(404, { error: "not found" });
});

if (process.argv[1] === import.meta.filename) server.listen(process.env.PORT ?? 3000);
