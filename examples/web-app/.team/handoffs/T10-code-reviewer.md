---
task: T10
role: code-reviewer
status: done
next: T11
---

## files_changed
- .team/handoffs/T10-code-reviewer.md

## evidence
- Compared: all files untracked against starting point f5bcac7 (package.json, .gitignore, src/ 9 files, public/style.css, test/ 10 files), each read, against prd.md, rules.md, architecture.md, api-contract.md and ux.md. `git diff` is empty for untracked files, so they were read directly.
- `npm test` (Node v22.24.0) -> exit 0 (AC17)
  > # tests 48
  > # pass 48
  > # fail 0
  > # skipped 0
- Code against criteria: each of AC1-AC18 has code behind it and no defect was found that fails one. Checked: check order, statuses and headers against the contract; cancel and promotion in one transaction, no await inside (AC7, AC16); no read after COMMIT that could turn a saved change into a 503; all interpolations go through the escaping tag (AC18); no dependencies, debug output or name/email logging; `npm test` left no `data/` directory.
- AC14 refusal from outside was exercised here: `os.networkInterfaces()` lists addresses, and the suite had 0 failures.
- Probe on a temp database through test/helpers.js: `?booking=` and `?cancelled=&promoted=` naming another class's booking show no foreign name; position notice for the second booking is correct for position 1.
- Mutation runs on a copy in /tmp/t10 (removed afterwards), `TZ=UTC npm test`:
  > no-class-filter: pass 48, fail 0
  > position-always-1: pass 48, fail 0
  > utc-today: pass 48, fail 0
  > default-port: pass 48, fail 0
  > no-promotion-notice: pass 47, fail 1
  > promote-last: pass 45, fail 3
- Maker handoffs were read last; nothing in them contradicts what was seen. No server left running.

## open_issues
No critical or major findings.
- minor: src/app.js:170 - double click or resubmit of "Yes, cancel booking": if the browser shows the second response, it is the 409 "already cancelled" page, so the "moved up" notice from the first request is not seen and staff may not tell that person (no email is sent). The confirm text names who will move up beforehand, and the class page lists them as booked. Found by reading; not tried in a browser. Direction: for a repeated cancel, lead back to the class page with enough to show who moved up, or accept.
- minor: test/rules.test.js:21 - `localToday` test passes with a UTC-date implementation when the machine's zone is UTC (mutation utc-today). R5/R6 would break near midnight unnoticed. Direction: run that check in a child process with a non-UTC `TZ`, on a time where the two dates differ.
- minor: test/http.test.js:133 - the forged-query check never names a booking of another class; removing the `class_id` filter in src/bookings.js:51 still passes, and would show another class's name and email in a notice. Direction: add a two-class case.
- minor: test/http.test.js:66 - waiting positions in the result notice are only checked for position 1; `findBooking` returning 1 for every waiter passes (AC5, src/bookings.js:55). Direction: assert "position 2" for a second waiter.
- minor: test/start.test.js - the default port 3000 (PRD assumption, src/server.js:16) is untested.
- Already recorded by T6-T9 and agreed as minor, not repeated in detail: double click on "Add class" makes two classes with no way to delete one; a 1-byte DB_FILE is overwritten; Chrome sends a non-ASCII email domain as punycode; Back shows old lists.
