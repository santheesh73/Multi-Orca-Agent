import { createServer } from "node:http";

const USERS = { "token-ann": "ann", "token-bob": "bob", "token-cem": "cem" };
const notes = new Map();
let lastId = 0;

async function readJson(req) {
  let body = "";
  for await (const chunk of req) body += chunk;
  return JSON.parse(body);
}

export const server = createServer(async (req, res) => {
  const send = (status, body) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(body === undefined ? "" : JSON.stringify(body));
  };
  try {
    const user = USERS[(req.headers.authorization ?? "").replace("Bearer ", "")];
    if (!user) return send(401, { error: "log in first" });
    if (req.url === "/notes" && req.method === "GET") {
      return send(200, [...notes.values()].filter((n) => n.owner === user));
    }
    if (req.url === "/notes" && req.method === "POST") {
      const { text } = await readJson(req);
      if (typeof text !== "string") return send(400, { error: "text is missing" });
      const note = { id: ++lastId, owner: user, text };
      notes.set(note.id, note);
      return send(201, note);
    }
    const note = notes.get(Number(req.url.match(/^\/notes\/(\d+)$/)?.[1]));
    if (!note || note.owner !== user) return send(404, { error: "no such note" });
    if (req.method === "GET") return send(200, note);
    if (req.method === "PUT") {
      const { text } = await readJson(req);
      if (typeof text !== "string") return send(400, { error: "text is missing" });
      note.text = text;
      return send(200, note);
    }
    if (req.method === "DELETE") {
      notes.delete(note.id);
      return send(204);
    }
    send(405, { error: "not allowed" });
  } catch (error) {
    send(error instanceof SyntaxError ? 400 : 500, { error: "bad request" });
  }
});

if (process.argv[1] === import.meta.filename) server.listen(process.env.PORT ?? 3000);
