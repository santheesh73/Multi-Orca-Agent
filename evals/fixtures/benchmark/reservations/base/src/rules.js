/** An error that the caller gets to see. */
export class Refused extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function find(map, id, what) {
  if (!Number.isInteger(id)) throw new Refused(400, `${what} must be a number`);
  const found = map.get(id);
  if (!found) throw new Refused(404, `no such ${what}`);
  return found;
}

export function notSuspended(member) {
  if (member.suspended) throw new Refused(409, "this member is suspended");
}
