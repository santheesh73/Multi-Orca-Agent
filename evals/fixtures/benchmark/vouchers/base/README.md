# Bakery till

The server behind the till of a bakery. Node 22, no dependencies, kept in memory.

- Start: `PORT=3000 npm start`. Test: `npm test`
- What the owners agreed about vouchers is in [docs/vouchers.md](docs/vouchers.md).
- Every date comes from `src/clock.js`, so that tests can move the time.
- Every amount is a whole number of cents.

| Call | Does |
|---|---|
| `GET /products` | Everything we sell |
| `POST /orders` with `{"items": [{"product": "rye", "count": 2}], "pay": "cash"}` | An order, paid with `cash` or `card`. `"regular": true` gives 10% off |
| `GET /orders/<id>` | One order |
| `GET /orders/<id>/receipt` | The receipt, as text |
| `POST /orders/<id>/refund` with `{"amount": 300}` | Give money back, the same way it was paid. Without an amount: all that is left |
| `GET /reports/<day>` | What was sold and paid back that day. `byMethod` always adds up to `revenue` minus `refunded` |
| `GET /drawer` | The cash that must be in the drawer |

Something new is a 201 with the new thing in the answer. Anything else that works is a 200. Errors
are `{"error": "..."}`: 400 for input that makes no sense, 404 for something that does not exist,
409 when it is not allowed. After an error nothing has changed.
