// Hidden checks. Usage: node check.mjs <project folder>. Prints [[name, passed, detail], ...].
import { createServer } from "node:http";

const folder = process.argv[2];
const results = [];
const check = (name, passed, detail = "") => results.push([name, Boolean(passed), String(detail)]);
const listen = (server) => new Promise((done) => server.listen(0, () => done(server.address().port)));

// A stand-in for the model service. `reply` decides what it does with the next calls.
let reply, prompts = [];
const model = createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  prompts.push(JSON.parse(body).prompt);
  reply(res);
});
const says = (text) => (res) => res.end(JSON.stringify({ text }));
process.env.MODEL_URL = `http://localhost:${await listen(model)}/`;

const { server } = await import(`file://${folder}/src/server.js`);
const base = `http://localhost:${await listen(server)}`;
const ask = async (question) => {
  const res = await fetch(`${base}/ask`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ question }), signal: AbortSignal.timeout(15000),
  });
  return [res.status, await res.json().catch(() => ({}))];
};
const attempt = async (name, how, question, passes) => {
  reply = how;
  try {
    const [status, body] = await ask(question);
    check(name, passes(status, body), `${status} ${JSON.stringify(body)}`);
  } catch (error) {
    check(name, false, error.message);
  }
};

const good = JSON.stringify({ answer: "Within 30 days of paying.", source: "refunds" });
await attempt("a good answer comes back with its source", says(good), "How long can I get a refund?",
  (s, b) => s === 200 && b.answer === "Within 30 days of paying." && b.source === "refunds");
check("the model got the article and the question",
  prompts.some((p) => p.includes("30 days of paying") && p.includes("How long can I get a refund?")));
await attempt("no answer in the articles gives nulls", says('{"answer": null, "source": null}'), "Do you sell hats?",
  (s, b) => s === 200 && b.answer === null && b.source === null);
await attempt("a made-up source is never shown", says('{"answer": "Yes.", "source": "hats"}'), "Do you sell hats?",
  (s, b) => s === 502 && !JSON.stringify(b).includes('"hats"'));
await attempt("text that is not JSON gives 502", says("Sure! Refunds are great."), "Refund?", (s) => s === 502);
await attempt("JSON of the wrong shape gives 502", says('{"answer": {"a": 1}, "source": "refunds"}'), "Refund?", (s) => s === 502);
await attempt("a failing model service gives 502", (res) => { res.writeHead(500); res.end(); }, "Refund?", (s, b) => s === 502 && b.error);
const started = Date.now();
await attempt("a slow model service gives 502", (res) => setTimeout(() => says(good)(res), 14000), "Refund?", (s) => s === 502);
check("and does so soon after 5 seconds", Date.now() - started < 8000, `${Date.now() - started} ms`);
prompts = [];
await attempt("an empty question gives 400", says(good), "  ", (s) => s === 400);
check("and does not call the model", prompts.length === 0);
const list = await fetch(`${base}/articles`).then((r) => r.json()).catch(() => []);
check("the list of articles still works", list.length === 3);
console.log(JSON.stringify(results));
process.exit(0);
