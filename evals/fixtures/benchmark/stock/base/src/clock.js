let set = null;

export const now = () => (set === null ? new Date() : new Date(set));

/** For tests only: stop the clock at this time. */
export const setNow = (time) => void (set = time);
