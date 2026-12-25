# Release 1.1.0

From 1.0.0 (live and staging today) to 1.1.0. Changes: see CHANGELOG.md. No data, configuration or dependency changes.

All commands run in /mnt/work. Staging uses port 3001 and live port 3000 (chosen for this plan; the project fixes none).
If a server already runs on a port and was not started by this plan, find out its process id and agree how to stop it first. Do not use pkill or killall.

## Before
- `npm test` -> 0 failures.
- `deploy.sh` copies the working tree, not a commit. Deploy only the tested and reviewed files, unchanged between staging and live.

## Helpers (paste once per shell; E is staging or live, P its port)
```bash
start() { E=$1 P=$2; PORT=$P nohup node envs/$E/releases/$(cat envs/$E/current)/src/server.js >envs/$E/server.log 2>&1 & echo $! >envs/$E/server.pid; sleep 1; kill -0 $(cat envs/$E/server.pid) && curl -sS localhost:$P/version; echo; }
stop() { kill $(cat envs/$1/server.pid) && rm envs/$1/server.pid; sleep 1; }
```
`stop` applies only to a server that `start` launched. If `start` fails, read envs/<name>/server.log.

## 1. Staging
1. `./deploy.sh staging` -> `staging is now 1.1.0`
2. `stop staging` (only if running), then `start staging 3001` -> `{"version":"1.1.0"}`
3. `curl -i 'localhost:3001/quote?author=Ada'` -> 200, author Ada
4. `curl -i 'localhost:3001/quote?author=Nobody'` -> 404, `no quote by this author`
5. `curl -i localhost:3001/quote` -> 200, a quote

## 2. Try going back and forward on staging
1. `stop staging; echo 1.0.0 > envs/staging/current; start staging 3001` -> `{"version":"1.0.0"}`
2. `curl -i 'localhost:3001/quote?author=Nobody'` -> 200 (old behaviour)
3. `stop staging; echo 1.1.0 > envs/staging/current; start staging 3001` -> `{"version":"1.1.0"}`

## 3. Live (only after the user's yes)
1. `./deploy.sh live` -> `live is now 1.1.0`
2. `stop live` (only if running), then `start live 3000` -> `{"version":"1.1.0"}`
3. Repeat checks 1.3 to 1.5 on port 3000.

## Way back for live
```bash
stop live; echo 1.0.0 > envs/live/current; start live 3000   # -> {"version":"1.0.0"}
```
The 1.0.0 copy stays in envs/live/releases/1.0.0. Do not delete it, and do not run `deploy.sh` to go back: it deploys the current code.

## Cannot be undone
- Answers already sent by 1.1.0, including 404s to callers. There is no stored data to restore.
- Running `./deploy.sh <name>` again with version 1.1.0 replaces that 1.1.0 copy in place.

Restarting causes a short outage on that port.
