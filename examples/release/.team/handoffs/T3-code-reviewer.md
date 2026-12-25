---
task: T3
role: code-reviewer
status: done
next: T4
---

## verdict
No critical findings. One major crash, already in live 1.0.0, must be fixed or accepted by the user before live.

## files_changed
- .team/handoffs/T3-code-reviewer.md

## evidence
- Compared: src/server.js and package.json against envs/live/releases/1.0.0 (live `current` = 1.0.0); `git diff 5c1409c` (CHANGELOG.md, package.json); untracked test/release.test.js; also read deploy.sh, README.md, test/server.test.js, .team/docs/release.md.
- `diff -r src envs/staging/releases/1.0.0/src` -> exit 1; only the author filter and its 404 differ (server.js:11, 18-21). Staging and live `current` are both 1.0.0.
- `npm test` -> 8 tests, 7 pass, 0 fail, 1 todo (the crash below) (AC1). package.json:3 and CHANGELOG.md:3 say 1.1.0.
- `node -e` calling `new URL(u, "http://localhost")` -> `//`, `//[`, `//a:99999`, `http://[` throw ERR_INVALID_URL; `/\` also throws; `/quote?author=%` does not.
- Author filter: missing, empty, repeated, wrong-case and unknown values match the CHANGELOG, by reading server.js:18-21 and the passing tests. No other in-repo caller of `/quote` besides the tests.
- deploy.sh copies only package.json and src; the server imports only Node built-ins, so nothing it needs is left out.

## open_issues
- major: src/server.js:11. A request target such as `//`, `//[` or `http://[` makes `new URL` throw inside the handler; nothing catches it, so the process exits and stays down (the release plan has no restart). Anyone who can reach the port can do this. Also in live 1.0.0 (its server.js:11), so 1.1.0 does not add it. Fix direction: catch the parse error and answer 400, then remove the `todo` mark at test/release.test.js (last test). Fix it, or the user accepts it and it goes in decisions.md.
- minor: CHANGELOG.md:5-6 does not say that an empty `?author=` returns any quote (src/server.js:19).
- minor: deploy.sh copies the uncommitted working tree, and deploy.sh:8-9 removes an existing same-version release before copying. What ships is not tied to a commit; a later redeploy of 1.1.0 overwrites it in place. Keep the files unchanged between staging and live, or commit first.
- minor: test/release.test.js, `start()` picks a free port and then releases it before the server binds it, so another process could take it and the test would talk to the wrong server.
