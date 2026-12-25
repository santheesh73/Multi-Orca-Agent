# Run modes

| Mode | How it works | Status |
|---|---|---|
| solo | One agent takes each role in turn | Available |
| mixed | You take the planning, design and build roles, a fresh agent takes each check | Available |
| subagent | A fresh agent per task, one at a time | Available |
| parallel | Build tasks at the same time, each in its own copy | Available, if the user says yes |

All modes write the same files, so a project can change mode between two tasks.

## Choose the mode

1. The user asked for a mode: use it. Their choice stands until they change it, so
   record it in decisions.md.
2. The job is Small: `solo`.
3. You have a way to start another agent that begins with an empty context and can read
   files, write files and run commands in this project: `mixed` for a Medium job,
   `subagent` for a Large one.
4. Otherwise: `solo`.

`parallel` is never chosen for the user. Offer it with the design, as the parallel mode
file says, and switch to it only for the build phase. Back in the verify phase, use
`subagent`.

If you cannot start agents, use `solo`, whatever state.json says. If you can, but not
several at once, use `subagent` instead of `parallel`. Tell the user which mode you use and
why in one line, for example: "Separate agents do the checks, which finds more but uses more
of your plan or credits. Say 'solo' for the cheaper way."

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

## Mixed loop

The Solo loop, except that every qa-engineer, code-reviewer and security-engineer task goes
to a fresh agent. For those, follow steps 1 to 5 of the Subagent loop and use its brief. If a
check fails, take the maker's role again and fix it yourself, then start a fresh agent for
the repeated check.

## Subagent loop

You stay the supervisor for the whole job. You pick tasks, brief agents, check their
work, keep state.json and talk to the user. In `subagent` mode, never do a role's work
yourself, not even a small fix.

Repeat until no task is left:

1. **Pick** a task as in the Solo loop, and set it to `doing`.
2. **Note what is there**: the output of `git status --short` and
   `git diff --stat <starting point>`.
3. **Start one fresh agent** with the brief below. Do not pass on this conversation, and
   do not reuse an agent from another task, not even for a retry. If you can choose
   between types of agent, and one is described as this role of this skill, start that type
   with the same brief.
   Wait until it has finished before you do anything else. Only one agent runs at a time,
   except for build tasks in `parallel`. That goes for repeated checks too: the reviewer
   starts after QA has finished, because it reads QA's tests and handoff.
4. **Check** its handoff as in step 5 of the Solo loop. Compare the files with what you
   noted in step 2: a task whose `owns` is `[]` must have changed only its handoff.
   Undo nothing yourself. If a file outside `owns` changed, treat it as a failed check.
5. **Gate**, as in the Solo loop.

The brief. Fill in every line and leave out the ones that do not apply:

```
You are the <role> in a software team. Do this one task yourself, then stop. Do not
start other agents, do not choose a team, and do not load the multi-orca-agent skill.
Someone else supervises.

Project: <absolute path>
Task: <id>. <goal from tasks.md>
Criteria: <AC ids and the file they are in>
Role file: <absolute path>. Read it first and follow it.
Handoff format and evidence rules: <absolute path of handoff-format.md>
Severity levels: <absolute path of gates.md>, section "Severity"
Checking rules: <check tasks only: absolute path of run-modes.md>, section "Checking work"
Starting point: <commit and the user's own changed files, from tasks.md>
You may change: <owns>, and .team/handoffs/<id>-<role>.md. Nothing else.
Last try failed: <retries only: the finding, copied from the check's handoff>

Where the role file names SKILL.md, read only the part it names. You cannot ask the
user anything: if you need a decision, write the handoff as `blocked` with the question
and a default. Never put a secret in a file or in your reply. Stop only programs you
started, by their process id, never with `pkill` or `killall`. Put scratch files in one new
folder (`mktemp -d`) and delete that folder at the end, never with a wildcard. When the handoff is
written, reply with its status, its path and one sentence.
```

Do not add your own opinion of the work to a check's brief. "This should be fine" is
what a fresh agent is there to avoid. Never put a secret in a brief.

**Blocked with a question:** ask the user, record the answer in decisions.md, then
start a fresh agent for the same task with the answer in the brief.

**The agent fails:** it cannot start, stops early, or leaves no complete handoff. Start
one more fresh agent for the task and say what was missing. This does not count as an
attempt, because there was no work to judge. If that fails too, set `mode` to `solo`,
record it in decisions.md, tell the user in one line, and carry on with the same task.

## Checking work

For qa-engineer, code-reviewer and security-engineer tasks, in every mode. In Solo mode
the checker is the same agent that wrote the code, so memory is the main risk.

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
   the handoffs of unfinished tasks and of the tasks they depend on. Choose the mode
   again, because this tool may differ from the last one, and save it.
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
