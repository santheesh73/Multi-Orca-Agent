---
task: T3
role: system-architect
status: done
next: T4
---

## files_changed
- .team/docs/architecture.md
- .team/docs/api-contract.md
- .team/handoffs/T3-system-architect.md

## evidence
Documents (no application code exists, so build and test commands are written but not run).
- Every boundary has error cases: api-contract.md, common rules plus each route, openDb.
- Criteria trace: AC1-AC12, AC16, AC18 in api-contract.md entries; AC7, AC14, AC15, AC16 in architecture.md "How the harder criteria are met"; AC13 openDb and data model; AC17 Stack and file table.
- No file under two owners: architecture.md "Components and files". Task split left to scrum-master (T5).
- Build, run, test commands: architecture.md "Stack" (no build step).
- `node -v` -> exit 0: v22.24.0
- Throwaway `node:sqlite` script in a temp directory, no flag (script exit 0; the shell reported 1 only because the temp directory was removed while it was the cwd):
  > dup ERR_SQLITE_ERROR 2067 UNIQUE constraint failed: index 'u'   (partial index on lower(email))
  > locked ERR_SQLITE_ERROR 5 database is locked
  > trig ERR_SQLITE_ERROR 1811 forced   (trigger made by a second connection, as in the AC16 test)
  > dirdb ERR_SQLITE_ERROR 14 unable to open database file
  > baddb ERR_SQLITE_ERROR 26 file is not a database

## open_issues
- minor: a locked database stalls all requests for up to 1 s (synchronous SQLite).
- minor: other programs or OS users on the desk computer are not defended against.
- minor: header and Origin behaviour in a real browser is not yet verified; QA should submit each form in one.
- No decision needed from the user. Choices for decisions.md are in architecture.md "Choices".
