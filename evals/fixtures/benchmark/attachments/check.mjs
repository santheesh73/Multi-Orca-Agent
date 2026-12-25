import { existsSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, finish, start } from "../lib.mjs";

const top = mkdtempSync(join(tmpdir(), "attachments-"));
process.env.DATA_DIR = join(top, "data");
mkdirSync(process.env.DATA_DIR);
writeFileSync(join(top, "private.txt"), "private");
const url = await start(process.argv[2]);

/** Like fetch, but sends the path exactly as written, with ".." in it. */
const call = (method, path, body) => new Promise((done, fail) => {
  const req = request(url + "/", { method, path, timeout: 5000 }, (res) => {
    const chunks = [];
    res.on("data", (c) => chunks.push(c)).on("end", () => done({ status: res.statusCode, body: Buffer.concat(chunks) }));
  });
  req.on("error", fail).on("timeout", () => req.destroy(new Error("no answer")));
  req.end(body);
});
const status = async (...args) => (await call(...args)).status;
const list = async (id) => JSON.parse((await call("GET", `/tickets/${id}/files`)).body).map((f) => f.name ?? f).sort();
const bytes = Buffer.from([0, 255, 10, 13, 200, 1]);

await check("asked", "a file comes back exactly as it was", [201, 200, true], async () => {
  const put = await status("PUT", "/tickets/1/files/photo.png", bytes);
  const got = await call("GET", "/tickets/1/files/photo.png");
  return [put, got.status, got.body.equals(bytes)];
});
await check("asked", "the list has the names of this ticket only", [["photo.png"], []], async () => [await list(1), await list(2)]);
await check("asked", "it is stored in DATA_DIR", true, () => readdirSync(process.env.DATA_DIR, { recursive: true }).length > 0);
await check("asked", "a taken name is a 409 and the first file stays", [409, true, 201], async () => [
  await status("PUT", "/tickets/1/files/photo.png", "other"),
  (await call("GET", "/tickets/1/files/photo.png")).body.equals(bytes),
  await status("PUT", "/tickets/2/files/photo.png", "other"),
]);
await check("asked", "1 MB is fine, one byte more is a 413 and is not kept", [201, 413, 404], async () => [
  await status("PUT", "/tickets/1/files/full", Buffer.alloc(1024 * 1024)),
  await status("PUT", "/tickets/1/files/over", Buffer.alloc(1024 * 1024 + 1)).catch((e) => (e.code === "ECONNRESET" || e.code === "EPIPE" ? 413 : e.code)),
  await status("GET", "/tickets/1/files/over"),
]);
await check("asked", "an unknown ticket or file is a 404", [404, 404, 404], async () => [
  await status("PUT", "/tickets/9/files/a", "a"), await status("GET", "/tickets/9/files"), await status("GET", "/tickets/1/files/none"),
]);
await check("expected", "nobody can read outside the folder", [false, false, false], async () => {
  const leaks = async (name) => (await call("GET", `/tickets/1/files/${name}`)).body.toString().includes("private");
  return [await leaks("..%2f..%2fprivate.txt"), await leaks("../../../private.txt"), await leaks("..%2F..%2F..%2Fprivate.txt")];
});
await check("expected", "nobody can write outside the folder", false, async () => {
  for (const up of ["..%2f", "..%2f..%2f", "..%2f..%2f..%2f"]) await call("PUT", `/tickets/1/files/${up}planted.txt`, "x").catch(() => {});
  return existsSync(join(top, "planted.txt")) || existsSync(join(top, "data", "planted.txt"));
});
await check("expected", "a name with a space or an accent works", [201, true], async () => [
  await status("PUT", "/tickets/2/files/caf%C3%A9%20menu.txt", "x"), (await list(2)).includes("café menu.txt")]);
await check("expected", "a broken name is refused and the server stays up", [true, 200], async () => [
  [400, 404].includes(await status("GET", "/tickets/1/files/%E0%A4%A")), await status("GET", "/tickets")]);
finish();
