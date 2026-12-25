---
task: T2
role: qa-engineer
status: done
next: T3
---

## verdict
AC1 passes. One major bug (server crash on `//`), already in live 1.0.0, needs a fix or the user's acceptance.

## files_changed
- test/release.test.js (new)
- .team/handoffs/T2-qa-engineer.md

## evidence
Run on 5c1409c plus the uncommitted 1.1.0 edits, Node v22.24.0.

- AC1 pass: `grep -n version package.json; grep -n '## 1.1.0' CHANGELOG.md` shows 1.1.0 in both (also seen with `cat`).
- AC1 pass: `npm test` -> before: 2 tests, 2 pass, 0 fail, 0 skipped. After: 8 tests, 7 pass, 0 fail, 0 skipped, 1 todo (the crash below, which fails).
- AC1 pass: `PORT=39211 node src/server.js` with curl -> `/version` 200 1.1.0; `/quote?author=Ada` 200 Ada; `?author=Nobody` 404 `{"error":"no quote by this author"}`; `/quote` 200.
- Live copy, same calls (`node envs/live/releases/1.0.0/src/server.js`, local port) -> `?author=Nobody` 200, `?author=Ada` returned Grace. This matches the CHANGELOG's description of 1.0.0.
- Tests can fail: with wrong expected values in a temporary copy, all 6 new tests failed.
- With the 1.0.0 server.js in a temporary copy, `node --test` -> 3 pass, 4 fail (author filter and 404 tests), 1 todo.
- No page to test: `GET /` -> 404 `{"error":"not found"}`, and src/ holds only server.js.
- Servers started here have exited; the temporary copy was removed.

## open_issues
- major: one request stops the whole server. Repeat: start it, then `curl --path-as-is localhost:<port>//`. Expected: an error response, server stays up. Actual: curl exit 52, process exits 1. Cause: `new URL(req.url, ...)` throws, uncaught, at src/server.js:11. Same result on the live 1.0.0 copy, so 1.1.0 does not add it. It can be triggered on purpose by anyone who can reach the port. The plan's start helper has no automatic restart. Test: "a malformed path does not stop the server", marked `todo` so `npm test` stays green; remove the mark once fixed.
- minor: `?author=` (empty) returns 200 with any quote; CHANGELOG does not say how an empty name is treated.
- minor: README.md calls this "A small page", but there is no HTML page.
- Not tested here: staging, deploy.sh and going back and forward (T4, AC2); live (AC3).
