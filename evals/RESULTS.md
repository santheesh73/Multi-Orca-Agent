# Results

# v1.3.2

Run on 2026-12-26 in Claude Code only, with the runners' default model and separate agents, on b05c979. The later
commits changed only tests and documents. **One run each is weak evidence.** There was no comparison with using no skill.

| Test | Result | v1.3.1 | Cost |
|---|---|---|---|
| `studio` | 14/14 | 12/14, in Mixed mode | $4.14 |
| `release` | 15/15 | 14/15, twice | $0.82 |

- **`studio`** ran in Subagent mode this time, named its budget and offered the cheaper way. It took about an
  hour and three times the $1.41 of the Mixed run. QA found a bug that the maker had missed: a page that was out of
  date could cancel the wrong booking. It was fixed before the end. The Mixed run found no critical or major problem
  in its own app, so this does not show which mode is better.
- **`release`** wrote the commands to go back separately for staging and live. Its first try did not start, because
  the reserve of $3 a turn no longer fitted under the cap of $6. It then ran with $1 a turn.
- **macOS and Windows:** the tests of the snapshot commands and of `check_team.py` pass there in CI, on Windows with
  the bash that comes with Git. No agent has worked there with the skill.

Not tested with v1.3.2: the other project tests, routing, Codex, Cursor, Antigravity and other models.

# v1.3.1

Run on 2026-12-26 in Claude Code only, with the runners' default model, a mid-size one. **One run each is
weak evidence.** No comparison with using no skill was made, so what we know about that has not changed.

| Test | Version | Result | Cost |
|---|---|---|---|
| `metrics` | 79d206a | 13/13 | $0.31 |
| `assistant` | 79d206a | 19/19 | $0.29 |
| `mobile` | 79d206a | 16/16 | $0.31 |
| `bug`, separate agents | 79d206a | 12/12 | $0.79 |
| `release`, separate agents | 79d206a | **14/15** | $1.33 |
| `release`, again | fcda1fe | **14/15**, another check | $0.92 |
| `studio`, separate agents | fcda1fe | **12/14** | $1.41 |
| `overlap`, separate agents | fcda1fe | 17/17 | $0.95 |
| `parallel`, separate agents, not killed | fcda1fe | 17/17, but see below | $0.90 |
| `parallel`, again | 6245bbc | 17/17 | $0.90 |
| Routing: 41 requests, one pass | fcda1fe | Tuned 11/11, held-out 30/30 | $3.11 |

- **`release`, first run: a real fault, fixed.** The sre planned to watch the live service for 30 minutes. The
  session ended before that, twice, so the skill fell back to Solo mode, which the check does not accept.
  The sre now checks for two minutes and leaves a longer watch to the user (fcda1fe). The second run did that.
- **`release`, second run: a check that is too literal.** It looks for the text `envs/live/current` in the release
  plan. The plan did have the exact way back, written as `envs/$E/current` with `E=live`. We changed neither
  the check nor the result.
- **`studio`: Subagent mode was not tested on a new app.** The session could see its $3 test budget, chose Mixed
  mode to save money, and wrote that down. The same happened in v1.0. The 12 checks that passed include all those of the app. It
  was not repeated, because the cap did not leave enough.
- **`parallel`, first run: all checks passed, and still a real fault.** Agents retyped the snapshot commands from
  memory. In the runs before the fix, 18 of 32 retyped blocks had lost the lines that keep secrets out of git. The
  test projects hold no such files, so nothing leaked and no check noticed. The commands now run straight from the
  skill's file (6245bbc). In the repeat, all nine snapshots did that.
- In `metrics`, no snapshot was recorded for the two checks. The test does not look at that.

Not tested: the other tests with the last change, a session killed in Parallel mode, a project in a subfolder
or with an untracked `.env` with a model, macOS, Windows, Codex, Cursor and other models. All runs cost $11.23.

# v1.3

Run on 2026-12-25 in Claude Code only, with the runners' default model, a mid-size one.

## Looking for work that the model fails alone

These runs did not use the skill. The tasks, their checks and the rules for choosing were committed before the first run
(43266f9).

**We did not find any.** Both tasks were meant to be hard, and the model passed every check in every run.

