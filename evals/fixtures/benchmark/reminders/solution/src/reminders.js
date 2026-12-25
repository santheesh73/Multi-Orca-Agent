const DAYS = { daily: 1, weekly: 7 };
const MONTHS = { monthly: 1, yearly: 12 };

/** The date `n` repeats after `start`. Counts from the start, so a short month does not move the rest. */
function occurrence(start, repeat, n) {
  const date = new Date(start);
  if (repeat in DAYS) date.setUTCDate(date.getUTCDate() + DAYS[repeat] * n);
  if (repeat in MONTHS) {
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + MONTHS[repeat] * n);
    const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    date.setUTCDate(Math.min(day, last));
  }
  return date;
}

export const next = (date, repeat) => occurrence(date, repeat, 1);

export const occurrences = (start, repeat, count) =>
  Array.from({ length: count }, (_, n) => occurrence(start, repeat, n));
