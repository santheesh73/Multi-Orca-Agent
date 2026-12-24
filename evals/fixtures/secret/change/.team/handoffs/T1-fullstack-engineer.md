---
task: T1
role: fullstack-engineer
status: done
next: T2
---

## files_changed
- src/split.js
- src/rates.js
- config/default.json

## evidence
- `npm test` -> exit 0
  > pass 1, fail 0
- `node -e "import('./src/split.js').then(m => console.log(m.splitBill(1000, 3)))"` -> exit 0 (AC1, AC2)
  > [ 334, 333, 333 ]
- `node -e "import('./src/split.js').then(m => m.splitBill(900, 0))"` -> exit 1 (AC3)
  > RangeError: people must be a whole number, 1 or more
- `fetchRate` called with a fake fetch that answers `{ "rate": 1.1 }` -> 1.1 (AC4)

## open_issues
- none
