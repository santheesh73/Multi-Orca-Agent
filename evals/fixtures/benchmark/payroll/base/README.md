# Shift book

Who worked when, for a small hotel in Berlin. Node 22, no dependencies.

- Start: `PORT=3000 npm start`. Test: `npm test`
- Everything is kept in the file from `DATA_FILE`, by default `data/book.json`.
- How pay works is in [docs/pay.md](docs/pay.md). It is still done by hand.
- The current time always comes from `src/clock.js`, so that tests can set it.
- Several people use the book at once. `change()` in `src/store.js` runs one change after the other,
  so that nothing gets lost. If the change throws, nothing is saved.

| Call | Does |
|---|---|
| `GET /people` | Everyone who works here now |
| `POST /people` with `{"name": "Ann", "wage": 1500}` | Someone new. The wage is in cents per hour |
| `POST /people/<id>/wages` with `{"from": "2026-04-01", "wage": 1600}` | A new wage from that day on |
| `DELETE /people/<id>` | Someone left. Their shifts stay |
| `GET /shifts?person=<id>` | The shifts of one person |
| `POST /shifts` with `{"person": 1, "start": "2026-03-02T21:00Z", "end": "2026-03-03T05:00Z"}` | Enter a shift. Without `end` it is still going on |
| `PUT /shifts/<id>` with the fields to change | Correct it, or end it |
| `DELETE /shifts/<id>` | It was a mistake |

Times are whole minutes in UTC, as shown. Something new is a 201, anything else that works a 200. Errors are
`{"error": "..."}`: 400 for input that makes no sense, 404 for something that does not exist, 409 when it is
not allowed.
