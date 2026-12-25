import { Refused } from "./errors.js";

export const DAY = 24 * 60;

/** "2026-03-02T19:00" as a number of minutes, to compare and to add to. */
export function toMinutes(text) {
  const time = typeof text === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(text) ? Date.parse(`${text}Z`) / 60000 : NaN;
  if (Number.isNaN(time) || toText(time) !== text) throw new Refused(400, "a time looks like 2026-03-02T19:00");
  return time;
}

export const toText = (minutes) => new Date(minutes * 60000).toISOString().slice(0, 16);

/** The first minute of a day such as "2026-03-02". */
export const dayStart = (day) => toMinutes(`${day}T00:00`);

export function length(minutes) {
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > DAY) throw new Refused(400, "minutes is 1 to 1440");
  return minutes;
}

export function name(text) {
  if (typeof text !== "string" || !text.trim()) throw new Refused(400, "a name or title is missing");
  return text.trim();
}
