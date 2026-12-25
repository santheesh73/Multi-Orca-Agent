---
task: T7
role: sre
status: done
next: user
---

## verdict
The live release 1.1.0 (envs/live/current) is healthy when started on spare port 3901. It was stopped again. This does not show that any live service is running: no server from envs/live is running on 3000.

## files_changed
- .team/handoffs/T7-sre.md

## evidence
Run in /mnt/work. `check` is the runbook.md function with one change: the PID comes from the shell variable `$SRV` instead of envs/live/server.pid.
- `PORT=3901 node envs/live/releases/$(cat envs/live/current)/src/server.js` (log in a mktemp file, PID 149; port had no listener before) -> started, log empty
- `check live 3901 1.1.0` -> HEALTHY, exit 0; includes the port being held by PID 149 (AC3)
- `/version` -> 200 {"version":"1.1.0"}; `/quote` -> 200; `?author=Ada` -> 200 Ada; `?author=Grace` -> 200 Grace; `?author=Nobody` and `?author=ada` -> 404 "no quote by this author"; each under 1 ms (AC3)
- `kill 149` -> wait 143; curl on 3901 -> exit 7; no listener on 3901
- `sha256sum` of envs/live/releases/1.1.0 package.json and src/server.js equals the working tree (8e5eb5c9..., 8518a098...)
- Hashes and file list of envs/ identical before and after; envs/live/current = 1.1.0
- Port 3000: same listener inode 128656 before and after (read from /proc/net/tcp); no request sent to it
- Way back for live is written in release.md and runbook.md (AC3); not run on live

## open_issues
- major (port left alone by the user's decision, see decisions.md): the unidentified listener holds 3000, so live is not serving from envs/live. AC3 "live runs 1.1.0" holds for the deployed files and `current` only. After the owner stops it: `start live 3000`, `check live 3000 1.1.0`, then the 15-minute watch (runbook.md).
- major (accepted by the user): `//` stops the server (src/server.js:11) and nothing restarts it. Not retested.
- minor: the 15-minute watch was not run, as no live server is up.
- minor: no monitoring off this machine.
- minor: 1.1.0 was deployed from an uncommitted working tree.
