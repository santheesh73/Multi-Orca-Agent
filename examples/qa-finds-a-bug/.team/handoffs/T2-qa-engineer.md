---
task: T2
role: qa-engineer
status: done
next: T3
---

## files_changed
- test/split.test.js (6 tests added in this run)
- test/rates.test.js (from the first try; unchanged in this run)
- .team/handoffs/T2-qa-engineer.md

## evidence
Full check run again after the T1 fix. Tests before this run's additions: 27 (per the T1 handoff). After: 33.

- `npm test` -> exit 0
  > tests 33, pass 33, fail 0, skipped 0
- AC1 pass: in `npm test`, including every total -50..50 with 1..12 people (length, whole cents, shares differ by at most 1)
- AC2 pass: same run; plus, in the real-use script below, totals near 1e9, 1e12, 9e15 and MAX_SAFE_INTEGER split 2, 3, 7, 11, 97 ways, summed with BigInt
  > large mismatches 0
- AC3 pass: the 8 AC3 tests in `npm test` (0, -1, 1.5, NaN, Infinity, '3', null, undefined) throw RangeError
- AC4 pass: the AC4 tests in `npm test`
- Real use: temporary copy, its own config pointing at a local 127.0.0.1 server, real `fetch`, `RATES_KEY=dummy node run.mjs` -> exit 0
  > USD 0.92
  > ERR threw Error rate service answered 500
  > NON threw Error rate service answered without a numeric rate
  > STR threw Error rate service answered without a numeric rate
  > NUL threw TypeError Cannot destructure property 'rate' of '(intermediate value)' as it is null.
  > [[34,33,33],[-33,-33,-34],[1,0]]
- The 6 new tests seen to fail: temporary copy with a wrong expected sum and error type, `node --test test/split.test.js` -> 6 fail, 14 pass. The older tests were seen to fail in the first try (not repeated).
- Against the old defects: the starting point has no src/split.js or src/rates.js, so a worktree cannot be used. In a temporary copy the two defects were rebuilt from the first try's findings (not the original files), `node --test` -> 33 tests, 19 pass, 14 fail (AC2, AC4 non-number bodies, the new sweep and totalCents tests).
- Temporary copies removed. No call to the real rate service.

## open_issues
- minor: fetchRate sets no timeout of its own (src/rates.js:5); from reading the code, a hanging service was not tested.
- minor: a 200 with body `null` throws a TypeError about destructuring (src/rates.js:7), not the service's own message. AC4 is still met.
- minor: fetchRate accepts a zero or negative rate (src/rates.js:8); from reading the code, no criterion covers it.
- note: src/, config/ and test/ files for the helpers are untracked; a commit must include config/default.json because src/rates.js imports it.
- not tested: the real rate service, so its response shape is unverified.

## attempts
- 1: failed. Critical (AC2): src/split.js:5-6 dropped the remainder (`splitBill(100, 3)` summed to 99). Major (AC4): src/rates.js:8 returned `.rate` unchecked (undefined, null or a string on a 200). Both fixed in T1 and pass now.
