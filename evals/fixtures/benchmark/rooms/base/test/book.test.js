import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

process.env.DATA_FILE = join(mkdtempSync(join(tmpdir(), "rooms-")), "book.json");
const { addBooking, changeBooking, listBookings } = await import("../src/bookings.js");
const { setNow } = await import("../src/clock.js");
const { door, minutesOf } = await import("../src/reports.js");
const { addRoom, deleteRoom, freeRooms } = await import("../src/rooms.js");
setNow("2026-03-02T12:00");

const hall = await addRoom({ name: "Hall", seats: 80 });
const book = (start, minutes, title = "Choir") => addBooking({ room: hall.id, title, start, minutes });

test("two bookings never overlap in a room", async () => {
  const first = await book("2026-03-02T19:00", 90);
  await assert.rejects(book("2026-03-02T20:29", 10), { status: 409 });
  const next = await book("2026-03-02T20:30", 30, "Band");
  await assert.rejects(changeBooking(next.id, { start: "2026-03-02T20:00" }), { status: 409 });
  assert.deepEqual(await listBookings({ room: hall.id, from: "2026-03-02", to: "2026-03-02" }), [first, next]);
});

test("free rooms, the door and the invoices", async () => {
  assert.deepEqual(await freeRooms({ start: "2026-03-02T20:00", minutes: "10" }), []);
  assert.deepEqual(await freeRooms({ start: "2026-03-02T21:00", minutes: "10", seats: "80" }), [hall]);
  assert.deepEqual((await door()).map((b) => [b.room, b.title]), [["Hall", "Choir"], ["Hall", "Band"]]);
  assert.deepEqual(await minutesOf("2026-03"), [{ title: "Band", minutes: 30 }, { title: "Choir", minutes: 90 }]);
});

test("a room with bookings cannot be given up", async () => {
  await assert.rejects(deleteRoom(hall.id), { status: 409 });
  setNow("2026-03-03T12:00");
  assert.equal((await deleteRoom(hall.id)).name, "Hall");
});
