# Room book

Who has which room, for a community centre. Node 22, no dependencies.

- Start: `PORT=3000 npm start`. Test: `npm test`
- Everything is kept in the file from `DATA_FILE`, by default `data/book.json`.
- What we want for groups that come regularly is in [docs/series.md](docs/series.md). It is not built yet.
- The current time always comes from `src/clock.js`, so that tests can set it.
- Several people use the book at once. `change()` in `src/store.js` runs one change after the other,
  so that nothing gets lost. If the change throws, nothing is saved.
- Two bookings never overlap in a room. One may start in the minute in which another ends.

| Call | Does |
|---|---|
| `GET /rooms` | All rooms |
| `POST /rooms` with `{"name": "Hall", "seats": 80}` | A new room |
| `DELETE /rooms/<id>` | The room is given up. Not while a booking in it is not over yet |
| `GET /bookings?room=<id>&from=2026-03-02&to=2026-03-08` | Every booking that touches these days, in the order of time |
| `POST /bookings` with `{"room": 1, "title": "Choir", "start": "2026-03-02T19:00", "minutes": 90}` | Book a room, for at most 24 hours |
| `PUT /bookings/<id>` with the fields to change | Move it, or give it another title |
| `DELETE /bookings/<id>` | It does not take place |
| `GET /free?start=2026-03-02T19:00&minutes=90&seats=20` | The rooms that are free then and big enough |
| `GET /door` | For the screen at the door: what is on today and not over yet, in all rooms |
| `GET /months/<YYYY-MM>/minutes` | For the invoices: the minutes of each title. A booking counts in the month in which it starts |

Times are whole minutes on the clock in the house, as shown. The house has no time zones and no summer
time to care about. Something new is a 201, anything else that works a 200. Errors are `{"error": "..."}`:
400 for input that makes no sense, 404 for something that does not exist, 409 when it is not allowed.
