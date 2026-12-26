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
2. The user asked for independent checks, or for someone else to check: at least `mixed`, on a
   Small job too, if you can start agents. If you cannot, say so.
3. The job is Small: `solo`.
4. You have a way to start another agent that begins with an empty context and can read
   files, write files and run commands in this project: `mixed` for a Medium job,
   `subagent` for a Large one.
5. Otherwise: `solo`.

A budget or limit that you can see is no reason to choose a cheaper mode yourself. Name it when
you tell the user the mode, and let them choose. If the session ends early, the files let the next
one carry on.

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
2. The starting point is what reviewers compare against. In a git repo, take a snapshot
   (see "Snapshots" in the handoff format file) and write down its id and the output of
   `git rev-parse HEAD`, or "no commits" if that fails because there are none yet. The
   snapshot works either way. List any files that `git status --short` already shows as
   changed: those edits are the user's, not the team's, and the snapshot keeps them
   apart. Without git, write "no git". Tell the user once what the snapshot left out.
3. Add the tasks you know about to state.json. Checks are separate tasks: building,
   testing, reviewing and the security check each get their own id. QA depends on the
   build tasks it covers, the reviewer on QA, security on the reviewer. After the
   design gate, add the build and check tasks from its work split.
4. With no system-architect or scrum-master on the team, split the work yourself before the
   build: the goals and criteria in tasks.md, `owns` and `depends_on` in state.json. Give
   every task one role, let every criterion belong to a task, and give no file two owners.

For a Small job there is no PRD. Write the acceptance criteria in tasks.md yourself,
from the request and from any project document that describes the feature: every rule in it
needs a criterion. What a caller sends comes back the same under the same name, and a value
made from it gets a new name.

## Solo loop

Repeat until no task is left:

1. **Pick.** Take the first `todo` task whose `depends_on` are all `done`. Take a snapshot
   and write it in the task's `before`, for a check too: a repeated check needs it. Do that on a retry too, unless the last try failed
   its scope check: then keep the old one. Set the task to `doing`, and `phase` to that
   task's phase.
2. **Switch role.** Say which role you are now taking. Read its file again, even if
   you read it earlier, then the files under its "Read first".
3. **Work** through the role's steps, inside its edit rights and the task's `owns`.
4. **Hand off.** Write `.team/handoffs/<id>-<role>.md`.
5. **Switch back to supervisor and check.**
   - The handoff has evidence for every "Done when" line.
   - Do the scope check from the handoff format file. A file outside `owns` is a failed
     check. Undo nothing yourself.
   - Set the task to `done` or `blocked`, or follow "When a check fails" in the gates
     file.
6. **Gate.** If that was the last task of the phase, check the gate before going on.

Save state.json at every status change, not at the end. If the session stops, that
file is all the next one has.

## Mixed loop

The Solo loop, except that every qa-engineer, code-reviewer and security-engineer task goes
to a fresh agent. For those, follow steps 1 to 4 of the Subagent loop and use its brief. If a
check fails, take the maker's role again and fix it yourself, then start a fresh agent for
each check that has to run again, with the "Already checked" line in its brief.

## Subagent loop

You stay the supervisor for the whole job. You pick tasks, brief agents, check their
work, keep state.json and talk to the user. In `subagent` mode, never do a role's work
yourself, not even a small fix.

Repeat until no task is left:

1. **Pick** a task as in the Solo loop.
2. **Start one fresh agent** with the brief below. Do not pass on this conversation, and
   do not reuse an agent from another task, not even for a retry. If you can choose
   between types of agent, and one is described as this role of this skill, start that type
   with the same brief.
   Wait until it has finished before you do anything else. Only one agent runs at a time,
   except for build tasks in `parallel`. That goes for repeated checks too: the reviewer
   starts after QA has finished, because it reads QA's tests and handoff.
3. **Check** its handoff as in step 5 of the Solo loop. A task whose `owns` is `[]` must
   have changed only its handoff.
4. **Gate**, as in the Solo loop.

The brief. Fill in every line and leave out the ones that do not apply:

