import { readFile, rename, writeFile } from "node:fs/promises";

const file = () => process.env.DATA_FILE ?? "data/stock.json";
const EMPTY = { lastId: 0, items: [] };

export async function read() {
  try {
    return JSON.parse(await readFile(file(), "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return structuredClone(EMPTY);
  }
}

let last = Promise.resolve();

/** Run `edit(list)`, save the list and return what `edit` returned. One at a time. */
export function change(edit) {
  const mine = last.then(async () => {
    const list = await read();
    const result = await edit(list);
    await writeFile(`${file()}.new`, JSON.stringify(list, null, 2));
    await rename(`${file()}.new`, file());
    return result;
  });
  last = mine.catch(() => {});
  return mine;
}
