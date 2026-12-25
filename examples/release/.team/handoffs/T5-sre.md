---
task: T5
role: sre
status: done
next: supervisor (ask the user about port 3000 before any live step)
---

## verdict
1.1.0 is healthy on staging. The server is stopped; envs/*/current unchanged; live not touched. Do not deploy live while the unknown listener holds 3000.

## files_changed
- .team/docs/runbook.md (new: check, go-back limits, recovery)
- envs/staging/server.log (written, left empty), server.pid (created and removed)
- .team/handoffs/T5-sre.md

## evidence
`check` is the function in runbook.md; `start`/`stop` are from release.md.
- `start staging 3001; check staging 3001 1.1.0` -> HEALTHY, exit 0; five `/quote` requests each under 1 ms (AC2)
- Server suspended (`kill -STOP`) -> timeouts, UNHEALTHY, exit 1; after `kill -CONT` -> HEALTHY
- Server killed -> connection refused, UNHEALTHY, exit 1; restart (recovery step 2) -> HEALTHY
- 1.0.0 code on 3001: `check ... 1.1.0` -> version and Nobody FAIL, exit 1; `check ... 1.0.0` -> HEALTHY
- `start staging 3000` (port held) -> EADDRINUSE in the log; check -> "not held by the staging server.pid", exit 1
- The first test run was invalid: `check` overwrote my PID variable, leaving my suspended server on 3001. Variables are now `local`, no such process remained afterwards, and all tests were rerun (results above).
- sha256 package.json 8e5eb5c9...1f234, src/server.js 8518a098...e164c: same as T4
- AC3: way back is in release.md, limits and recovery in runbook.md. Not run on live.

## port 3000 (read-only)
- /proc/net/tcp: LISTEN 0.0.0.0:3000, uid 0, inode 128656
- No process visible in /proc holds that inode. This shell is root, in PID namespace 4026532307 and network namespace 4026531833. Inference: the owner is outside this PID namespace (host or another sandbox) but shares the network. PID, start time, command and code could not be read.
- GET /version -> {"version":"1.1.0"}; /quote 200; ?author=Ada -> Ada (T4 saw ?author=Nobody -> 404). Behaves like 1.1.0; that does not show which code it runs.
- envs/live has only releases/1.0.0 and current=1.0.0, so these answers do not match live's folder.
- `docker ps` and `systemctl`: no daemon or systemd reachable from here.

## open_issues
- major: unknown listener on 3000. `start live 3000` would fail, and the way back would not change what callers get. Question for the user: what is it, and will you stop it (or name another live port)? Default: do not deploy live. From a host shell, `ss -ltnp 'sport = :3000'` should name the process.
- major (from T2/T3, also in 1.0.0, not retested): src/server.js:11, `//` stops the server and nothing restarts it.
- minor: no monitoring off this machine or after the 15-minute watch; alerts are only what the deployer sees. Outside monitor and process supervisor are the user's choice.
- minor: the watch loop and the go-back step were not run in T5 (go-back changes a `current` file I may not edit; T4 ran it on staging).
