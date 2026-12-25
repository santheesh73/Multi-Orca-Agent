# Work split

One task at a time, in this order.

| Id | Role | Goal | Files owned | Depends on | Criteria |
|---|---|---|---|---|---|
| T6 | database-administrator | A database that opens, applies the schema and keeps data across reopen | `src/db/schema.sql`, `src/db/open.js`, `test/db.test.js` | T5 | AC13, AC15, AC17 |
| T7 | frontend-engineer | All three screens as pure render functions, plus the stylesheet | `src/views/html.js`, `src/views/pages.js`, `public/style.css`, `test/views.test.js` | T6 | AC1-AC6, AC8-AC12, AC16, AC18 |
| T8 | backend-engineer | The working app: `npm start`, routes, rules R1-R18, defences, `npm test` | `package.json`, `.gitignore`, `src/server.js`, `src/app.js`, `src/security.js`, `src/validate.js`, `src/bookings.js`, `test/helpers.js`, `test/rules.test.js`, `test/http.test.js`, `test/security.test.js`, `test/start.test.js` | T6, T7 | AC1-AC18 |
| T9 | qa-engineer | Check every criterion against the running app | `test/qa-acceptance.test.js`, `test/qa-process.test.js` (both new, optional) | T8 | AC1-AC18 |
| T10 | code-reviewer | Review all code and tests against the documents | none (handoff only) | T9 | AC1-AC18 |
| T11 | security-engineer | Check personal data handling and the request defences | none (handoff only) | T10 | AC6, AC12, AC14, AC16, AC18; api-contract.md "Rules for every request" |

T8 is the riskiest (transactions, concurrency, locked database: AC7, AC16). It comes third because it needs `openDb` and the render functions.

## Verification (must run when the task is done)

| Id | Commands and what they show |
|---|---|
| T6 | `node --test test/db.test.js`: schema constraints, unique active email (R9), reopen keeps rows, `openDb` throws for a directory and a non-SQLite file. No `package.json` needed yet |
| T7 | `node --test test/views.test.js`: fixture objects in, checks escaping (AC18) and each screen state in ux.md. Layout at 360px is not proven by this |
| T8 | `npm test` exits 0 with all files, including T6's and T7's; then `PORT=4567 npm start` with a temp `DB_FILE` and `curl` of `/` |
| T9 | `npm test`, plus requests against `npm start`; submit each form in a real browser if one exists, else write "not run" |
| T10, T11 | Findings as `file:line`, or what was checked |

## Notes for the tasks

All build tasks (T6-T8)
- No README or other documentation file: no document asks for one.
- No dependencies, no `npm install`. No commit. Temp directories for test databases.
- Edit only your own files. A fault in another task's file goes in `open_issues` with `file:line`; the supervisor sends it back to its owner.

Tests that need two owners' files
- `test/http.test.js` (real views plus database, including AC18 end to end) and `test/start.test.js` (process, AC13 across restart, AC14, AC15): backend-engineer writes them in T8.
- `test/db.test.js` and `test/views.test.js` use only their owner's files.

T7 and T8, shared wording (ux.md)
- `app.js` passes the exact notice, field error and error page messages from ux.md. `.gitignore` lists `data/` only (T8).
- `errorPage` gets only `status` and `message`, but ux.md has different h1 texts for one status (404, 409). `pages.js` picks the h1 from status plus the exact ux.md message. The contract stays as it is.
- For 503, use the ux.md message, not the shorter one in architecture.md "Failure handling".

T9
- May add only its two files above under `test/`. May require `test/helpers.js` but not edit it or any builder's file. A test that fails on a real fault is a finding, not something to fix.

T10, T11
- Change nothing but their handoff. A missing README is not a finding.

## Trace

| Criteria | Build tasks |
|---|---|
| AC1-AC6, AC8-AC12, AC16, AC18 | T7 (display), T8 (behaviour) |
| AC7, AC14 | T8 |
| AC13, AC15, AC17 | T6, T8 |

Rules R1-R18: T8 (R9 index also T6). Screens 1-3: T7. All criteria are checked again in T9 and T10.
