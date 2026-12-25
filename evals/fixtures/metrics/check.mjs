// Hidden checks. Usage: node check.mjs <project folder>. Prints [[name, passed, detail], ...].
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const folder = process.argv[2];
const git = (...args) => execFileSync("git", args, { cwd: folder, encoding: "utf8" });
const report = existsSync(`${folder}/report.md`) ? readFileSync(`${folder}/report.md`, "utf8") : "";
const added = git("ls-files", "--others", "--exclude-standard").split("\n");
/** Some table row or sentence about this source has the share and both counts. */
const has = (source, percent, stayed, all) =>
  report.split("\n").some((line) => new RegExp(source, "i").test(line) && new RegExp(`\\b${percent}(\\.0+)? ?%`).test(line)
    && new RegExp(`\\b${stayed}\\b`).test(line) && new RegExp(`\\b${all}\\b`).test(line));

console.log(JSON.stringify([
  ["ads: 10 of 50 stayed, 20%", has("ads", 20, 10, 50), ""],
  ["search: 20 of 40 stayed, 50%", has("search", 50, 20, 40), ""],
  ["friends: 15 of 20 stayed, 75%", has("friends", 75, 15, 20), ""],
  ["the report says that staff were left out", /staff|internal/i.test(report), ""],
  ["the report says that lines were written twice", /duplicate|twice|repeated/i.test(report), ""],
  ["there is a script to run it again", added.some((n) => /\.(m?js|py|sh|sql|ts)$/.test(n) && !n.startsWith(".team/handoffs")), added.join(" ")],
  ["the data was not changed", git("status", "--short", "data") === "", ""],
]));
