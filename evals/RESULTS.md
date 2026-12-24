# Results: v0.1

Run on 2026-12-24 in Claude Code only, with the runners' default model, a mid-size one.
Nobody has reported results for Codex or Cursor yet. Model output varies, so expect small
differences when you repeat this.

All planned v0.1 tests for Claude Code have been run and pass. Auto-start is not fully
reliable: see below.

## Routing: 15 requests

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

## Project tests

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

## Auto-start: does the skill start by itself?

The skill is installed and the request does not name it. One run per request.

| Round | Result |
|---|---|
| First description | 6/10. It stayed out of all five small jobs, but missed four of the five it should take, and missed them again on a second try |
| Current description | 10/10 on the same requests |
| Current description, five new requests | 4/5. It missed a casual request for something to practise multiplication on a tablet |

If the skill does not start, name it: "use the multi-orca-agent skill".

## Not tested

- Mobile apps, data dashboards and prototypes in routing (the `todo` test covers a small
  app)
- Deploying, and anything that needs the ship phase

## CI

All three jobs passed on commit b2453cb: the validator with the repo rules and script
tests, the web links, and the secret scan. The scan job first proves that the scanner
catches a random fake key, then scans every commit.
