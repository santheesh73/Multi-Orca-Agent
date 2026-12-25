export function next(date, repeat) {
  if (repeat === "daily") date.setUTCDate(date.getUTCDate() + 1);
  if (repeat === "weekly") date.setUTCDate(date.getUTCDate() + 7);
  if (repeat === "monthly") date.setUTCMonth(date.getUTCMonth() + 1);
  if (repeat === "yearly") date.setUTCFullYear(date.getUTCFullYear() + 1);
  return date;
}

export function occurrences(start, repeat, count) {
  const dates = [];
  let date = start;
  for (let i = 0; i < count; i++) {
    dates.push(new Date(date));
    date = next(date, repeat);
  }
  return dates;
}
