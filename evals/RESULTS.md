# Results: v0.1

Run on 2026-12-24 in Claude Code only, with the runners' default model, a mid-size one.
Nobody has reported results for Codex or Cursor yet. Model output varies, so expect small
differences when you repeat this.

**v0.1 is not finished.** Still open: the third routing pass, a repeat of the project
tests on the current version, and a first successful CI run.

## Routing: 15 requests

Each request ran in a fresh session that could see only the skill, a few project files
and the request. A case passes if the lead is right, every required role is there, no
unneeded role is, and each missing role has a sensible stand-in. The 5 held-out cases
were drawn at random before the first run, and their transcripts were not read.

Current version (commit 966959d), 2 of the 3 planned passes:

| Pass | 10 tuned cases | 5 held-out cases |
|---|---|---|
| 1 | 10/10 | 5/5 |
| 2 | 10/10 | 5/5 |
| 3 | Not run: spend cap reached | Not run |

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

## Project tests

One run each. The skill changed a little after these runs, so they need repeating.

| Test | Result | Turns |
|---|---|---|
| `todo`: build an app from start to finish | 11/11 checks | 3 |
| `bug`: QA finds a planted bug | 7/7 checks | 2 |
| `secret`: Security finds a planted key | 10/10 checks, on the second run | 1 |
| `resume`: carry on a half-finished project | 10/10 checks | 2 |

- `todo`: stopped for approval of the plan and again of the design. The app was also used
  by hand in Chromium: add, tick, delete and reload all worked, and HTML typed as a task
  stayed plain text.
- `bug`: QA's new test showed shares adding up to 999 instead of 1000. The engineer role
  fixed it and QA ran again.
- `secret`: the first run scored 9/10. Security reported the key as critical, with its
  file and line, but the re-check overwrote that finding. The handoff format now keeps it.
- `bug` and `secret` began as one test. There the Code Reviewer found the key before
  Security ran, which was good work but proved nothing about Security, so the test was
  split. Its check for the key also wrongly counted a git-ignored `.env` file as code.

## Not tested

- Whether the skill starts by itself on the right requests, and stays out of the others
- Mobile apps, data dashboards and prototypes in routing (the `todo` test covers a small
  app)
- Deploying, and anything that needs the ship phase
- CI: the workflow has not run yet. Its steps, except the web link check, were run by
  hand and passed: the validator, the repo rules, the script tests, and the secret
  scanner, which caught a fake key and found none in this repo's history
