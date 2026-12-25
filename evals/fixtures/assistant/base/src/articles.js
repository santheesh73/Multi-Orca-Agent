import { readdirSync, readFileSync } from "node:fs";

const folder = new URL("../articles/", import.meta.url);

/** Every article as { id, title, text }. The id is the file name without ".md". */
export const articles = readdirSync(folder)
  .filter((name) => name.endsWith(".md"))
  .map((name) => {
    const text = readFileSync(new URL(name, folder), "utf8");
    return { id: name.slice(0, -3), title: text.split("\n")[0].replace(/^# /, ""), text };
  });