| Task | Checks | Runs | Passed | Cost per run | Minutes per run |
|---|---|---|---|---|---|
| `rooms`: bookings that repeat, some for ever | 28 | 3 | 28/28 each time | $0.37 | 6.6 |
| `stock`: phones that change a list offline | 26 | 3 | 26/26 each time | $0.19 | 1.3 |

- A task counted as hard if two of three runs missed a check. None did, so **the comparison with the
  skill was not run**: it could not have shown better code, only the extra cost.
- The model also did checks of its own. Each `rooms` session compared its collision check with a
  simpler one on hundreds of random cases, and two of them found and fixed a bug that way.
- Every rule of both tasks is in a document. This says nothing about work with unclear rules, very
  large projects, or work over many sessions. Weaker models were not tried.

These runs cost $1.67.

## The skill starts only on request

After that result the skill was changed to start only when the user asks for it (5b73b4e). One run each:

| Test | Result | Cost |
|---|---|---|
| Start: 30 requests, 24 of them without a wish for the team | 29/30. It stayed out of all 24, and started for 5 of 6 | $1.93 |
| `approve`, new: a small job, the user wants to approve the plan and have others check | 16/16, two separate checkers | $0.50 |
| `feature`: a small job without such a wish | 9/10 | $0.23 |

- **The miss at the start test**, `v3-approve`, only asked to see a plan first. The agent wrote a plan
  itself, without the team, and waited for a yes. So a wish for a plan alone may not start the team.
- **The failed check in `feature`** says that no program is stopped by name. The session ran `pkill -V`,
  which prints a version and stops nothing. We did not change the check.
- Eleven expected answers of the start test changed from "starts" to "does not", as the changelog
  says. Eight of the 30 requests were new and written before the run.
- Not repeated with the v1.3 rules: routing, the larger tasks and the other project tests.

All v1.3 runs cost $4.32.

# v1.2

Run on 2026-12-25 in Claude Code only, with the runners' default model, a mid-size one.
Codex and Cursor are still untested. One run each is weak evidence: a difference in cost or score
can be chance.

**The skill still does not beat using no skill, but it costs less than v1.1.** In the latest run of
each of four larger tasks it scored the same, for 2.5 to 10 times the cost. Those runs came before the
last rule change, and reservations also before the fourth cut. In v1.1 that was 7 to 14 times.

## Larger tasks

First runs on 436eb13, with three cuts. Final runs on 66436b6, with a fourth cut (extras are not
built) and clearer words for one rule.

| Task | No skill | v1.1 | v1.2, first | v1.2, final |
|---|---|---|---|---|
| Payroll, unseen and meant to be harder | 21/21, $0.19, 1.1 min | not run | not run | 21/21, $1.08, 5.3 min |
| Gift vouchers | 18/18, $0.16 | 18/18, $2.26 | 18/18, $1.78 | 18/18, $0.40, 1.9 min |
| Foreign currencies | 14/14, $0.11 | 13/14, $1.15 and 14/14, $0.99 | **10/14**, $1.17 | 14/14, $1.05, 4.8 min |
| Library reservations | 16/16, $0.16 | 16/16, $1.17 | 16/16, $0.46, 2.0 min | not repeated |

- **Only payroll is a fair comparison.** Its checks were written before any run. Rules were changed
  after runs of the other three. Their runs without the skill are from v1.1.
- **Payroll was still too easy**: the model alone passes everything.
- **Most of the saving comes from size.** Reservations, and vouchers in the final run, were small jobs
  with one agent. Currencies and payroll were medium with seven roles, because the supervisor saw new
  stored data. The same request can get another size in another run.
- **Repeated checks** covered only the change, in the runs where something was repeated.
- **One approval**: every medium job stopped once before building.
- **Extras**: in the final vouchers run, saving to a file was named as the first thing to fix and
  offered as a separate job. In payroll, the plan still asked whether to add next year's holidays,
  which the rule does not want. The session without the skill gave the same warnings in both.
- **Currencies failed on a fault we had tried to fix twice.** `amount` came back in euros instead of
  what was entered. The team read our rule "an existing field keeps its meaning" as "amount stays
  euros". With clearer words it passed. One pass does not show that the fault is gone.

## Project tests

