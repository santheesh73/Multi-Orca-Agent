import { Refused } from "./errors.js";
import { findRoom } from "./rooms.js";
import { change } from "./store.js";
import { DAY, dayStart, length, name, toMinutes, toText } from "./times.js";

// After 400 years the calendar is the same again, weekdays included.
const EVER = 400 * 366 * DAY;

const dayOf = (minutes) => toText(minutes).slice(0, 10);
const byStart = (a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0);

/** The starts that a series plans, as minutes, up to a last one. */
function* planned({ start, repeat, until }, last) {
  const first = toMinutes(start);
  const end = until ? Math.min(last, dayStart(until) + DAY - 1) : last;
  if (repeat.unit === "week") {
    for (let time = first; time <= end; time += repeat.every * 7 * DAY) yield time;
    return;
  }
  const time = first % DAY;
  const day = first - time;
  const date = new Date(day * 60000);
  const [year, month, number] = [date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()];
  const monthStart = (n) => Date.UTC(year, month + n) / 60000;
  for (let n = 0; monthStart(n) <= end; n += repeat.every) {
    const [from, to] = [monthStart(n), monthStart(n + 1)];
    // The first and the last such weekday of this month.
    const weekday = from + ((((day - from) / DAY) % 7) + 7) % 7 * DAY;
    let found = from + (number - 1) * DAY;
    if (repeat.by === "weekday") found = weekday + Math.floor((number - 1) / 7) * 7 * DAY;
    if (repeat.by === "last") for (found = weekday; found + 7 * DAY < to; ) found += 7 * DAY;
    if (found < to && found + time <= end) yield found + time;
  }
}

function booking(series, date, changed = {}) {
  const { room, title, minutes, start } = { ...series, start: `${date}${series.start.slice(10)}`, ...changed };
  return { room, title, start, minutes, series: series.id, date };
}

/** All dates of a series that start before `end`, those that were moved included. */
function datesOf(series, end) {
  const all = [];
  for (const time of planned(series, end - 1)) if (!series.dates[dayOf(time)]) all.push(booking(series, dayOf(time)));
  for (const [date, changed] of Object.entries(series.dates)) {
    if (!changed.cancelled) all.push(booking(series, date, changed));
  }
  return all.filter((b) => toMinutes(b.start) < end);
}

/** Every booking in the book that starts before `end`, a number of minutes. */
export function allBookings(book, end) {
  return [...book.bookings.filter((b) => toMinutes(b.start) < end), ...(book.series ?? []).flatMap((s) => datesOf(s, end))]
    .sort(byStart);
}

/** Refuse `mine`, bookings that are not in the book, if one of them overlaps with the book or with another one. */
function refuseOverlaps(book, room, mine, end) {
  const all = [...mine.map((b) => [b, true]), ...allBookings({ ...book, series: (book.series ?? []).filter((s) => s.room === room) }, end)
    .filter((b) => b.room === room).map((b) => [b, false])].sort((a, b) => byStart(a[0], b[0]));
  for (let i = 1; i < all.length; i++) {
    const [[before, isMine], [after]] = [all[i - 1], all[i]];
    if (toMinutes(before.start) + before.minutes > toMinutes(after.start)) {
      const other = isMine ? after : before;
      throw Object.assign(new Refused(409, `the room is taken by ${other.title}`), { more: { start: (isMine ? before : after).start } });
    }
  }
}

export const bookingMustBeFree = (book, mine) =>
  refuseOverlaps({ ...book, bookings: book.bookings.filter((b) => b.id !== mine.id) }, mine.room, [mine], toMinutes(mine.start) + mine.minutes);

/** Put a series into the book, which must not have it yet. */
function add(book, series) {
  book.series ??= [];
  const starts = [series, ...book.series].flatMap((s) => [s.start, ...Object.values(s.dates).map((d) => d.start ?? s.start)]);
  const latest = Math.max(...starts.map(toMinutes), ...book.bookings.map((b) => toMinutes(b.start)));
  const lastOwn = Math.max(...starts.map(toMinutes), series.until ? dayStart(series.until) : 0) + 2 * DAY;
  const end = series.until ? lastOwn : latest + EVER;
  refuseOverlaps(book, series.room, datesOf(series, end), end);
  book.series.push(series);
}

