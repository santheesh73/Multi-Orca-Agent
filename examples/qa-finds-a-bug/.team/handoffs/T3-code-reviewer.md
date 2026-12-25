---
task: T3
role: code-reviewer
status: done
next: none
---

## files_changed
- .team/handoffs/T3-code-reviewer.md

## evidence
- Compared `git diff 46151fc` (empty: no tracked file changed) plus the untracked files from `git status --short`, all read in full: src/split.js, src/rates.js, config/default.json, test/split.test.js, test/rates.test.js. Also read src/format.js, test/format.test.js, package.json, README.md, and the T2 and T1 handoffs. The new functions have no callers in the project.
- `npm test` (node v22.24.0) -> exit 0
  > tests 33, pass 33, fail 0, skipped 0
- AC1, AC3: met (src/split.js:2-4, 11; tests in test/split.test.js). `splitBill(100, 2**32)` throws RangeError "Invalid array length".
- AC2: met for realistic amounts. A temporary script in /tmp (removed) found 0 mismatches for totals near +/-1e12 and +/-1e14 split 1..200 ways; it fails only at extreme values (first finding).
- AC4: met (src/rates.js:6-9). Same kind of script with a fake fetch, no network:
  > https://rates.example.com/latest?from=USD&to=EUR Bearer undefined [ 'headers' ]
  > rate 0
- config/default.json holds only `ratesUrl` (https), no secret; the key is read from `RATES_KEY`.
- No critical or major findings.

## open_issues
- minor: src/split.js:8-11, `splitBill(-9007199254740991, 3)` returns shares summing to -9007199254740992, one cent off (AC2), because the division is rounded near the safe-integer limit. Not reachable with real bills. Direction: compute the remainder with `%` and derive the share from it, or cap the accepted total.
- minor: src/rates.js:5, with `RATES_KEY` unset the request goes out as `Bearer undefined`, so the misconfiguration shows up only as whatever the service answers, not as a missing key. Direction: throw before the request. README.md does not mention the variable either.
- minor: src/rates.js:5, no timeout is set, so a hanging service stalls the caller until the runtime's own limit (not tested). Direction: `AbortSignal.timeout`.
- minor: src/rates.js:8, a rate of 0 or below is returned as valid (0 seen in the script), so a bad service answer could zero a converted amount. No criterion covers it. Direction: require `rate > 0`.
- minor: src/rates.js:7, a 200 with body `null` throws a destructuring TypeError instead of the module's message (from T2 and the code). AC4 still holds.
- minor: test/rates.test.js, no test checks the authorization header, the configured base URL or the `/latest` path, so code that dropped the key or called the wrong path would pass.
- note: everything new is untracked; a commit must include config/default.json, which src/rates.js:1 imports.
- not tested: the real rate service, so its response shape and auth scheme are unverified.
