# Shared files: state, tasks, handoffs, decisions

Every run mode writes these same files, so another session or another tool can
pick the project up. All paths are relative to the project root.

| Path | Holds | Written by |
|---|---|---|
| `.team/state.json` | Where the project stands | Supervisor only |
| `.team/docs/tasks.md` | The request, task goals, acceptance criteria | Supervisor only |
| `.team/decisions.md` | Choices and reasons | Supervisor only |
| `.team/docs/*.md` (others) | `prd.md`, `rules.md`, `architecture.md`, `api-contract.md`, `ux.md`, `work-split.md`, `release.md`, `runbook.md` | The role that owns the document |
| `.team/handoffs/<id>-<role>.md` | The result of one task | The role that did the task |

Never put a secret in any of them. Write where it is and what kind it is, for
example "live API key at config/dev.env:4", and leave the value out.

## state.json

Valid JSON, these fields only:

| Field | Values |
|---|---|
| `schema` | `1` |
| `mode` | `solo`, `subagent`, `parallel` |
| `size` | `small`, `medium`, `large` |
| `phase` | `plan`, `design`, `build`, `verify`, `ship`, `support`, `done` |
| `approvals.plan`, `.design`, `.ship` | `pending`, `approved`, `skipped` |
| `tasks[].id` | `T1`, `T2`, ... never reused |
| `tasks[].role` | The role file that does the work. For a stand-in, the stand-in's name |
| `tasks[].status` | `todo`, `doing`, `done`, `blocked`, `failed` |
| `tasks[].depends_on` | Task ids that must be `done` first |
| `tasks[].owns` | Files or globs this task may change. `[]` for tasks that only report |
| `tasks[].attempts` | How many times the work was tried and not accepted. Starts at 0 |

Task status:

- `todo`: not started, or sent back for another try.
- `doing`: in progress. At most one task at a time, except in Parallel mode.
- `done`: its handoff says `done`, has evidence, and the supervisor checked it.
- `blocked`: waiting for the user or for something outside the project.
- `failed`: tried 3 times and not accepted. Only the user can restart it.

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
| `attempts` | Only after a retry. One line per failed try, in the maker's and the checker's file |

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
- Reviews: what was compared (for example "git diff 4f2c1e0, 6 files, plus 2
  untracked files") and each finding as `file:line`, or "no findings" plus what was
  checked.

If a command could not be run, write "not run" and why. Never describe output you
did not see.

## decisions.md

Append one line per choice, newest last. Never rewrite old lines.

```markdown
- 2026-03-02 | SQLite, not Postgres | one user, no server to run | system-architect
- 2026-03-02 | Plan approved by the user | reply: "looks good" | supervisor
```
