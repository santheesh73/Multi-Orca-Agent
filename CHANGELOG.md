# Changelog

There are no published releases. The version numbers mark steps in the work, and the `main` branch
always has the newest one.

## Since 1.3.2

- The README is shorter and has a diagram of the team. Details about modes and other tools moved to the
  guide

## 1.3.2 (2026-12-26)

A new app in Subagent mode and a release now pass every check. [Results](evals/RESULTS.md).

- Fixed: a snapshot could miss an edit that kept a file's size and was made in the same moment as a git
  command
- A budget that the agent can see is no reason for it to choose a cheaper mode. It names it, and you choose
- The release plan writes out the commands to go back for each environment, ready to paste
- Checks in Solo mode record a snapshot too, so that a repeated check can look at the change only
- The free tests for the snapshots and for `check_team.py` also run on macOS and Windows in CI

## 1.3.1 (2026-12-26)

Fixes after an audit, and two more that the test runs led to: the sre's check and running the snapshot from
the file. [Results](evals/RESULTS.md).

- Fixed: when the project is a subfolder of a git repo, the scope check now sees changes in the whole
  repo and compares the names correctly. So do the commands for Parallel mode, for putting a file
  back and for unpacking the old code
- Fixed: a snapshot could put an untracked `.env` or key file into git's object store. Files whose
  name looks like a secret are now left out, and named to you once. **Snapshots from earlier versions may
  still hold such a value** in your local `.git`. No branch points to it, so a normal push
  does not send it. A secret in a file with an ordinary name is not recognised
- The snapshot now runs straight from the skill's file. In our tests agents often retyped it shorter, and
  lost the lines that keep secrets out
- Fixed: a snapshot that failed looked like a success. Git repos inside the project no longer stop it.
  They are named, because the scope check cannot see inside them
- `check_team.py` finds more: skipped approvals that were needed, a job done before the ship approval,
  tasks that wait for each other, two tasks at once, shared files in Parallel mode, and reviewers
  that own files. It notes missing checks, and wrong types no longer crash it
- After a live deploy, the sre checks for two minutes and leaves a longer watch to you. In a test it
  watched for 30 minutes, which could not outlast the session
- The plugin has a new version, so that people who installed it get the changes
- The README says for each mode which version was last tested, and small tasks cost 4 to 38 times as much
  as asking directly, not 4 to 50
- Install steps for Codex, Antigravity, Cursor, Gemini CLI, GitHub Copilot CLI and OpenCode, and which
  of them were seen to find the skill. None has done work with it in our tests yet
- The README lists what you need, and how to install for all projects, by hand, update and remove
- In Codex the skill has to be named, because Codex does not show its model what skills are for
- The snapshot commands say that they need bash, also on Windows

## 1.3.0 (2026-12-26)

- **The skill starts only when you ask for it**: by name, for a team or a role, for a plan to approve,
  for separate checks or a record, or to carry on with a `.team/` folder. Before, it started for
  anything new or large. To get the team as before, add "use the team" to your request
- A small job also stops for a plan if you ask to approve one, and uses separate checkers if you ask
  for independent checks
- The README says first what the skill does and does not give you
- Two harder tasks in the comparison with using no skill, `rooms` and `stock`. The model
  passed every check of both without the skill, in three runs each

## 1.2.0

- A feature that a document in the project already describes is a small job, without a product
  manager and an architect. A change to the database or a new screen still makes it a medium one
- After a repair, QA, the reviewer and security check only what changed since they last looked.
  All tests still run
- A medium job asks once, for the plan and the design together. A large one still asks twice
- Extras that nobody asked for stay out of the plan. They are named when the job is done, with
  what can go wrong without them, and offered as a separate job
- Clearer: what a caller sends comes back unchanged, and a converted value gets a new name. The
  old wording could be read both ways
- A new task in the comparison with using no skill, `payroll`. On four larger tasks the skill scored
  the same in the latest run of each, for 2.5 to 10 times the cost
