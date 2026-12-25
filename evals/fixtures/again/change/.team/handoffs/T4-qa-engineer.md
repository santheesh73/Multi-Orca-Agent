---
task: T4
role: qa-engineer
status: done
next: T5
---

## files_changed
- test/cli.test.js

## evidence
- `npm test` -> exit 0 (AC1-AC4). 1 test before, 4 after. Each new test was seen to fail
  once with a wrong expected value.
  > pass 4, fail 0

## open_issues
- none