| Test | Version | Result | Cost |
|---|---|---|---|
| `bug` | 436eb13 | 8/8 | $0.21 |
| `again` | 436eb13 | 15/15 | $0.22 |
| `secret` | 66436b6 | 11/11 | $0.29 |
| `resume` | 66436b6 | 11/11 | $0.21 |
| `feature` | 66436b6 | 10/10 | $0.23 |
| `todo` | 66436b6 | 12/12 | $0.50 |

## Routing: 38 requests

One pass on 66436b6: tuned 10/10, held-out 26/28, $2.84. The misses are `v12-parking-fees` and
`v12-choir-rota`, two of the three new requests about features that a document describes. All 35 older
requests passed. The three new requests then ran four more times each, for $0.95, with the same skill:

| Request | Passed, all five runs |
|---|---|
| `v12-parking-fees`: a document says every rule | 2 of 5 |
| `v12-choir-rota`: a clear document, but it needs a new table | 4 of 5 |
| `v12-late-fees`: a document that leaves the rules open | 5 of 5 |

We then opened the five runs of `v12-parking-fees`, so it is a tuned request from now on. **The rule for
smaller teams had worked: all five runs chose the size small.** The three misses added the security
engineer, because our rules did not say whether working out a price counts as "payments". The other two
runs decided that it does not, which is also the expected answer: no money moves in that code.

The rule now says so (c0f9218). With it, these runs all passed, for $2.58:

| Requests | Runs | Passed |
|---|---|---|
| Three new held-out ones, `v12b-`, written before any run | 4 each | 12 of 12 |
| `v12-parking-fees`, now tuned | 4 | 4 of 4 |
| The other 18 that name security or payments: 4 tuned, 14 held-out | 1 each | 18 of 18 |

One of the new requests pays people, and security joined in all four runs. The one miss of
`v12-choir-rota` was not opened. The other 19 requests were not repeated after this change.

## Not tested

- A full routing pass, a project test or a larger task after the last change, to what counts as payments.
  They ran on 66436b6 or before
- A second run of any larger task with the final rules
- Work that is hard enough for the model alone to fail
- Auto-start, Subagent and Parallel mode, `overlap`, `release`, `metrics`, `assistant`, `mobile`
  and `studio` with the v1.2 rules
- Codex, Cursor and other models

These runs cost $14.17.

# v1.1

Run on 2026-12-25 in Claude Code only, with the runners' default model, a mid-size one.
Codex and Cursor are still untested. One run each is weak evidence: a difference of one check
can be chance.

**The skill did not beat using no skill.** On three larger tasks it scored the same at best,
for 7 to 14 times the cost.

## Larger tasks: after the rule fixes

The request is short and the details are in the project's own documents. All sessions finished,
and all runs with the skill used Mixed mode.

| Task | Version | No skill | With skill |
|---|---|---|---|
| Gift vouchers, unseen | 180af20 | 18/18, $0.16, 0.9 min | 18/18, $2.26, 15.1 min |
| Library reservations | 911cfad | 16/16, $0.16, 0.8 min | 16/16, $1.17, 6.1 min |
| Foreign currencies | 911cfad | 14/14, $0.11, 0.6 min | 13/14, $1.15, 7.7 min |
| Foreign currencies, again | 180af20 | not repeated | 14/14, $0.99, 4.7 min |

- **Only vouchers is a fair comparison.** Its checks were written before any run. For the other
  two, rules were added after their first runs.
- **These tasks are also too easy to tell the two apart**, because the model alone passes
  everything. They cannot show whether the skill helps with harder work.
- **Currencies**: the first run had the same fault as before. `amount` came back in euros
  instead of what was entered. The rule against it was only in the architect's file, and the
  product manager had already put the new meaning in the plan. The plan did ask the user to
  check this, and our scripted "approved" said yes. The rule is now in the product manager's
  file too (4c8f816), and the repeat passed.
- **Reservations**: security weaknesses from before the job were reported this time, not built.
- **Vouchers**: the job was built and checked as a small one. QA then found that a restart loses
  sold vouchers and asked the user. Our scripted "approved" let the team save them to a file. The
  job became medium, and that new code needed one repair, so the checks ran three times. The
  session without the skill gave the same warning in its answer, and built nothing for it.
