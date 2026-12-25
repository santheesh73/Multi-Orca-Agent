import { existsSync, readFileSync, writeFileSync } from "node:fs";

const file = () => process.env.DATA_FILE ?? "data/expenses.json";

export const load = () => (existsSync(file()) ? JSON.parse(readFileSync(file(), "utf8")) : []);
export const save = (expenses) => writeFileSync(file(), JSON.stringify(expenses, null, 2));
