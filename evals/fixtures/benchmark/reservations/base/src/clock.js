let offset = 0;

export const now = () => new Date(Date.now() + offset);

/** For tests only. */
export const moveDays = (days) => void (offset += days * 24 * 60 * 60 * 1000);
