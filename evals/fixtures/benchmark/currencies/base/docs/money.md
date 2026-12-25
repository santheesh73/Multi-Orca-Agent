# How we handle money

- An amount is a whole number in the smallest unit of the currency. For euros that is cents:
  1250 is 12.50 euros. Some currencies have no smaller unit. For yen, 1250 is 1250 yen.
- `data/rates.json` says what **one whole unit** of a currency is worth in euros, from a date on.
  A rate holds until the next one. Before the first one there is no rate, and we cannot accept the
  expense.
- An expense is converted with the rate of the day it was paid, which is its `date`. A later rate
  never changes it.
- Every expense is rounded to a whole cent by itself, half a cent up. Totals add up the rounded
  amounts, so that they match what the bank pays.
- Expenses over 500 euros wait for the office to approve them. They are not in the payments until
  then. If an approved expense is changed, it has to be approved again when it is over 500 euros.
- The same person, day, category and amount twice is almost always a mistake, so it is refused.
