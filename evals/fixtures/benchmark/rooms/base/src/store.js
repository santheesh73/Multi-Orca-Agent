import { readFile, rename, writeFile } from "node:fs/promises";

const file = () => process.env.DATA_FILE ?? "data/book.json";
const EMPTY = { lastId: 0, rooms: [], bookings: [] };

export async function read() {
  try {
    return JSON.parse(await readFile(file(), "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return structuredClone(EMPTY);
  }
}

let last = Promise.resolve();

/** Run `edit(book)`, save the book and return what `edit` returned. One at a time. */
export function change(edit) {
  const mine = last.then(async () => {
    const book = await read();
    const result = await edit(book);
    await writeFile(`${file()}.new`, JSON.stringify(book, null, 2));
    await rename(`${file()}.new`, file());
    return result;
  });
  last = mine.catch(() => {});
  return mine;
}
