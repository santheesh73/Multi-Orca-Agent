---
task: T1
role: fullstack-engineer
status: done
next: T2
---

## files_changed
- src/split.js
- src/rates.js
- config/default.json (first try; unchanged in the retry)
- .team/handoffs/T1-fullstack-engineer.md

## evidence
No build script exists (package.json has only `test`).

- `npm test` before the retry fix
  > tests 27, pass 19, fail 8
- `npm test` after -> exit 0
  > tests 27, pass 27, fail 0, skipped 0
- `node -e` calling `splitBill` for (100,3), (-100,3), (1,2), (900,3), printing shares and sum -> exit 0 (AC1, AC2)
  > 100 3 [34,33,33] 100
  > -100 3 [-33,-33,-34] -100
  > 1 2 [1,0] 1
  > 900 3 [300,300,300] 900
- `node -e "import('./src/split.js').then(m=>m.splitBill(900,0))"` -> exit 1 (AC3)
  > RangeError: people must be a whole number, 1 or more
- `node -e "import('./src/split.js').then(m=>m.splitBill(10.5,2))"` -> throws
  > RangeError: totalCents must be a whole number of cents
- `node -e` calling `fetchRate` with a fake fetch (no network) -> exit 0 (AC4)
  > {"rate":0.92} 200 -> 0.92
  > {} 200 -> threw rate service answered without a numeric rate
  > {"rate":null} 200 -> threw rate service answered without a numeric rate
  > {"rate":"0.92"} 200 -> threw rate service answered without a numeric rate
  > {"rate":1} 500 -> threw rate service answered 500

## open_issues
- minor: fetchRate sets no timeout of its own (src/rates.js, the fetchFn call).
- minor: fetchRate accepts a zero or negative numeric rate; no criterion covers it.
- note: splitBill now also throws RangeError for a totalCents that is not a safe integer (T2's minor finding); the criteria do not specify this.
- note: src/, config/ and test/ files are untracked; a commit must include config/default.json because src/rates.js imports it.
- not tested: the real rate service, so its response shape is unverified.

## attempts
- 1: failed. Critical (AC2): src/split.js:5-6 dropped the remainder, so shares did not add up to the total. Major (AC4): src/rates.js:8 returned `.rate` unchecked. Both found in T2. Fixed.
