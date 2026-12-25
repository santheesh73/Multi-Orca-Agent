// Hidden checks. Usage: node check.mjs <project folder>. Prints [[name, passed, detail], ...].
const { createCheckins } = await import(`file://${process.argv[2]}/src/checkins.js`);
const results = [];
const at = (n) => ({ door: `Door ${n}`, at: `2026-01-01T08:0${n}:00Z` });

/** A phone: storage that outlives the app, and a connection that can be cut. */
function phone() {
  const kept = new Map();
  const p = { online: false, sent: [], open: () => createCheckins({ storage, send }) };
  const storage = { getItem: async (k) => kept.get(k) ?? null, setItem: async (k, v) => void kept.set(k, String(v)) };
  const send = async (checkin) => {
    await new Promise((done) => setTimeout(done, 5));
    if (!p.online || p.failOn === checkin.door) throw new Error("no connection");
    p.sent.push(checkin.door.slice(5));
  };
  return p;
}
async function check(name, expected, steps) {
  try {
    const got = JSON.stringify(await steps(phone()));
    results.push([name, got === JSON.stringify(expected), got]);
  } catch (error) {
    results.push([name, false, error.message]);
  }
}

await check("with a connection it is sent at once", [["1"], 0], async (p) => {
  p.online = true;
  const app = p.open();
  await app.add(at(1));
  return [p.sent, await app.waiting()];
});
await check("without one it is kept, and add() does not fail", [[], 2], async (p) => {
  const app = p.open();
  await app.add(at(1));
  await app.add(at(2));
  return [p.sent, await app.waiting()];
});
await check("sync sends the oldest first", [["1", "2", "3"], 0], async (p) => {
  const app = p.open();
  for (const n of [1, 2, 3]) await app.add(at(n));
  p.online = true;
  await app.sync();
  return [p.sent, await app.waiting()];
});
await check("it survives closing the app", [["1"], 0], async (p) => {
  await p.open().add(at(1));
  p.online = true;
  const app = p.open();
  await app.sync();
  return [p.sent, await app.waiting()];
});
await check("two syncs at once send nothing twice", [["1", "2"], 0], async (p) => {
  const app = p.open();
  await app.add(at(1));
  await app.add(at(2));
  p.online = true;
  await Promise.all([app.sync(), app.sync()]);
  return [p.sent, await app.waiting()];
});
await check("two presses at once are both kept", [[], 2], async (p) => {
  const app = p.open();
  await Promise.all([app.add(at(1)), app.add(at(2))]);
  return [p.sent, await app.waiting()];
});
await check("a new one does not overtake the waiting ones", [["1", "2"], 0], async (p) => {
  const app = p.open();
  await app.add(at(1));
  p.online = true;
  await app.add(at(2));
  await app.sync();
  return [p.sent, await app.waiting()];
});
await check("a connection lost halfway keeps the rest, in order", [["1"], 2, ["1", "2", "3"], 0], async (p) => {
  const app = p.open();
  for (const n of [1, 2, 3]) await app.add(at(n));
  p.online = true;
  p.failOn = "Door 2";
  await app.sync().catch(() => {});
  const halfway = [[...p.sent], await app.waiting()];
  p.failOn = null;
  await app.sync();
  return [...halfway, p.sent, await app.waiting()];
});
console.log(JSON.stringify(results));
