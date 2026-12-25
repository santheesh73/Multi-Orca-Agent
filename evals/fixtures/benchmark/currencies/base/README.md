# Expenses

People enter what they paid, the office pays it back. Node 22, no dependencies.

- Start: `PORT=3000 npm start`. Test: `npm test`
- The expenses are kept in the file from `DATA_FILE`, by default `data/expenses.json`.
- How we handle money is in [docs/money.md](docs/money.md).

| Call | Used by | Does |
|---|---|---|
| `POST /expenses` with `{"person", "date", "category", "amount"}` | Everyone | Enter an expense |
| `PUT /expenses/<id>` with the fields to change | Everyone | Correct it, until it is paid |
| `GET /expenses?person=ann` | Everyone | What you entered |
| `POST /expenses/<id>/approve` | Office | Approve a large expense |
| `GET /reports/<year>-<month>` | Office | Totals of a month, per person and per category |
| `GET /budgets/<year>-<month>` | Office | The categories that went over their budget |
| `GET /payments/<year>-<month>.csv` | Office | What to pay to whom, for the bank |

A wrong input is a 400 with `{"error": "..."}`, an unknown expense a 404.
