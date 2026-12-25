const KEY = "waiting-checkins";

export function createCheckins({ storage, send }) {
  let last = Promise.resolve();
  /** One job at a time, so that two presses or syncs cannot mix. */
  const inTurn = (job) => (last = last.catch(() => {}).then(job));
  const read = async () => JSON.parse((await storage.getItem(KEY)) ?? "[]");
  const sendWaiting = async () => {
    let list = await read();
    while (list.length > 0) {
      try {
        await send(list[0]);
      } catch {
        return;
      }
      list = list.slice(1);
      await storage.setItem(KEY, JSON.stringify(list));
    }
  };
  return {
    add: (checkin) => inTurn(async () => {
      await storage.setItem(KEY, JSON.stringify([...(await read()), checkin]));
      await sendWaiting();
    }),
    sync: () => inTurn(sendWaiting),
    waiting: () => inTurn(async () => (await read()).length),
  };
}