- **What the hidden checks do not measure**: a plan to approve, more tests (20 against 7 in
  vouchers), a written record, and faults from before the job. In currencies the team reported a
  way to add lines to the bank file.

## Project tests

One run each, all without separate agents. `bug` and `again` on 911cfad, the others on e53e492.

| Test | Result | Cost |
|---|---|---|
| `bug` | 8/8 | $0.19 |
| `again`: a second request after a finished job, against an old test | 15/15 | $0.23 |
| `secret` | 11/11 | $0.29 |
| `resume` | 11/11 | $0.19 |
| `feature` | 10/10 | $0.25 |
| `todo` | 12/12 | $0.40 |

In `todo`, no snapshot was recorded for the two checks. The test does not look at that.

## Routing: 35 requests

Three passes with the final skill.

| Pass | Version | Tuned | Held-out | Cost |
|---|---|---|---|---|
| 1 | e53e492 | 10/10 | 23/25 | $2.69 |
| 2 and 3 | d963adb, the same skill | 10/10, 10/10 | 25/25, 25/25 | $5.01 |

The misses in pass 1 were `v3-previews` and `v11-client-retries`. Both passed in the other two
passes, with nothing changed in between, so they are not stable rather than broken. We did not
look into them, because they are held out.

## Problem found

- **A file outside the project.** In vouchers, the snapshot commands ran while the temporary
  folder was missing, and wrote a git index file to `/index`. The agent told the user. The
  commands now stop instead (e53e492), and a free test covers it.

## Mixed mode

It stays for medium jobs: the four runs above scored 16/16, 13/14, 18/18 and 14/14. It was not
compared with Solo on the same tasks.

## Cost

These runs cost $15.26. With the earlier v1.1 runs below, $21.56 is on record, without the
routing pass on 6ef221b, whose cost was not written down.

## Not tested

- Auto-start, Subagent and Parallel mode, `overlap`, `release`, `metrics`, `assistant`, `mobile`
  and `studio` with the v1.1 rules
- A repo without commits, a small job that changes the database, and a new request while work is
  unfinished: free tests or a read-through only
- A second unseen larger task, harder work, Codex, Cursor and other models

## Larger tasks: the first runs, before the last fixes

Two tasks where the request is short and the details are in the project's own documents.
One run each, on 6ef221b. Both sessions with the skill were ended by a usage limit, so their
scores are for unfinished work.

| Task | No skill | With skill, unfinished |
|---|---|---|
| Library reservations | 16/16, $0.13 | 0/16, $1.74 |
| Foreign currencies | 14/14, $0.12 | 11/14, $2.19 |

Finishing would not have fixed these:

- **Reservations**: the feature was built and its own tests passed. Security then raised
  weaknesses that were mostly there before, and asked to fix them. Our scripted "approved" let
  it, and the fix made the server refuse any POST without a certain header. The agent did warn that the
  desk app would have to change.
- **Currencies**: the design gave the existing field `amount` a new meaning, so what people
  entered did not come back.

Two rules were added for this in 05bfcdd. The runs above tested them.

## Small tasks: the trial

One run each, on 82dd23c, with the rules for clear small features. The runs without the skill
are those of v1.0.

| Task | Hidden checks | Cost | Cost in v1.0 |
|---|---|---|---|
| Fix monthly reminders | 7/7 | $0.19 | $0.17 to $0.19 |
| Share a note | 9/9 | $0.24 | $1.17 to $1.37 |
| Attach files to a ticket | 10/10 | $0.29 | $0.40 to $2.95 |
| Import contacts from CSV | 12/12 | $1.02 | $1.25 to $2.28 |

`resume`, with only the checks done by separate agents: 15/15, $0.38.

## Routing: 35 requests

One pass on 6ef221b: tuned 10/10, held-out 25/25. Five requests are new. For one held-out
case, `v2-due-reminder`, product-manager and system-architect became optional before the
run, because the new sizes allow it to be a small job.

# v1.0

Run on 2026-12-25 in Claude Code only, with the runners' default model, a mid-size one.
Codex and Cursor are still untested. Two versions were tested: 2227105, and 806d1fe with two
rules corrected after the first results. The routing files are the same in both.

## Compared with using no skill

