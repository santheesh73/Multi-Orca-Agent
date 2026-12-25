# Runbook: quotes

Working = from outside, `/version` gives the expected version, `/quote` answers 200, and on 1.1.0 `?author=Ada` gives Ada and `?author=Nobody` gives 404, each within 1 s. The service has no dependencies, database or stored data, so there is nothing to back up.

Start/stop helpers and the way back: `release.md`. Nothing restarts the server if it dies.

## Before the live deploy: port 3000 is held
On 2026-12-25 a listener that the team did not start held 3000 and answered as 1.1.0, while envs/live/current said 1.0.0. Do not deploy, and do not trust a `/version` answer from 3000, until its owner has stopped it. Do not send it `//`. While it holds the port, `start live 3000` fails (EADDRINUSE) and the way back changes nothing that callers see.

## Check
Run in /mnt/work: `check live 3000 1.1.0` (after going back: `check live 3000 1.0.0`). It must print `HEALTHY`.
It also fails if the process in server.pid is not the one holding the port.

```bash
check() { local E=$1 P=$2 V=$3 bad=0 r ino pid
  req() { r=$(curl -sS -m 1 -w ' %{http_code}' "localhost:$P$1" 2>&1); case "$r" in $2) ;; *) echo "FAIL $1 -> $r"; bad=1;; esac; }
  req /version "{\"version\":\"$V\"} 200"
  req /quote '*"author"*"text"* 200'
  if [ "$V" != 1.0.0 ]; then
    req '/quote?author=Ada' '*"author":"Ada"* 200'
    req '/quote?author=Nobody' '*"no quote by this author"* 404'
  fi
  ino=$(cat /proc/net/tcp /proc/net/tcp6 2>/dev/null | awk -v p="$(printf ':%04X$' $P)" '$2~p && $4=="0A"{print $10}')
  pid=$(cat envs/$E/server.pid 2>/dev/null)
  [ -n "$ino" ] && [ -n "$pid" ] && ls -l /proc/$pid/fd 2>/dev/null | grep -qF "socket:[$ino]" || { echo "FAIL port $P is not held by the $E server.pid"; bad=1; }
  [ $bad = 0 ] && echo HEALTHY || { echo UNHEALTHY; return 1; }
}
```

## Go-back limits (live)
Watch for 15 minutes after the deploy, running the check every 30 s:
```bash
for i in $(seq 30); do date -u +%T; check live 3000 1.1.0 || echo ALERT; sleep 30; done
```
Receiver of every alert: the person doing the deploy (the user). Nothing sends it; they must watch the output.

| Limit | Action |
|---|---|
| Wrong version, status or body, once, confirmed by a second run | Go back |
| A request over 1 s or unanswered, 2 runs in a row | Go back |
| Server process died | `cp envs/live/server.log envs/live/crash.log`, then `start live 3000`. Go back if it dies again within the 15 minutes, unless the log shows the `//` crash (also in 1.0.0, going back does not help: restart) |
| "Port not held by server.pid" | Do not go back. Find out who holds the port |
| Callers report valid requests refused because of the new 404 | Go back |

## Recovery
1. `check live 3000 $(cat envs/live/current)` and `cat envs/live/server.log`. Copy the log before any restart, because `start` overwrites it.
2. Down but version good: `rm -f envs/live/server.pid; start live 3000` (first make sure the old process is gone: `kill -0 $(cat envs/live/server.pid)` fails).
3. Go back: `stop live; echo 1.0.0 > envs/live/current; start live 3000`, then `check live 3000 1.0.0`. If `stop` fails because the process already died, run the other two commands. Never run `deploy.sh` to go back.
4. Still unhealthy: stop and call the user.

## Not covered
No monitoring runs after the 15 minutes, and none off this machine. Choice for the user: an outside uptime monitor (needs the service to be reachable and an account) and a supervisor that restarts the process (for example a systemd unit).
