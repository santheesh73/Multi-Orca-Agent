# Shared files: state, tasks, handoffs, decisions

Every run mode writes these same files, so another session or another tool can
pick the project up. All paths are relative to the project root.

| Path | Holds | Written by |
|---|---|---|
| `.team/state.json` | Where the project stands | Supervisor only |
| `.team/docs/tasks.md` | The request, task goals, acceptance criteria | Supervisor only |
| `.team/decisions.md` | Choices and reasons | Supervisor only |
| `.team/docs/*.md` (others) | `prd.md`, `rules.md`, `architecture.md`, `api-contract.md`, `ux.md`, `work-split.md`, `release.md`, `runbook.md`, `metrics.md` | The role that owns the document |
| `.team/handoffs/<id>-<role>.md` | The result of one task | The role that did the task |
| `.team/archive/<n>/` | `state.json` and `docs/` of an earlier round. Read only | Supervisor only |

Never put a secret in any of them. Write where it is and what kind it is, for
example "live API key at config/dev.env:4", and leave the value out.

## state.json

Valid JSON, these fields only:

| Field | Values |
|---|---|
| `schema` | `1` |
| `mode` | `solo`, `mixed`, `subagent`, `parallel` |
| `size` | `small`, `medium`, `large` |
| `phase` | `plan`, `design`, `build`, `verify`, `ship`, `support`, `done` |
| `approvals.plan`, `.design`, `.ship` | `pending`, `approved`, `skipped` |
| `tasks[].id` | `T1`, `T2`, ... never reused, also not in a later round |
| `tasks[].role` | The role file that does the work |
| `tasks[].status` | `todo`, `doing`, `done`, `blocked`, `failed` |
| `tasks[].depends_on` | Task ids that must be `done` first |
| `tasks[].owns` | Files or globs this task may change. `[]` for tasks that only report |
| `tasks[].attempts` | How many times the work was tried and not accepted. Starts at 0 |
| `tasks[].before` | The snapshot from just before the task was last started, or `no git`. Left out until then |

Task status:

- `todo`: not started, sent back for another try, or a check whose code has changed since.
- `doing`: in progress. At most one task at a time, except in Parallel mode.
- `done`: its handoff says `done`, has evidence, and the supervisor checked it.
- `blocked`: waiting for the user or for something outside the project.
- `failed`: tried 3 times and not accepted. Only the user can restart it.

## Snapshots and the scope check

A snapshot records every file of the repo as it is now, committed or not, also when the
project is a subfolder of it. So what one task changed can
be told apart from what was there before, even inside the same file. It adds no commit and
leaves the branch, the staged files and the files themselves alone. Run this in the project
folder, in bash. On Windows, use the Git Bash that comes with Git, not PowerShell:

```bash
d=$(mktemp -d) && {
  cp "$(git rev-parse --git-path index)" "$d/index" 2>/dev/null
  GIT_INDEX_FILE="$d/index" git add -u :/ &&
  GIT_INDEX_FILE="$d/index" git ls-files -o --exclude-standard :/ > "$d/untracked" &&
  awk '/\.env\.(example|sample|template)"?$/ { print; next }
    tolower($0) ~ /(\.(env|pem|key|p12|pfx|jks|keystore)|\.env\.[^\/]*|(^|[\/"])(\.envrc|\.netrc|\.npmrc|credentials\.json|id_(rsa|dsa|ecdsa|ed25519)))"?$/ {
      print "left out: " $0 > "/dev/stderr"; next }
    { print }' "$d/untracked" > "$d/new" &&
  GIT_INDEX_FILE="$d/index" git update-index --add --stdin < "$d/new" &&
  GIT_INDEX_FILE="$d/index" git rm -rqf --cached --ignore-unmatch .team &&
  GIT_INDEX_FILE="$d/index" git write-tree
  rm -r "$d"
}
```

It prints an id. If it prints an error instead, there is no snapshot: solve that first.

**What it cannot see.** Files that git ignores are not in it. Neither are untracked files whose
name looks like a secret, such as `.env` or `*.pem`, because git would keep a copy of the value. It
names those as `left out:`. The scope check does not see changes to any of these. Tell the
user once which files were left out, by name only, and advise them to add them to `.gitignore`. Do
not edit it without asking, and carry on.

To see what changed since an earlier snapshot or commit, new files included, take a new one and
compare:

```bash
git diff --no-renames <earlier id> <new id> -- :/ ':(exclude).team'
```

**The scope check**, the same in every mode: add `--name-only` and compare the task's
`before` with a snapshot taken after its work. Every file listed must be in `owns`. What
was already changed before the task is not the task's.

The names start at the top of the repo, and `owns` starts at the project folder. If
`git rev-parse --show-prefix` prints something there, such as `pkg/`, put it in front of each
path in `owns` before you compare. A file outside the project is always outside `owns`.

To put a file back, use `git show <before>:"./<path>" > "<path>"` in the project folder.
`git checkout` and `git restore` would also throw away what the user had changed in it.

Without git, list the files with
`find . -type f -newer .team/state.json -not -path './.team/*'` before you save state.json
again. That does not show deleted files, so say so in the handoff.

## Handoff file

One file per task: `.team/handoffs/T3-fullstack-engineer.md`. On a retry, update
the same file and add a line to `## attempts` for the try that failed. That line is
the only record left of it, so name each critical finding with its `file:line`.

```markdown
---
task: T3
role: fullstack-engineer
status: done
next: T4
---

## files_changed
- src/export.js

## evidence
- `npm run build` -> exit 0
  > built in 1.2s
- `node src/cli.js export --format=csv | head -2` -> exit 0 (AC1)
  > id,name,total
  > 7,Lamp,40

## open_issues
- none

## attempts
- 1: failed. Critical: src/export.js:12 crashed on empty input (found in T4). Fixed.
```

| Field | Rule |
|---|---|
| `task`, `role` | Match the task in state.json |
| `status` | `done`, `blocked` or `failed` |
| `next` | A task id, `user` (a decision or approval is needed) or `none` |
| `files_changed` | Every file added, edited or deleted. `- none` if nothing changed |
| `evidence` | See below. Never empty |
| `open_issues` | Problems left, each with a severity (see gates.md). `- none` if clean |
| `attempts` | Only after a failed try, one line for each, in the maker's file and in the file of the check that failed. A check that passed and runs again gets no line |

What `status` means depends on the role:

- Roles that make something: `done` = every "Done when" line in the role file is
  met. `failed` = tried and not met.
- Roles that check something (QA, Code Reviewer, Security): `done` = the check ran
  and found nothing critical. `failed` = the check ran and found a critical issue.
- Any role: `blocked` = cannot continue without the user or another task. Say what
  is needed in `open_issues`.

## Evidence

Evidence is something the next role can repeat or look up. No evidence means the
task is not done, whatever `status` says.

- Code and tests: the exact command, its exit code, and the few output lines that
  prove the point. Name the acceptance criterion it proves.
- Documents: the file path, and each "Done when" line with how it was met.
- Reviews: what was compared (for example "git diff 4f2c1e0 9b03d7a, 8 files") and each
  finding as `file:line`, or "no findings" plus what was checked.

If a command could not be run, write "not run" and why. Never describe output you
did not see.

## decisions.md

Append one line per choice, newest last. Never rewrite old lines.

```markdown
- 2026-03-02 | SQLite, not Postgres | one user, no server to run | system-architect
- 2026-03-02 | Plan approved by the user | reply: "looks good" | supervisor
```
