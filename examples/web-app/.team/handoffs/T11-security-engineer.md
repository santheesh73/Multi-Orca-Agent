---
task: T11
role: security-engineer
status: done
next: none
---

## files_changed
- .team/handoffs/T11-security-engineer.md

## evidence
- Compared: untracked files against starting point f5bcac7. Read in full: src/ (server, app, security, validate, bookings, db/open.js, db/schema.sql, views/html.js, views/pages.js), package.json, .gitignore, api-contract.md, prd.md. public/style.css and test/ were not read line by line (they were in the secret search; tests were run).
- Probe `node /tmp/t11/p.js` on a copy of src/, public/, package.json in /tmp/t11/app, started with `npm start`, `PORT=4567`, fresh database, umask 022, Node v22.24.0. Script completed; server killed, no listener left.
  - AC14: only listener on the port is `0100007F:11D7` (127.0.0.1:4567); no IPv6 table on this machine, so `::1` was not exercised. The one other IPv4 address -> ECONNREFUSED.
  - AC6: empty name, empty email, `abc`, spaces only, NUL in name, CRLF in email, 101 characters -> 422 naming the field; booking rows unchanged.
  - AC12: missing and out-of-range ids, traversal paths, `/data/studio.db`, absolute-form URL -> 404; POST to missing class or booking -> 404; wrong method -> 405; `GET /` still 200.
  - AC16: with another process holding `BEGIN IMMEDIATE` or `EXCLUSIVE`, cancel and book -> 503, no name or email in the page, states `1:booked 2:waiting`. A trigger that aborted the promotion -> 503, same states (cancel rolled back).
  - AC18: script and img payloads in name, email, date and places were escaped on the class page, the 422 pages and the cancellation notice.
- Request defences (same probe): foreign, suffixed, portless, wrong-port, `[::1]`, userinfo and empty Host -> 421; POST with missing, `null`, foreign or other-port Origin, or `Sec-Fetch-Site: same-site` -> 403; `text/plain` -> 415; 20 000-byte body -> 413 with nothing changed; the six contract headers present on an app response; no CORS header.
- Access per entry point: `GET /`, `GET /classes/<id>`, `GET /style.css`, `POST /classes`, `POST /classes/<id>/bookings`, `POST /bookings/<id>/cancel` are open to anyone who can reach loopback (no login, user's decision). Host is checked on all, Origin on every POST, on the server.
- Input paths: SQL uses bound parameters only (the interpolated `CLASS_SELECT` is a constant); HTML goes through the escaping `html` tag; the only file served is a fixed path; redirects are built from numeric ids; no shell or outgoing request in src/.
- Personal data: names and emails are not in URLs; `console.` calls in src/ (app.js:195, server.js:10, :34) log no submitted values, and the probe's server log held only `database is locked` and `boom`; `Cache-Control: no-store`; name and email fields have `autocomplete="off"`.
- Secret search: `grep -rniE` for password, secret, token, api key, private key header and URL-with-password over src, public, test, package.json, .gitignore, .team; long-random-string search over src, public, test, package.json. Hits were prose and test strings only; no secret found. History is one commit (`git log --all`), no stash, no tracked `.env` or `.db`. gitleaks and trufflehog are not installed.
- Dependency audit: not run; package.json lists no dependencies and there is no lockfile.
- `npm test` -> exit status not captured (piped to tail); output:
  > # tests 48
  > # pass 48
  > # fail 0
- Not checked: a real browser (CSP, click-jacking, DNS rebinding and cross-site behaviour were judged from headers and server responses), slow or flooding local clients, Windows file permissions.

## open_issues
No critical or major findings.
- minor: src/db/open.js:12-14 - the database holding names and emails is created with the process umask: measured `data/` 755 and `studio.db` 644 under umask 022. Another OS account on the desk computer that can reach the project folder can copy the whole file, including cancelled bookings, even with the app stopped. (While it runs, loopback already lets that account read the pages, which follows from no login.) With umask 002 the file would be group-writable (inferred, not run). Direction: create the directory 0700 and the file 0600, and tighten an existing file; on Windows rely on the folder's ACL.
- minor: src/app.js:92-94 - cancelled bookings are kept with name and email, with no way in the app to erase them, and `GET /classes/<id>?cancelled=<bookingId>` shows them again to anyone at the desk who tries ids. Reproduced. The contract allows the query and no criterion asks for deletion. Direction: user decides how long to keep them; otherwise blank name and email some time after cancelling or after the class.
- minor: src/app.js:185 - responses Node sends itself (400 malformed request, 431 oversized headers, 417 unknown `Expect`) lack the security headers, against "Headers on every response" in api-contract.md. Reproduced. They do not carry app data, so no attack follows. Direction: note the exception in the contract, or handle `clientError` and `checkExpectation`.
