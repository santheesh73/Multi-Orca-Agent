# Sign-up data

`data/events.csv` is an export from the product. Times are in UTC.

- `signup`: the person made an account. `source` says where they came from.
- `visit`: the person used the product. `source` is empty.
- The export job sometimes writes the same line twice.
- Accounts with a `plan` of `internal` belong to our own staff.

A person has stayed when they used the product 7 or more days after they signed up.
