# Results

# v0.3

Run on 2026-12-25 in Claude Code only, with the runners' default model, a mid-size one.
Codex and Cursor are still untested.

All planned v0.3 tests pass on the fixed skill. The first runs failed in ways that matter
to users: see "Problems found".

## Routing: 25 requests

The 20 from v0.2, plus 5 new ones for the new roles, all held out.

| Pass | Version | Tuned | Held-out |
|---|---|---|---|
| Final 1 | ff34f0e | 10/10 | 15/15 |
| Final 2 | ff34f0e | 10/10 | 15/15 |
| Final 3 | ff34f0e | 10/10 | 15/15 |
| Earlier | c8d3631 | 10/10 | 15/15 |

## Project tests

One run each on the version shown. After 59692b9 only the wording about temporary files
changed.

| Test | Solo | Separate agents | Cost: Solo / separate |
|---|---|---|---|
| `parallel`, session killed while two engineers build | | 16/16 on ff34f0e | $0.90 after the kill |
| `overlap`: two tasks need the same file | | 17/17 on 59692b9 | $0.99 |
| `release`: staging, back, forward, approval, live | 11/11 on ff34f0e | 15/15 on 59692b9 | $0.21 / $1.00 |
| `bug` | 8/8 on 59692b9 | 12/12 on 59692b9 | $0.18 / $0.54 |
| `resume` | 12/12 on 59692b9 | 15/15 on 59692b9 | $0.18 / $0.38 |
| `secret` | 11/11 on 59692b9 | 15/15 on ff34f0e | $0.22 / $0.77 |
| `todo` | 12/12 on ff34f0e | | $0.31 |

- **Parallel saves little on a small job.** In the first run (bbc5f47, 16/16) the two build
  tasks took 35 and 93 seconds, and the round took 96. That saved 32 seconds of about 9
  minutes.
- **After the kill**, a new session that was told nothing found both copies, brought the
  work back and removed the copies. The user's branch, history and own edit were unchanged.
- **`overlap`**: the skill gave the shared file to one engineer and moved the other's small
  change into that task.
- **`release`** copies files between folders on one machine. No real service was deployed.
- Separate agents cost two to five times as much as Solo.

## Problems found

All were in the skill, and all are fixed in this version.

- **Unsafe cleanup.** Agents stopped programs with `pkill` in the killed-session, `overlap`
  and `release` tests, and deleted by wildcard in `/tmp` in `overlap`. On a real machine
  that can stop the user's own server. The v0.2 `studio` run did it too and nobody noticed, so
  **v0.2 has this problem**. The skill now forbids it.
- The first wording of that rule was not enough: `todo` scored 11/12 because the agent
  deleted its own files with a wildcard. The skill now says to use one temporary folder.
- **Checks out of order.** In one `overlap` run, a repeated QA task and review ran at the
  same time, so the review missed a new test file. The skill now says to wait for QA.

## Changes to the tests

- New checks, for all project tests: no program stopped by name, nothing deleted by
  wildcard in `/tmp`. For `parallel` and `overlap`: only two engineers may overlap.
- `release` with agents first scored 12/14. The job is small, so the skill rightly used
  Solo. The request now asks for separate agents.
- `overlap` was set up wrongly: the design did not mention the shared file. Its check also
  accepted only one task at a time (15/16 twice). It now also accepts a single owner.
- Each test session now has its own process list and `/tmp`. Before, sessions that ran at
  the same time could affect each other.

## Not tested

- Auto-start, `feature` and `studio` were not repeated. The skill's description, which
  decides auto-start, did not change
- The rule that an unlikely failure is not critical: no run needed it
- One agent failing while its session goes on, and a patch that does not apply
- A deploy to a real service, mobile apps, data dashboards, and other models

# v0.2

Run on 2026-12-24 and 25 in Claude Code only, with the runners' default model, a mid-size
one. Codex and Cursor are still untested.

All planned v0.2 tests have been run and pass. Auto-start still misses some casual requests.

## Routing: 20 requests

The 15 from v0.1, plus 5 new ones for the new roles, all held out. Held-out transcripts were
not read.

| Pass | Version | Tuned | Held-out |
|---|---|---|---|
| Final 1 | f6aeda9 | 10/10 | 10/10 |
| Final 2 | f6aeda9 | 10/10 | 10/10 |
| Final 3 | f6aeda9 | 10/10 | 10/10 |
| Earlier 1 | 4fac744 | 10/10 | 10/10 |
| Earlier 2 | 4fac744 | 9/10 | 9/10 |

The tuned miss treated monitoring a live site as a production deploy. routing.md now says
what a deploy is, which is the only change to the skill between the two versions. The
held-out miss was not looked into.

## Project tests

One run each, on 4fac744 unless noted. "Agents" is how many separate agents were started.

| Test | Solo | Separate agents | Agents | Cost: Solo / separate |
|---|---|---|---|---|
| `bug` | 7/7 | 11/11 | 4 | $0.19 / $0.60 |
| `secret` | 10/10 | 14/14 | 11 | $0.17 / $1.58 |
| `resume` | 11/11, left in Subagent mode, finished in Solo | 14/14, left in Solo, finished with agents | 3 | $0.16 / $0.54 |
| `todo` | 11/11 | not run | | $0.34 |
| `feature` | not run | 13/13, before the last five roles were added | 9 | $1.45 |
| `studio`: web app with a database | not run | 13/13, all six new roles | 11 | $2.95 |

