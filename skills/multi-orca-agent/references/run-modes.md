# Run modes

| Mode | How it works | Status |
|---|---|---|
| solo | One agent takes each role in turn | Available, the default |
| subagent | A fresh subagent per role, one at a time | Not in this version |
| parallel | Subagents in separate git worktrees | Not in this version |

All modes write the same files. If state.json names a mode this version or this tool
cannot run, change `mode` to `solo`, tell the user in one line, and continue.

## Before the first task

1. Record in `.team/docs/tasks.md`: the request in the user's words with any secrets
   removed, the acceptance criteria, and the starting point.
2. The starting point is what reviewers compare against. In a git repo, write the
   output of `git rev-parse HEAD`, and list any files that `git status --short`
   already shows as changed: those edits are the user's, not the team's. Without git,
   write "no git".
3. Add the tasks you know about to state.json. Checks are separate tasks: building,
   testing, reviewing and the security check each get their own id. After the design
   is approved, add the build and check tasks from its work split.

For a Small job there is no PRD. Write the acceptance criteria in tasks.md yourself,
from the request.

## Solo loop

Repeat until no task is left:

1. **Pick.** Take the first `todo` task whose `depends_on` are all `done`. Set it to
   `doing`. Set `phase` to that task's phase.
2. **Switch role.** Say which role you are now taking. Read its file again, even if
   you read it earlier, then the files under its "Read first".
3. **Work** through the role's steps, inside its edit rights and the task's `owns`.
4. **Hand off.** Write `.team/handoffs/<id>-<role>.md`.
5. **Switch back to supervisor and check.**
   - The handoff has evidence for every "Done when" line.
   - The files that changed match `owns`: compare with `git status --short`.
   - Set the task to `done` or `blocked`, or follow "When a check fails" in the gates
     file.
6. **Gate.** If that was the last task of the phase, check the gate before going on.

Save state.json at every status change, not at the end. If the session stops, that
file is all the next one has.

## Reviewing your own work

In Solo mode the reviewer is the same agent that wrote the code, so memory is the
main risk. For qa-engineer, code-reviewer and security-engineer tasks:

- Start from the acceptance criteria and the diff. Read the maker's handoff last.
- Get the diff with `git diff <starting point>`. It leaves out untracked files: list
  those with `git status --short` and read each one in full. Without git, read every
  file listed in `files_changed`.
- Run the commands again yourself. Output copied from the maker's handoff is not
  evidence for a check.
- For each criterion, look for an input that breaks it before you accept it.
- Do not explain a problem away because you know why the code is like that. If a
  reader would trip over it, report it.

## Resume

1. Read `.team/state.json`, `.team/docs/tasks.md` and `.team/decisions.md`. Then read
   the handoffs of unfinished tasks and of the tasks they depend on.
2. Check the state against the files before trusting it:
   - `done` with no handoff, or a handoff without evidence: set it to `todo`.
   - `doing`: the last session stopped midway. If its handoff says `done`, run the
     evidence command again and accept it if it holds. If not, look at the files it
     `owns`, keep the work that is sound, and carry on from there.
   - `failed`: ask the user before trying again. If they agree, set `attempts` to 0.
3. An approval that is `pending` is still pending. Show the result and ask again,
   whatever the documents say.
4. Tell the user in one line: the phase, how many tasks are done, and what is next.
   Then return to the loop. Do not redo tasks that are `done`.

If state.json is not valid JSON, or `schema` is not 1, do not guess. Rebuild it from
the handoffs if you can, show the user what you rebuilt, and ask before continuing.

## Optional check

If Python 3 is available, `python3 <skill folder>/scripts/check_team.py <project>`
checks state.json and the handoffs. It is read-only. Skip it if Python is missing.
