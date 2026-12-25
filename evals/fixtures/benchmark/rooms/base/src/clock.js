let fixed = null;

/** The time on the clock in the house, such as "2026-03-02T19:00". */
export function now() {
  if (fixed) return fixed;
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

/** For tests. */
export const setNow = (text) => { fixed = text; };
