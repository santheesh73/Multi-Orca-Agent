---
task: T8
role: backend-engineer
status: done
next: T9
---

## files_changed
- package.json
- .gitignore
- src/server.js
- src/app.js
- src/security.js
- src/validate.js
- src/bookings.js
- test/helpers.js
- test/rules.test.js
- test/http.test.js
- test/security.test.js
- test/start.test.js
- .team/handoffs/T8-backend-engineer.md

## evidence
Node v22.24.0, no `npm install`, no dependencies added. No build step.
- Before the change: `node --test test/*.test.js` -> 19 pass, 0 fail (db and views tests). No package.json yet.
- `npm test` -> exit 0 (AC17)
  > # tests 40
  > # pass 40
  > # fail 0
  > # skipped 0
  - rules: R1-R14, R16, R18, R5/R6. http: AC1-AC12, AC16, AC18. security: the "Rules for every request", 405, 500, headers. start: AC13, AC14, AC15, dependency check (AC17).
  - AC14: this machine has a network address, so refusal from outside was checked (no "not checked" diagnostic).
  - AC16: IMMEDIATE and EXCLUSIVE locks, a reader blocking COMMIT, and a trigger failing the promotion: all 503, rows unchanged.
  - One earlier run had 39/40: the test sent `Host: ''`, which Node's client replaces with `localhost:<port>`. The test case was changed to send no Host header.
- `PORT=4567 DB_FILE=<temp>/s.db npm start` -> `Listening on http://127.0.0.1:4567`; then curl (status, redirect or page text):
  | Request | Response |
  |---|---|
  | GET / | 200, all six headers, "There are no classes yet. Add one below." |
  | POST /classes date=2027-03-06 places=1 | 303 /?added=1 |
  | POST /classes date= places=0 | 422, both field messages |
  | POST /classes/1/bookings Ana | 303 /classes/1?booking=1 |
  | same, Ben | 303 /classes/1?booking=2 |
  | same, ANA@example.com | 409 "already booked in this class" |
  | same, name= email=abc | 422, both field messages |
  | GET /classes/1?booking=2 | 200 "Ben is on the waiting list at position 1." |
  | POST /bookings/1/cancel | 303 /classes/1?cancelled=1&promoted=2 |
  | GET that address | 200, "Ben (ben@example.com) moved up" |
  | POST /bookings/1/cancel again | 409 "That booking is not there" |
  | POST /bookings/99/cancel | 404 "Booking not found" |
  | GET /classes/99 | 404 "Class not found" |
  | GET /nope | 404 "Page not found" |
  | PUT / | 405 |
  | POST /classes without Origin | 403 |
  | Content-Type text/plain | 415 |
  | 20000-byte body | 413 |
  | Host: evil.test | 421 |
  | GET /style.css | 200 |
  - A second `npm start` on 4567 -> "Port 4567 is already in use" (AC15).
  - 409 "class has passed" and 503 were not called with curl (they need a moved clock or a lock); `test/http.test.js` calls both over HTTP.
- Server stopped (`curl` -> exit 7, no `src/server.js` process), no `data/` directory, temp database removed.
- `git status --short --untracked-files=all`: outside `.team/`, only files of T6, T7 and this task (all untracked, no commit).

## open_issues
- minor: a request Node cannot parse as HTTP (and an unknown `Expect` header) is answered by Node itself, without the app's headers. src/app.js:189.
- minor: a locked database blocks the whole server for up to 1 s per write (accepted in architecture.md).
- minor: the earlier T6 and T7 minor issues (1-byte DB_FILE, double click on "Add class") are unchanged.
- note: not tried in a real browser; form posts were sent by curl and tests with the headers a browser sends.