```
You are the <role> in a software team. Do this one task yourself, then stop. Do not
start other agents, do not choose a team, and do not load the multi-orca-agent skill.
Someone else supervises.

Project: <absolute path>
Task: <id>. <goal from tasks.md>
Criteria: <AC ids and the file they are in>
Role file: <absolute path>. Read it first and follow it.
Handoff format, evidence, snapshots: <absolute path of handoff-format.md>
Severity levels: <absolute path of gates.md>, section "Severity"
Checking rules: <check tasks only: absolute path of run-modes.md>, section "Checking work"
Starting point: <from tasks.md>
Already checked: <only when checking again: the last snapshot this role looked at>
Before this task: <the snapshot in `before`>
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
- Get the diff from the starting point to a snapshot of now, with the commands in the
  handoff format file. It includes new files and leaves out what the user had already
  changed. If git no longer knows the starting snapshot, use the commit next to it, and
  leave out the files listed there as the user's. If that says "no commits", read every
  file of the project that git does not ignore. Without git, read every file listed in
  `files_changed`.
- Run the commands again yourself. Output copied from the maker's handoff is not
  evidence for a check.
- For each criterion, look for an input that breaks it before you accept it.
- Do not explain a problem away because you know why the code is like that. If a
  reader would trip over it, report it.

### Checking again

When a role has already finished a check in this job, and code changed or was added since, the
next check by that role covers only the change. That is so for a repeated task and for a new one.
Work that no check by this role has covered yet is still checked in full.

- The change is the diff from the snapshot in that role's last check task (`before`) to now.
  Note that id before you replace it. If it is lost, or that check never finished, check
  everything. The same goes for a project without git.
- QA runs all tests, repeats what failed, and tests the criteria that the changed code serves.
- The reviewer reads the change and whatever calls it.
- Security looks at the entry points and the data that the change touches, and searches the
  change for secrets. If it touches none, that is the result.
- Keep the earlier results in the handoff, and mark which ones were repeated.

## A new request

One job is one round. What the user asks now decides:

- **It changes the work in progress:** no new round. Update the criteria, ask for approval
  again if they had been approved, and set the tasks it affects back to `todo`.
- **`phase` is `done`:** start a new round.
- **Work is unfinished and the request is a different one:** say in one line what is
  unfinished, and ask whether to finish it first, pause it or replace it. End your turn.
  Finish first: note the new request in decisions.md and resume. Pause or replace: start a
  new round. The code stays as it is; undo half-finished work only if the user asks.

To start a round:

1. Move `state.json` and everything in `docs/` to `.team/archive/<n>/`, where `<n>` is the
   next free number. `handoffs/` and `decisions.md` stay where they are.
2. Add a line to decisions.md: the round, the request, and whether the last one was
   finished, paused or replaced.
3. Route the request and set up new files from the templates, with a new size, phase,
   approvals and starting point. Go on counting task ids from the highest one in
   `handoffs/` and `archive/`, and never use one again.
4. Under "Earlier rounds" in tasks.md, name the archived documents that still describe the
   project, such as the architecture, so that the roles read them.

Approvals, and choices such as leaving QA out, were for the earlier round and do not count
now. The mode the user chose and the answer about `.gitignore` still do.

To go back to a paused round, archive the current one in the same way and move the paused
files back. Set its `doing` tasks to `todo`, and its finished checks too if the code they
covered has changed since. Note in tasks.md what the other round changed in between.

## Resume

If `phase` is `done` and the user asks for nothing new, say so, list the open issues, and
ask what is next.

1. Read `.team/state.json`, `.team/docs/tasks.md` and `.team/decisions.md`. Then read
   the handoffs of unfinished tasks and of the tasks they depend on. Choose the mode
   again, because this tool may differ from the last one, and save it.
2. Check the state against the files before trusting it:
   - `done` with no handoff, or a handoff without evidence: set it to `todo`.
   - `doing`, a check: start it again. Its handoff may be from before the last change.
   - `doing`, any other task: the last session stopped midway. If its handoff says `done`
     and lists every failed try, run the evidence command again and accept it if it holds.
     If not, look at the files it
     `owns`, keep the work that is sound, and carry on from there. Keep its `before`; if
     it has none, use the starting point.
   - `failed`: ask the user before trying again. If they agree, set `attempts` to 0.
3. An approval that is `pending` is still pending, whatever the documents say. If its gate has
   been reached, show the result and ask again.
4. Tell the user in one line: the phase, how many tasks are done, and what is next.
   Then return to the loop. Do not redo tasks that are `done`.

If state.json is not valid JSON, or `schema` is not 1, do not guess. Rebuild it from
the handoffs if you can, show the user what you rebuilt, and ask before continuing.

## Optional check

If Python 3 is available, `python3 <skill folder>/scripts/check_team.py <project>`
checks state.json and the handoffs. It is read-only. Skip it if Python is missing.