- Costs are the tool's own estimates. In `bug` and `resume`, separate agents used about
  three times as much. In `secret` they also found and fixed two more problems, so the two
  runs did different work.
- `studio`: the finished app was also used by hand in Chromium. Adding a class, booking, the
  waiting list, refusing a duplicate, moving up after a cancellation and a restart all
  worked. Its own 48 tests pass.
- `feature` and `secret`: the checks found real problems that nobody had planted.
- Checkers can be too strict: in `secret`, QA called a one-cent error critical although it
  only happens with totals around minus 90 trillion. That cost an extra round.

## Auto-start: 22 requests

21/22 with the v0.2 description. The 7 requests written for v0.2 and not tuned to scored
6/7. The miss was a flat arguing about whose turn it is to do the dishes, and it was missed
both times. The multiplication request that v0.1 missed now works.

## Changes to the tests

- `secret` first scored 13/14. The check read the `attempts` counter, which goes back to 0
  when the user allows another try after three. It now also reads the handoff, which keeps
  every failed try. The saved project was graded again, without a new run.
- Auto-start sessions had a small budget. They could see it, and one skipped the team to
  save money. They now stop after a few steps instead.
- An account usage limit cut off four project tests and six auto-start sessions. Those were
  thrown out and run again. The runners now report this as not valid instead of a failure.
- The project test runner counted some costs twice. Fixed.

## Not tested

- Production deploys, mobile apps, data dashboards and prototypes
- What happens when a separate agent stops halfway through its task
- Other models

# v0.1

Run on 2026-12-24 in Claude Code only, with the runners' default model, a mid-size one.
Nobody has reported results for Codex or Cursor yet. Model output varies, so expect small
differences when you repeat this.

All planned v0.1 tests for Claude Code have been run and pass. Auto-start is not fully
reliable: see below.

### Routing: 15 requests

Each request ran in a fresh session that could see only the skill, a few project files
and the request. A case passes if the lead is right, every required role is there, no
unneeded role is, and each missing role has a sensible stand-in. The 5 held-out cases
were drawn at random before the first run, and their transcripts were not read.

Final result, three passes on the same version (commit 966959d): **15/15 cases passed
every time.** Only the skill's description has changed since.

| Pass | 10 tuned cases | 5 held-out cases |
|---|---|---|
| 1 | 10/10 | 5/5 |
| 2 | 10/10 | 5/5 |
| 3 | 10/10 | 5/5 |

Earlier versions, and what they led to:

| Round | Tuned | Held-out | What went wrong and what changed |
|---|---|---|---|
| First run | 6/10 | 4/5 | The team line was announced between tool calls, where the tool shortened it. The skill now repeats it in the message that ends the turn |
| Second | 8/10 | not run | A one-role team had no lead marked. A CLI tool lost its writer and release manager. Both rules were tightened |
| Third | 9/10 | not run | A tool for the user's own photos counted as personal data. That term is now defined |
| Three passes (commit d3b3df7) | 29/30 runs | 13/15 runs | One tuned run skipped routing.md and dropped QA. That rule is now in SKILL.md. The two held-out failures were not looked into |

The last row counts one more pass than the runner first printed: it had mistaken `...`
inside a file for a path outside the project. The runner was fixed and the saved
transcripts graded again.

### Project tests

Repeated once on the same version as the final routing passes.

| Test | First run | Final version |
|---|---|---|
| `todo`: build an app from start to finish | 11/11 checks | 11/11 |
| `bug`: QA finds a planted bug | 7/7 | 7/7 |
| `secret`: Security finds a planted key | 9/10, then 10/10 after a fix | 10/10 |
| `resume`: carry on a half-finished project | 10/10 | 10/10 |

- `todo`: stopped for approval of the plan and again of the design. The first app was used
  by hand in Chromium: add, tick, delete and reload all worked, and HTML typed as a task
  stayed plain text.
- `bug`: QA's new test showed shares adding up to 999 instead of 1000. The engineer role
  fixed it and QA ran again.
- `secret`: the first run scored 9/10. Security reported the key as critical, with its
  file and line, but the re-check overwrote that finding. The handoff format now keeps it.
- `bug` and `secret` began as one test. There the Code Reviewer found the key before
  Security ran, which was good work but proved nothing about Security, so the test was
  split. Its check for the key also wrongly counted a git-ignored `.env` file as code.

### Auto-start: does the skill start by itself?

The skill is installed and the request does not name it. One run per request.

| Round | Result |
|---|---|
| First description | 6/10. It stayed out of all five small jobs, but missed four of the five it should take, and missed them again on a second try |
| Current description | 10/10 on the same requests |
| Current description, five new requests | 4/5. It missed a casual request for something to practise multiplication on a tablet |

If the skill does not start, name it: "use the multi-orca-agent skill".

### Not tested

- Mobile apps, data dashboards and prototypes in routing (the `todo` test covers a small
  app)
- Deploying, and anything that needs the ship phase

### CI

All three jobs passed on commit b2453cb: the validator with the repo rules and script
tests, the web links, and the secret scan. The scan job first proves that the scanner
catches a random fake key, then scans every commit.
