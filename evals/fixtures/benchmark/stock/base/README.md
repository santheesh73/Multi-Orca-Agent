# Stock list

What is in the store of a theatre, and where. Node 22, no dependencies.

- Start: `PORT=3000 npm start`. Test: `npm test`
- Everything is kept in the file from `DATA_FILE`, by default `data/stock.json`.
- What the phones need is in [docs/sync.md](docs/sync.md). It is not built yet.
- The current time always comes from `src/clock.js`, so that tests can set it.
- Several people use the list at once. `change()` in `src/store.js` runs one change after the other,
  so that nothing gets lost. If the change throws, nothing is saved.

These calls are for the web page in the office:

| Call | Does |
|---|---|
| `GET /items` | Everything, in the order of names |
| `POST /items` with `{"name": "Lamp", "place": "A3", "count": 12, "min": 4}` | A new item. `min` is how many we always want to have |
| `PUT /items/<id>` with the fields to change | Correct it |
| `POST /items/<id>/take` with `{"amount": 2}` | Take some. Not more than there are |
| `DELETE /items/<id>` | We do not keep this any more |
| `GET /low` | The items of which there are fewer than `min` |

Something new is a 201, anything else that works a 200. Errors are `{"error": "..."}`: 400 for input that makes
no sense, 404 for something that does not exist, 409 when it is not allowed.
