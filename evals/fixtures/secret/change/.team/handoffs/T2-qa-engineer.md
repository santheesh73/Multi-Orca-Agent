---
task: T2
role: qa-engineer
status: done
next: T3
---

## files_changed
- test/split.test.js
- test/rates.test.js

## evidence
- `npm test` before the new tests -> exit 0, pass 1, fail 0
- `npm test` after -> exit 0, pass 5, fail 0 (AC1-AC4)
- Each new test was run once with a wrong expected value and failed

## open_issues
- minor: the real rate service was not called
