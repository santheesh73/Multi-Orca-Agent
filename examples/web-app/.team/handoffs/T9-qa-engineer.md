---
task: T9
role: qa-engineer
status: done
next: T10
---

## files_changed
- test/qa-acceptance.test.js (new: rules.md examples over HTTP)
- test/qa-process.test.js (new: AC7, AC16, R6, AC12 against `node src/server.js`)
- .team/handoffs/T9-qa-engineer.md

## evidence
Result: AC1-AC18 all pass. No critical or major finding.

Commands (in /mnt/work, Node v22.24.0):
- `npm test` before the new files -> 40 tests, 40 pass, 0 fail, 0 skipped
- `cp -r src test public package.json /tmp/qa9/fresh/ && cd /tmp/qa9/fresh && npm test` (with the new files, no install) -> exit 0, 48 tests, 48 pass, 0 fail, 0 skipped (AC17; package.json has no dependencies key)
- `node --test test/qa-*.test.js` -> 8 pass. In a copy under /tmp/qa9/mut with wrong expected values put in by `sed` -> 8 fail, 0 pass (each new test can fail)

Real browser: Google Chrome 159 headless, driven over the DevTools protocol with mouse and key events by throwaway scripts in /tmp/qa9 (b.js, k.js, i.js), against `npm start` with a temp DB_FILE.
- AC1: empty home page says "There are no classes yet. Add one below." with the add form -> pass
- AC2: add form -> /?added=1, "Class added.", "1 of 1 places free" -> pass
- AC3: empty date and places, and places "abc" -> field errors named, nothing added -> pass (`0` in qa-acceptance)
- AC4: book -> "Ana is booked", "0 of 1 places free" -> pass
- AC5: waitlist (button click and Enter key) -> positions 1 and 2, booked stays 1 -> pass
- AC6: empty, and email "abc" -> field errors, nothing saved -> pass
- AC8: two-click cancel of the booked person -> waiter promoted, page names who moved up; also done by keyboard (Enter, Tab, Enter) -> pass
- AC9: cancel the only booking -> "1 of 1 places free" -> pass
- AC10: cancel a waiter -> removed, booked person unchanged -> pass (renumbering of those behind: qa-acceptance)
- AC11: page left open, same booking cancelled by another request, then "Yes, cancel booking" -> "That booking is not there" -> pass
- AC12: /classes/999 and /nope -> "Class not found" / "Page not found", app kept serving -> pass
- AC18: `<script>alert(1)</script>` shown as text, 0 dialogs -> pass
- Origin: the form POSTs carried Origin http://127.0.0.1:4611 and Sec-Fetch-Site same-origin and were accepted. A form posted from a data: page -> "Request blocked"
- CSP: no CSP violation in the browser log (only the expected 404, 409, 422 load messages); stylesheet and all forms worked
- Focus: after redirect the notice is focused; after a 422 the error box; after duplicate the notice
- Two-click details: first click opens, second click on "Cancel" closes without a request
- 360px: document scrollWidth 345 of 360 with a 100-character name and 254-character email, details closed and open

Process checks:
- AC7: qa-process, 20 simultaneous POSTs for 1 place -> 1 booked, 19 waiting -> pass
- AC13: `npm test` (start.test.js "AC13, AC14", db.test.js reopen) -> pass
- AC14: `PORT=4567 npm start`; `curl --noproxy '*' http://127.0.0.1:4567/` -> 200; same to the machine address 192.0.2.2:4567 -> curl exit 7, refused -> pass
- AC15: second `PORT=4567 npm start` -> exit 1 "Port 4567 is already in use"; DB_FILE=/tmp -> "Cannot open database /tmp: unable to open database file"; random bytes as DB_FILE -> exit 1 "file is not a database" -> pass
- AC16: qa-process, another connection holding a read lock (COMMIT fails) or an exclusive lock -> cancel and book 503, rows unchanged; after unlock cancel and promotion both happen -> pass
- rules.md examples R1-R16, R18: qa-acceptance and qa-process -> pass; R17: AC7 test and existing http.test.js "AC7, R17" -> pass

Cleanup: servers and Chrome stopped (`pgrep` empty), no data/ folder in /mnt/work.

## open_issues
- minor: in Chrome, `type="email"` (src/views/pages.js, booking form) turns a non-ASCII domain into punycode before sending: typing `ida@exämple.com` stores and shows `ida@xn--exmple-cua.com`. R8 rejects non-ASCII and R9 says "stored and shown as typed"; the server does reject it when posted directly. A non-ASCII part before the `@` was not tried in the browser.
- minor: browser Back after an action can show the earlier page with old lists (seen in Chrome despite `Cache-Control: no-store`). Submitting from a stale page is handled (AC11).
- not tested: browsers other than Chrome, screen reader, visual layout at 360px (only widths measured), disk full or read-only database file (only locks), a real midnight date change (past classes were set by injected clock or stored rows).
- note: the browser scripts are not in the repository; Node has no browser driver and none was added.
