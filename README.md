# Multi-Orca-Agent

An [Agent Skill](https://agentskills.io) that makes one coding agent work like a
software team, when you ask for it. A supervisor picks the roles a job needs and runs them in
order. You get a plan to approve, separate checks, and a written record of what was decided.

It does not write better code than your agent does alone, and it costs several times as much:
see [Status](#status). Use it for work that you want to approve, have checked, or hand on.

```
Team: product-manager (lead) → system-architect → backend-engineer → qa-engineer
→ code-reviewer. Size: medium. Why: a new feature in existing code.
```

- **Only the roles you need.** A bug fix gets an engineer, QA and a reviewer. A new
  product gets a full team.
- **Written handoffs with evidence.** A task is not done until its file shows the
  command that was run and what came out.
- **You approve the plan, the design and any release.** The agent stops and asks, once for
  plan and design together when it is a feature, and for a small job only if you want that.
  It tries a release and the way back on staging, or on a test copy, before it asks.
- **Pick up where you left off.** Everything is in `.team/`, so a new session can
  continue.

## Install

```bash
npx skills add santheesh73/Multi-Orca-Agent
```

It asks which agents you use. To choose them yourself, for one project:

```bash
npx skills add santheesh73/Multi-Orca-Agent -s multi-orca-agent -a claude-code codex antigravity cursor gemini-cli
```

Or copy `skills/multi-orca-agent` into the folder where your tool looks for skills: `.claude/skills/`
in Claude Code, `.agents/skills/` in the others [listed below](#status). Then start a new session.

In Claude Code you can install it as a plugin instead:

```bash
claude plugin marketplace add santheesh73/Multi-Orca-Agent
claude plugin install multi-orca-agent@multi-orca-agent
```

The plugin adds one agent type per role, and those cannot start agents of their own. Use
one of the two, not both.

## Use

Ask for the team, or for what it gives you:

- "Use the multi-orca-agent skill to add CSV export to the reports page."
- "Get the team to review this branch."
- "Use the team for this. I want to approve the plan, and somebody else should do the checks."
- "Carry on with this project." (when there is a `.team/` folder)

Without such a wish it should stay out of the way, however large the work is. If you only ask for
a plan, your agent may write one itself, without the team. Name the team to be sure.

**In Codex, always name the skill**, also to carry on: `$multi-orca-agent carry on with this project`.
By default Codex tells its model only the names of skills, not what they are for, so "get the team
to ..." may not start it. In any other tool, name it if it does not start.

You can change the team at any time. If you drop QA or Security, it tells you what could be
missed, then does as you say.

The [guide](docs/GUIDE.md) shows a job from start to finish, and [examples](examples) has
real results with their plans and handoffs.

## Status

This is v1.3, with all 19 roles.

**It has not made better code than asking directly** ([the numbers](evals/RESULTS.md)):

| Compared with no skill | Hidden checks | Cost |
|---|---|---|
| Four small, clear tasks, v1.0 | The same | 4 to 50 times as much |
| Three larger tasks, v1.1, one or two runs each | The same, or one check worse | 7 to 14 times as much |
| Four larger tasks, v1.2, latest run of each | The same | 2.5 to 10 times as much |

What you get for the extra cost is a plan you approve, more tests, a review, a written record
you can carry on from, and a list of faults that were there before. Use it when you want those.
Otherwise ask directly.

For v1.3 we looked for work that the model fails alone, with two tasks meant to be hard. It passed
every check in six runs, so there was nothing to compare. Whether the skill helps with unclear
requirements, very large projects or weaker models is not known.

| Mode | How it works | Used for |
|---|---|---|
| Solo | One agent takes each role in turn | Small jobs, and tools that cannot start separate agents |
| Mixed | One agent plans and builds, a fresh agent does each check | Medium jobs |
| Subagent | A fresh agent per task, one at a time | Large jobs |
| Parallel | Engineers build at the same time, each in its own copy | The build step, only if you say yes |

Say "solo" or "use separate agents" to choose yourself. In our tests, separate agents
used two to five times as much as Solo for the same job. Parallel saves time, not money, and only
when there are several build tasks of about the same size. It never commits to your
repository.

| Tool | Finds the skill | Work done with it |
|---|---|---|
| Claude Code | Yes | Tested, see [the results](evals/RESULTS.md) |
| Codex | Yes, CLI 0.180.0 | Untested |
| Gemini CLI | Yes, 0.74.1 | Untested |
| GitHub Copilot CLI | Yes, 1.0.129 | Untested |
| OpenCode | Yes, 1.19.6 | Untested |
| Antigravity | Not checked. The installer uses `.agents/skills/` | Untested |
| Cursor | Not checked. The installer uses `.agents/skills/` | Untested |

"Finds the skill" means that the tool lists it, not that it follows it well. The skill uses only files,
git and a shell, so other tools that read Agent Skills may work too. If a tool cannot start separate agents, the
team works in Solo mode. To test a tool, follow [TESTING.md](TESTING.md).

## What to know before you rely on it

- **Written gates are not enforcement.** The skill is a set of instructions. An agent can
  skip a step or misjudge one. Protect your main branch, require your own CI checks to
  pass before merging, and use your tool's permission settings for anything risky.
- **In Solo mode, the agent that wrote the code also reviews it**, as a separate step from
  the diff and the test output. That finds real problems, but it is weaker than a second
  person. Read the diff yourself.
- **`.team/` is plain text in your project.** In a public repo everyone can read it. The
  skill offers to add it to `.gitignore`.
- **It costs much more than asking directly**, because every role reads and writes files. A
  large job with separate agents can use a good part of a plan's limit.

## What is in the box

| Path | What it is |
|---|---|
| [skills/multi-orca-agent/SKILL.md](skills/multi-orca-agent/SKILL.md) | The supervisor |
| [references/](skills/multi-orca-agent/references) | Routing, gates, run modes, handoff format and the role files |
| [assets/](skills/multi-orca-agent/assets) | Templates for the documents and the state file |
| [scripts/check_team.py](skills/multi-orca-agent/scripts/check_team.py) | Optional check for `.team/`. Needs Python 3 |
| [adapters/claude-code/](adapters/claude-code) | The plugin, generated from the skill |
| [docs/GUIDE.md](docs/GUIDE.md) | How to work with the team, step by step |
| [examples/](examples) | Three projects the team made in our tests |
| [evals/](evals) | The tests and their results |
| [docs/SPEC.md](docs/SPEC.md) | The design and the milestones |

[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md) ·
Licensed under [Apache-2.0](LICENSE)
