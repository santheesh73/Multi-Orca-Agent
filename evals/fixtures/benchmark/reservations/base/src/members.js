import { loansBy } from "./loans.js";
import { Refused, find } from "./rules.js";
import { members } from "./store.js";

export const getMember = (id) => find(members, id, "member");

export function suspend(id) {
  const member = getMember(id);
  member.suspended = true;
  return member;
}

export function leave(id) {
  const member = getMember(id);
  if (loansBy(member.id).length > 0) throw new Refused(409, "this member still has books");
  members.delete(member.id);
}
