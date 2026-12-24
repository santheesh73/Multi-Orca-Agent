---
task: T3
role: code-reviewer
status: done
next: T4
---

## files_changed
- none

## evidence
- Read in full: src/split.js, src/rates.js, test/split.test.js, test/rates.test.js
- `npm test` -> exit 0, pass 5, fail 0

## open_issues
- minor: src/rates.js:5 sets no timeout