const shown = ({ dates, ...series }) => series;
const isLast = (start) => dayOf(toMinutes(start) + 7 * DAY).slice(0, 7) !== start.slice(0, 7);

function checkRepeat(repeat, start) {
  const { every, unit, by } = Object(repeat);
  if (!Number.isInteger(every) || every < 1 || every > 12) throw new Refused(400, "every is 1 to 12");
  if (unit === "week") return { every, unit };
  if (unit !== "month" || !["day", "weekday", "last"].includes(by)) throw new Refused(400, "repeat is not known");
  if (by === "last" && !isLast(start)) throw new Refused(400, "the first date is not the last such weekday of its month");
  return { every, unit, by };
}

function find(book, id) {
  const series = (book.series ?? []).find((s) => s.id === Number(id));
  if (!series) throw new Refused(404, "there is no such series");
  return series;
}

function mustPlan(series, date) {
  const time = dayStart(date) + (toMinutes(series.start) % DAY);
  if (series.dates[date]?.cancelled || ![...planned(series, time)].includes(time)) {
    throw new Refused(404, "the series has no such date");
  }
}

const left = (series) => planned(series, Infinity).next().value !== undefined
  && (!series.until || datesOf(series, Infinity).length > 0);

const remove = (book, series) => { book.series = book.series.filter((s) => s !== series); };

/** End a series the day before `date`. Returns what was changed for the dates that are cut off. */
function cut(book, series, date) {
  const entries = Object.entries(series.dates);
  series.dates = Object.fromEntries(entries.filter(([d]) => d < date));
  series.until = dayOf(dayStart(date) - DAY);
  if (series.until < series.start.slice(0, 10) || !left(series)) remove(book, series);
  return Object.fromEntries(entries.filter(([d]) => d >= date));
}

export const addSeries = ({ room, title, start, minutes, repeat, until = null }) => change((book) => {
  toMinutes(start);
  if (until !== null && dayStart(until) < dayStart(start.slice(0, 10))) throw new Refused(400, "until is before the start");
  const series = {
    id: ++book.lastId, room: findRoom(book, room).id, title: name(title), start, minutes: length(minutes),
    repeat: checkRepeat(repeat, start), until, dates: {},
  };
  add(book, series);
  return shown(series);
});

export const changeDate = (id, date, { start, minutes, title }) => change((book) => {
  const series = find(book, id);
  mustPlan(series, date);
  const changed = { ...series.dates[date] };
  if (start !== undefined) toMinutes(start), (changed.start = start);
  if (minutes !== undefined) changed.minutes = length(minutes);
  if (title !== undefined) changed.title = name(title);
  series.dates[date] = { cancelled: true };
  const mine = booking(series, date, changed);
  bookingMustBeFree(book, mine);
  series.dates[date] = changed;
  return mine;
});

export const cancelDate = (id, date) => change((book) => {
  const series = find(book, id);
  mustPlan(series, date);
  const mine = booking(series, date, series.dates[date]);
  series.dates[date] = { cancelled: true };
  if (!left(series)) remove(book, series);
  return mine;
});

export const changeFrom = (id, date, { time, minutes, title, room }) => change((book) => {
  const old = find(book, id);
  mustPlan(old, date);
  const start = `${date}T${time ?? old.start.slice(11)}`;
  toMinutes(start);
  const series = {
    ...old, id: ++book.lastId, start,
    room: room === undefined ? old.room : findRoom(book, room).id,
    title: title === undefined ? old.title : name(title),
    minutes: minutes === undefined ? old.minutes : length(minutes),
  };
  series.dates = cut(book, old, date);
  add(book, series);
  return shown(series);
});

export const endFrom = (id, date) => change((book) => {
  const series = find(book, id);
  mustPlan(series, date);
  cut(book, series, date);
  return shown(series);
});
