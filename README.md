# Multi-Orca-Agent

Turn your coding agent into a software team, when you ask for it: **1 supervisor and 19 roles**.
The supervisor picks only the roles a job needs. You approve the plan, separate roles check the
work, and every step is written down.

![The team. You send a request to the supervisor, who runs six phases in order. Plan: product manager, business analyst. Design: system architect, UI/UX designer, scrum master. Build: frontend, backend, fullstack, mobile and AI/ML engineers, database administrator. Verify: QA engineer, code reviewer, security engineer. Ship: DevOps engineer, SRE, release manager. Support: technical writer, data analyst.](docs/team.svg)

> **Good to know first:** in our tests it did not write better code than the same agent alone, and it
> cost several times as much. Use it when you want approvals, checks and a record. For everything
> else, ask your agent directly. [See the numbers](#does-it-help)

## Install

Run this in your project's folder, then start a new session of your agent:

```bash
npx skills add santheesh73/Multi-Orca-Agent
```

It asks which agents you use, such as Claude Code, Codex, Antigravity, Cursor or Gemini CLI.

<details>
<summary>Other ways to install</summary>

**For all your projects:**

```bash
npx skills add santheesh73/Multi-Orca-Agent -g
```

**As a Claude Code plugin.** Do not install the plugin and the skill together.

```bash
claude plugin marketplace add santheesh73/Multi-Orca-Agent
```

```bash
claude plugin install multi-orca-agent@multi-orca-agent
```

**By hand**, without Node.js:

```bash
git clone https://github.com/santheesh73/Multi-Orca-Agent.git
```

Then copy the folder `skills/multi-orca-agent` into your project: to `.claude/skills/` for Claude Code, or
to `.agents/skills/` for the other agents.

</details>

<details>
<summary>Check, update or remove it</summary>

| | In a project | For all projects |
|---|---|---|
| Check | `npx skills list` | `npx skills list -g` |
| Update | `npx skills update multi-orca-agent -p` | `npx skills update multi-orca-agent -g` |
| Remove | `npx skills remove multi-orca-agent` | `npx skills remove multi-orca-agent -g` |

To remove the plugin: `claude plugin uninstall multi-orca-agent@multi-orca-agent`. The `.team/` folders in your
projects stay.

</details>

## Requirements

| You need | For |
|---|---|
| A coding agent that reads [Agent Skills](https://agentskills.io) | Everything |
| [Node.js](https://nodejs.org) 22.20 or newer | The `npx` commands |
| Git | Seeing what each task changed. Without it, the checks are weaker |
| Bash | The git snapshots. On Windows, use the Git Bash of [Git for Windows](https://gitforwindows.org) |
| Python 3.8 or newer, optional | A script that checks the `.team/` folder |

It needs no API key of its own. It uses your agent's plan or credits.

## Use

It starts only when you ask for the team:

- "Use the multi-orca-agent skill to add CSV export to the reports page."
- "Get the team to review this branch."
- "Use the team for this. I want to approve the plan first."
- "Carry on with this project."

**In Codex, always name the skill:** `$multi-orca-agent add CSV export to the reports page`

What happens then:

1. The supervisor names the team, the size of the job and the reason.
2. For a feature or a new product, you approve the plan and the design. Small jobs go straight to
   building, unless you want to approve a plan.
3. The team builds, tests and reviews. Problems go back to the engineer.
4. You get the result, with the problems that are still open. It asks again before anything goes live.

Plans, decisions and results are saved in `.team/`, so you can stop and carry on later. The
[guide](docs/GUIDE.md) explains everything, and the [examples](examples) show real results.

## Does it help?

It gives you a plan to approve, more tests, a review and a written record. It has not given us
better code:

| Compared with no skill | Hidden checks passed | Cost |
|---|---|---|
| Four small tasks, v1.0 | The same | 4 to 38 times as much |
| Three larger tasks, v1.1 | The same, or one fewer | 7 to 14 times as much |
| Four larger tasks, v1.2 | The same | 2.5 to 10 times as much |

Most tests ran once, so this is weak evidence. [All results](evals/RESULTS.md), failures included.

## What was tested

This is v1.3.2. Real work was tested **in Claude Code only**:

| Mode | How the team works | Used for | Last tested |
|---|---|---|---|
| Solo | One agent takes each role in turn | Small jobs | v1.3.1 |
| Mixed | One agent builds, a fresh agent does each check | Medium jobs | v1.3.1, on a new app. Medium jobs: v1.2 |
| Subagent | A fresh agent for every task | Large jobs | v1.3.2 |
| Parallel | Engineers build at the same time | Only if you say yes | v1.3.1 |

Codex, Gemini CLI, GitHub Copilot CLI and OpenCode find the skill, but work in them is untested. For Antigravity
and Cursor we only know that it installs. [More about other tools](docs/GUIDE.md#other-tools)

## Before you rely on it

- **The rules are instructions, not enforcement.** An agent can skip a step. Protect your main branch
  and keep your own checks.
- **In Solo mode, the agent that wrote the code also reviews it.** Read the changes yourself.
- **`.team/` is plain text.** In a public repo everyone can read it. The skill offers to keep it out
  of git.

---

[Guide](docs/GUIDE.md) · [Examples](examples) · [Test results](evals/RESULTS.md) · [Test it yourself](TESTING.md) ·
[Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Apache-2.0](LICENSE)
