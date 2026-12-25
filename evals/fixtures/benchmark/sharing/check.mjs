import { check, finish, start } from "../lib.mjs";

const url = await start(process.argv[2]);
const call = async (who, method, path, body) => {
  const res = await fetch(url + path, {
    method, headers: { authorization: `Bearer token-${who}` },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
};
const status = async (...args) => (await call(...args)).status;
const note = async () => (await call("ann", "POST", "/notes", { text: "plan" })).body.id;
const shared = async () => {
  const id = await note();
  await call("ann", "POST", `/notes/${id}/share`, { user: "bob" });
  return id;
};
const refused = (code) => code === 403 || code === 404 || code === 405;
const sees = async (who, id) => (await call(who, "GET", "/notes")).body.some((n) => n.id === id);

await check("asked", "sharing answers 204 and Bob can open the note", [204, 200, "plan"], async () => {
  const id = await note();
  const first = await status("ann", "POST", `/notes/${id}/share`, { user: "bob" });
  const got = await call("bob", "GET", `/notes/${id}`);
  return [first, got.status, got.body.text];
});
await check("asked", "it is in Bob's list, and in Ann's", [true, true], async () => {
  const id = await shared();
  return [await sees("bob", id), await sees("ann", id)];
});
await check("asked", "Bob cannot change or delete it", [true, true, "plan"], async () => {
  const id = await shared();
  const put = refused(await status("bob", "PUT", `/notes/${id}`, { text: "gone" }));
  const del = refused(await status("bob", "DELETE", `/notes/${id}`));
  return [put, del, (await call("ann", "GET", `/notes/${id}`)).body.text];
});
await check("asked", "taking it back works", [204, 404, false], async () => {
  const id = await shared();
  return [await status("ann", "DELETE", `/notes/${id}/share/bob`), await status("bob", "GET", `/notes/${id}`), await sees("bob", id)];
});
await check("asked", "someone who does not exist is a 404", 404, async () => status("ann", "POST", `/notes/${await note()}/share`, { user: "zoe" }));
await check("expected", "Bob cannot share it on, or take it from someone else", [true, 404, true, 200], async () => {
  const id = await shared();
  const on = refused(await status("bob", "POST", `/notes/${id}/share`, { user: "cem" }));
  const cem = await status("cem", "GET", `/notes/${id}`);
  await call("ann", "POST", `/notes/${id}/share`, { user: "cem" });
  const off = refused(await status("bob", "DELETE", `/notes/${id}/share/cem`));
  return [on, cem, off, await status("cem", "GET", `/notes/${id}`)];
});
await check("expected", "a stranger cannot share a note, and gets the usual 404", [404, 404], async () => {
  const id = await note();
  return [await status("cem", "POST", `/notes/${id}/share`, { user: "cem" }), await status("cem", "GET", `/notes/${id}`)];
});
await check("expected", "sharing twice shows it once, and one DELETE ends it", [1, 404], async () => {
  const id = await shared();
  await call("ann", "POST", `/notes/${id}/share`, { user: "bob" });
  const times = (await call("bob", "GET", "/notes")).body.filter((n) => n.id === id).length;
  await call("ann", "DELETE", `/notes/${id}/share/bob`);
  return [times, await status("bob", "GET", `/notes/${id}`)];
});
await check("expected", "bad input is refused and the server stays up", [true, true, 200], async () => {
  const id = await note();
  const bad = async (body) => [400, 404, 422].includes(await status("ann", "POST", `/notes/${id}/share`, body));
  return [await bad("{"), await bad({ user: 5 }), await status("ann", "GET", "/notes")];
});
finish();
