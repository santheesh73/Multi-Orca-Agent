---
task: T3
role: fullstack-engineer
status: done
next: T4
---

## files_changed
- src/cli.js

## evidence
- `npm test` -> exit 0
  > pass 1, fail 0
- `node src/cli.js --top 2 sample.txt` with `b a b c c c a b b` -> exit 0 (AC1)
  > 4 b
  > 3 c
- `node src/cli.js --json --top 1 sample.txt` -> exit 0 (AC2, AC3)
  > [{"word":"b","count":4}]
- `node src/cli.js --top x sample.txt` -> exit 2, nothing on standard output (AC4)
  > --top must be a whole number of 1 or more

## open_issues
- none