Four small, clearly described tasks with 38 hidden checks in total, one or two source files
each. Same model, tools, request and approvals. **The skill gave no better results here, and
cost much more.**

| Task | Hidden checks, no skill | Hidden checks, with skill | Cost, no skill | Cost, with skill |
|---|---|---|---|---|
| Fix monthly reminders | 6/7, 6/7 | 6/7, 6/7 | $0.04, $0.04 | $0.19, $0.17 |
| Share a note | 9/9, 9/9 | 9/9, 9/9 | $0.06, $0.06 | $1.17, $1.37 |
| Import contacts from CSV | 12/12, 12/12, 12/12 | 12/12, 12/12 | $0.06, $0.05, $0.06 | $2.28, $1.25 |
| Attach files to a ticket | 10/10, 10/10, 10/10 | 10/10, 10/10 (not finished) | $0.10, $0.08, $0.09 | $0.40, $2.95 |

First values are 2227105, last values 806d1fe. Where there are three, the middle one is from
a second round on 2227105 that we stopped to fix the skill.

- **Time**: under a minute without the skill, up to 18 minutes with it, and about half an hour
  for the unfinished run.
- **Both missed the same thing**: a yearly reminder on 29 February has the same fault as the
  monthly one. With the skill the fault was found and reported, but not fixed, because it was
  not in the request. The check counts that as a miss.
- **What the extra money bought**: criteria agreed before the code, more tests, a second
  reader, and problems in the old code that nobody asked about, such as a way to log in as
  "constructor". The hidden checks do not measure these.
- **What it wasted**: twice, the security review sent working code back over memory use that
  small projects do not need to handle. The second time, the fix added connection limits
  nobody had asked for, and those made it possible to lock other users out.
- **What this does not show**: the tasks were too easy to tell the two apart, because the
  model alone already passes nearly everything. Large or vague work was not compared.
- The unfinished run stopped at our spend cap, with one question open for the user.

## Routing: 30 requests

The 25 from v0.3, plus 5 new ones for the new roles, all held out. Three passes: tuned 10/10,
held-out 20/20, each time.

## Project tests

One run each, on 2227105 unless noted.

| Test | Result | Cost |
|---|---|---|
| `metrics`: data-analyst | 13/13 | $0.29 |
| `assistant`: ai-ml-engineer | 19/19 | $0.42 |
| `mobile`: mobile-engineer | 15/16 on 2227105, 16/16 on 806d1fe | $0.55, $0.46 |
| `bug` through the plugin, separate agents | 13/13, with the plugin's own agent types | $0.71 |
| `bug`, `resume`, `secret` in Solo mode | 8/8, 11/11, 11/11 | $0.20, $0.19, $0.19 |
| `todo` in Solo mode | 12/12 on 806d1fe | $0.60 |
| `feature`, separate agents | 14/14 | $0.89 |
| `release`, separate agents | 15/15 on 806d1fe | $1.18 |
| `studio`, separate agents | 13/14, see below | $1.22 |
| `overlap`: two tasks need the same file | 17/17 on 806d1fe | $1.42 |
| `parallel`, session killed while two engineers build | 16/16 on 806d1fe | $0.81 after the kill |

Auto-start: 21/22. The miss is the same casual request as in v0.2, about sharing household
chores.

## Problems found

- **A design changed a promise without need.** In `mobile`, the existing function that sends
  a check-in was changed to only save it, and its test was rewritten. The user was told and
  said yes, but no criterion needed it. The architect now keeps what existing functions do.
- **Unreal input counted as serious.** A review sent a CSV helper back over files of many
  megabytes. That is now minor. The same finding in the next run caused no rework.
- **Still open: too much hardening.** The new rule makes an exception for harm by outsiders,
  so a public endpoint can still get protection nobody asked for, as in the second
  attachments run.
- **Still open: heavy for small features.** One new function gets up to seven roles.

## Problems in our tests

- `studio`: 13/14. The session could see its $3 test budget and used fewer separate agents
  to save money. The app itself passed every check. Not run again.
- The first benchmark round had a $2 budget per session, and one run chose Solo because of
  it. It is now $4.

## Not tested

- Large or vague work compared with no skill
- Codex, Cursor and other models
- A mobile app on a real device, a deploy to a real service, a real AI service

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
