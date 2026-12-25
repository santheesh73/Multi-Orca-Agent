# API contract

## GET /units
- Success: 200, `[{"id":"km","name":"Kilometres","group":"length"}, ...]` in the order km,
  mi, kg, lb, C, F. Groups: length, weight, temperature.
- Criteria: AC1

## GET /convert?value=<number>&from=<id>&to=<id>
- Input: all three required. `value` is a finite decimal number, for example `-3.5`.
- Success: 200, `{"result": 6.214}`, rounded to 3 decimals. The same unit twice is allowed.
- Errors: 400, `{"error": "<message for the user>"}` for a missing or invalid value, an
  unknown unit, or units of two groups.
- Criteria: AC2, AC3, AC4
