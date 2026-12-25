let offset = 0;

const DAY = 24 * 60 * 60 * 1000;

export const now = () => new Date(Date.now() + offset);
export const today = () => now().toISOString().slice(0, 10);

/** For tests only. */
export const moveDays = (days) => void (offset += days * DAY);