- Payments, which bring in the security engineer, now means that money moves. Working out a price
  does not count by itself
- Six new routing requests for features that a document describes

## 1.1.0

- A clear small feature is now a small job: engineer, QA and reviewer in one session, without
  stopping for a plan. A gap with a normal default is filled and named at the end
- Medium jobs use the new Mixed mode: one agent plans and builds, separate agents check
- Only an API that people outside the project use brings in the architect and the writer
- Protection nobody asked for, and problems from before the job, are reported instead of
  holding up the work. A secret in the code still does
- A plan and a design keep the meaning of existing fields
- Three larger tasks in the comparison with using no skill. The skill scored the same or one
  check worse, for 7 to 14 times the cost
- A new request after a finished job starts a new round: the old plan is archived, decisions
  and handoffs stay, and task ids go on. With unfinished work you are asked what to do with it
- New project test `again`: a second request after a finished job, which changes what an old
  test expects
- Fixed: a check that had passed was not repeated after the code changed again
- Fixed: changes you had not committed could be blamed on a task, or hide what it did. Each
  task is now compared with a snapshot from just before it. `state.json` has a new optional
  field for it, `before`
- Fixed: a wanted change got stuck when an old test expected the old behaviour
- Fixed: a role added to a small job, or a release manager on a tool, could land in a phase
  that was skipped
- Fixed: a repo without commits had no starting point for the reviewers
- Fixed: nobody split the work when there was no architect or scrum master
- Fixed: without a temporary folder, a snapshot could write a file outside the project

## 1.0.0

- A guide, three examples from our own tests, and issue and pull request templates
- A comparison with using no skill: four tasks with hidden checks, the same model and the
  same approvals for both sides. On these small tasks the skill scored the same and cost far
  more
- The parts that were new in 0.4.0 are now tested with a model
- Fixed: a design could change what an existing function does without a need
- Fixed: a review could send work back over input far larger than anyone would use

## 0.4.0

Tested with a model as part of 1.0.0.

- The last three role files: mobile-engineer, ai-ml-engineer, data-analyst. No role needs a
  stand-in any more
- A plugin for Claude Code, generated from the skill, with one agent type per role that
  cannot start other agents
- New tests: one project per new role with hidden checks, running a project test through the
  plugin, and unseen routing requests

## 0.3.0

- Parallel mode: engineers build at the same time, each in its own copy of the project, if
  the user says yes. Nothing is committed for the user
- Four more role files: devops-engineer, sre, release-manager, technical-writer. The other 3
  use a stand-in
- Releases: the new version and the way back are tried on staging before the user is asked,
  and a yes covers one version in one place
- A failure that real use would never reach is no longer critical
- Fixed: agents could stop programs by name (`pkill`) or delete by wildcard in `/tmp`, which
  could hit the user's own programs and files. 0.2.0 has this problem
- Fixed: a repeated review could start before QA had finished
- New tests: two engineers at once, two tasks that share a file, a session killed during the
  build, a practice release, and unseen routing requests

## 0.2.0

- Subagent mode: each task goes to a fresh agent, one at a time. Used for Medium and Large
  jobs when the tool can start separate agents, with Solo mode as the fallback
- Six more role files: business-analyst, scrum-master, ui-ux-designer,
  frontend-engineer, backend-engineer, database-administrator. The other 7 use a stand-in
- The skill starts by itself on more casually worded requests
- New tests: a feature and a web app built by separate agents, changing mode halfway, and
  unseen routing and auto-start requests
- Fixed: the project test runner counted some costs twice

## 0.1.0

First version.

- Supervisor with routing for 19 roles, approval gates and Solo mode
- Six role files: product-manager, system-architect, fullstack-engineer, qa-engineer,
  code-reviewer, security-engineer. The other 13 use a stand-in
- Shared `.team/` format for state, handoffs and decisions, with an optional checker
- Routing tests and three project tests, with steps to repeat them in other tools
- CI: spec validator, repo rules, link check and secret scan
