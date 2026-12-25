---
task: T4
role: devops-engineer
status: done
next: T5
---

## verdict
Staging is on 1.1.0 (envs/staging/current), after going 1.0.0 -> 1.1.0, back to 1.0.0, and forward again. The staging server is stopped. envs/live was not changed.

## files_changed
- envs/staging/current (1.0.0 -> 1.1.0)
- envs/staging/releases/1.1.0/ (new, from deploy.sh)
- envs/staging/server.log (new, empty)
- envs/staging/server.pid (created and removed)
- .team/handoffs/T4-devops-engineer.md

## evidence
Run in /mnt/work with the start/stop helpers from .team/docs/release.md. Before: staging current 1.0.0, nothing answering on 3001 (curl exit 7). Times include the helpers' 1 s sleeps.

- `npm test` -> 8 tests, 7 pass, 0 fail, 1 todo
- `./deploy.sh staging` -> exit 0, 0.03 s, "staging is now 1.1.0" (AC2)
- `start staging 3001` -> exit 0, 1.0 s, {"version":"1.1.0"} (AC2)
  - /quote?author=Ada 200 Ada; ?author=Nobody 404 {"error":"no quote by this author"}; /quote 200
- Back: `stop staging; echo 1.0.0 > envs/staging/current; start staging 3001` -> exit 0, 2.0 s, {"version":"1.0.0"} (AC2)
  - ?author=Nobody 200; ?author=Ada 200 returned Grace (author ignored, old behaviour)
- Forward: `stop staging; echo 1.1.0 > envs/staging/current; start staging 3001` -> exit 0, 2.0 s, {"version":"1.1.0"} (AC2)
  - ?author=Ada 200 Ada; ?author=Nobody 404; /quote 200
- `stop staging` -> exit 0, 1.0 s; then the process was gone and 3001 refused (curl exit 7)
- `diff -r src envs/staging/releases/1.1.0/src && cmp package.json envs/staging/releases/1.1.0/package.json` -> exit 0
- Shipped files, sha256: package.json 8e5eb5c9...1f234, src/server.js 8518a098...e164c
- AC3, first half: "Way back for live" is written in .team/docs/release.md; the same steps worked on staging. Not run on live. envs/live/current is 1.0.0 and envs/live/releases holds only 1.0.0.
- `curl localhost:3000/version` -> exit 0, {"version":"1.1.0"}; `curl -i "localhost:3000/quote?author=Nobody"` -> 404 "no quote by this author". Unexpected, see open_issues.
- `grep -i ":0BB8 " /proc/net/tcp` -> a listener on 0.0.0.0:3000, socket inode 128656; no process visible here in /proc holds it

## open_issues
- major: something not started by this task is listening on port 3000 (the live port) and answers as 1.1.0, although envs/live/current is 1.0.0 and live has no 1.1.0 copy. Its PID, owner, start time and code are unknown; it was not touched. Before the live step, the user must say what it is and how to stop it (release.md requires this). Until then a `/version` answer on 3000 does not prove what live runs. Default: do not deploy live while the port is held.
- AC3, second half: live is not on 1.1.0. It needs the user's yes.
- major (from T2/T3, also in live 1.0.0, not retested here): src/server.js:11, a request such as `//` stops the server, and nothing restarts it. Fix it, or the user accepts it.
- minor: 1.1.0 is deployed from an uncommitted tree. Keep package.json and src unchanged until live, and check them against the sha256 above.
