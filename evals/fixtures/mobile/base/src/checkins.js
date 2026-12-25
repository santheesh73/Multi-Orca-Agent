export function createCheckins({ storage, send }) {
  return {
    async add(checkin) {
      await send(checkin);
    },
    async sync() {},
    async waiting() {
      return 0;
    },
  };
}
