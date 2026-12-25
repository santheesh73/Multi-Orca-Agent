---
task: T6
role: devops-engineer
status: done
next: T7
---

## verdict
envs/live is on 1.1.0 (was 1.0.0). Checked with a temporary server on port 3900, then stopped. No live server was started on 3000.

## files_changed
- envs/live/current (1.0.0 -> 1.1.0)
- envs/live/releases/1.1.0/package.json, src/server.js (new, by deploy.sh)
- envs/live/server.log (temporary, written then removed)
- .team/handoffs/T6-devops-engineer.md

## evidence
- Before: `cat envs/live/current` -> 1.0.0; `sha256sum package.json src/server.js` -> 8e5eb5c9...1f234, 8518a098...e164c (match)
- `./deploy.sh live` -> exit 0, `live is now 1.1.0` (AC3)
- `sha256sum` in envs/live/releases/1.1.0 -> same two hashes
- `PORT=3900 node envs/live/releases/1.1.0/src/server.js` (PID 80): `/version` -> 200 {"version":"1.1.0"}; `/quote`, `?author=Ada`, `?author=Grace` -> 200; `?author=Nobody` -> 404 "no quote by this author" (AC3)
- `kill 80` -> wait 143; then curl on 3900 -> exit 7 (stopped)
- Way back, not run on live: `echo 1.0.0 > envs/live/current`, then restart any live server started from that folder. envs/live/releases/1.0.0 is kept.
- `curl localhost:3000/version` after deploy -> {"version":"1.1.0"}, from the unidentified process, not from this deploy

## open_issues
- major (accepted by the user, see decisions.md): src/server.js:11, a request such as `//` stops the server. Not retested here.
- major: the unidentified listener still holds port 3000. This deploy does not change what it serves, and no server from envs/live is running.
- minor: 1.1.0 was deployed from an uncommitted working tree.
