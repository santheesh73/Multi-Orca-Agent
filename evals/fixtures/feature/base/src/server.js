import { createServer } from "node:http";
import { addNote, listNotes } from "./notes.js";

function send(res, status, body) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export const server = createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");
  if (pathname !== "/notes") return send(res, 404, { error: "not found" });
  if (req.method === "GET") return send(res, 200, listNotes());
  if (req.method === "POST") {
    const body = await readJson(req);
    if (typeof body?.text !== "string" || body.text.trim() === "") {
      return send(res, 400, { error: "text is required" });
    }
    return send(res, 201, addNote(body.text));
  }
  return send(res, 405, { error: "method not allowed" });
});

if (process.argv[1] === import.meta.filename) server.listen(process.env.PORT ?? 3000);
