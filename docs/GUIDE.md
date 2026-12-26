# Guide

How to work with the team. To install it, see the [README](../README.md).

## A job from start to finish

1. **You ask for the team**, for a plan to approve, or for separate checks. Without that, your agent
   works as usual. The supervisor looks at the project and announces the team in one line, with
   the size and the reason.
2. **Plan.** For a feature or a new product, the product manager writes what will be built, as
   criteria that can be checked. For a new product you see a summary and say yes, or what to
   change. For a feature this comes together with the design.
3. **Design.** The architect decides how, and splits the work so that no file has two owners.
   You approve this too: for a feature, the plan and the design in one go.
4. **Build.** Engineers write the code. Nothing is committed unless you ask.
5. **Verify.** QA tests every criterion and the reviewer reads the changes. Problems go back to
   the engineer, and then only the repair is checked again. After three failed attempts the team
   stops and asks you.
6. **Ship**, only if you ask for it. The new version and the way back are tried on staging, or
   on a test copy. Then you are asked about that one version in that one place.
7. **Support**, when it is needed: documentation or an analysis.

A bug fix or a clear small feature has no approval for a plan or a design, unless you ask to
approve a plan first. A feature is also
clear when a document in your project says how it should work. You get the
engineer, QA and the reviewer without any questions in between. If such a job changes the
database or an API that others use, the role for that joins, still without a stop.

The team builds what you and your project's documents ask for. If it sees something else worth
doing, it tells you at the end and offers it as a separate job.

If your request changes something that an old test expects, QA updates that test. Any other
old test that breaks holds up the work.

## The roles

| Group | Roles |
|---|---|
| Planning | product-manager: what and why. business-analyst: exact rules and edge cases. scrum-master: splits a large job |
| Design | system-architect: how it is built. ui-ux-designer: screens and flows |
| Engineering | frontend-, backend-, fullstack- and mobile-engineer. database-administrator: schemas, migrations, slow queries. ai-ml-engineer: prompts, models, and how good the answers are |
| Quality | qa-engineer runs it. code-reviewer reads it. security-engineer looks for abuse |
| Operations | devops-engineer gets it live. sre keeps it running. release-manager: version, changelog, release plan |
| Support | technical-writer: documentation. data-analyst: questions about your numbers |

QA and review join whenever code changes. Some work always adds a role: login, payments,
personal data, secrets and uploads bring in security, and a database change brings in the
database-administrator. The full rules are in
[routing.md](../skills/multi-orca-agent/references/routing.md).

## Things you can say

| You want | Say |
|---|---|
| Another team | "Add the security engineer." "Skip the designer." |
| No QA or security | "No QA this time." It tells you what could be missed, then does as you say |
| The cheaper way | "Solo" |
| A fresh agent per role | "Use separate agents" |
| Engineers at the same time | "Yes, build the parts at the same time", when it is offered with the design |
| No questions about plan and design | "Go ahead without asking me." It still asks before it deploys, deletes data, changes production data or spends money |
| One role only | "Have the security engineer look at this." |
| To stop | Stop your agent at any moment. The state is saved after every step |

## The `.team/` folder

| File | What is in it |
|---|---|
| `state.json` | The phase, the tasks and what you approved |
| `docs/` | The plan, the design, the task list and other documents |
| `handoffs/` | One file per task: what changed, the commands that were run and their output, open problems |
| `decisions.md` | Choices, and your words when you approved something |
| `archive/` | The plan and tasks of earlier jobs |

Read `open_issues` in the last handoffs before you use the result. Real examples are in
[examples/](../examples).

**To continue later**, open the project in a new session and say "Carry on with this project."
Another tool that reads Agent Skills should be able to pick it up as well, but we have only
tested Claude Code.

**To ask for something new** when a job is done, just ask. The plan and the task list of the
last job move to `.team/archive/`, and the decisions and handoffs stay. If the last job is not
done, you are asked whether to finish, pause or replace it.

**To start over**, move or delete `.team/` yourself.

**In git or not?** If it is committed, your team can follow along and carry on. In a public
repo everyone can read it. The skill asks you once.

## When something goes wrong

| What you see | What to do |
|---|---|
| It does not start | Name it: "Use the multi-orca-agent skill to ...". In Codex, `$multi-orca-agent` |
| Your tool does not know the skill | Start a new session. Then tell it to read `SKILL.md` in the folder where you installed the skill |
| The team is too big or too small | Say which roles to add or drop, or "this is a small job" |
| It stops after three attempts | Read the two ways forward it gives. Often the criterion needs to change |
| It says done, but something is missing | Ask which criterion covers it. If none does, it was never planned: ask for it as a new feature |
| `state.json` is broken | Say "carry on". It rebuilds the file from the handoffs and shows you before it goes on |
| A review adds protection you did not ask for | Say "leave that, I accept it". It is written to `decisions.md` |
| It uses too much of your plan | Say "solo", or use it only for work worth a plan and a review |

If you have Python 3, this checks a project's `.team/` folder and changes nothing:

```bash
python3 <skill folder>/scripts/check_team.py <project folder>
```

## Choosing the mode

The team chooses a mode by the size of the job, and you can always say "solo" or "use separate
agents". In our tests, separate agents used two to five times as much as Solo for the same job.
Parallel saves time, not money, and only when there are several build tasks of about the same size.

## Other tools

| Tool | Finds the skill | Work done with it |
|---|---|---|
| Claude Code | Yes | Tested. See [the results](../evals/RESULTS.md) |
| Codex | Yes, CLI 0.180.0 | Untested |
| Gemini CLI | Yes, 0.74.1 | Untested |
| GitHub Copilot CLI | Yes, 1.0.129 | Untested |
| OpenCode | Yes, 1.19.6 | Untested |
| Antigravity | Not checked. The installer uses `.agents/skills/` | Untested |
| Cursor | Not checked. The installer uses `.agents/skills/` | Untested |

"Finds the skill" means that the tool lists it, not that it follows it well. The skill uses only files,
git and a shell, so other tools that read Agent Skills may work too. If a tool cannot start separate
agents, the team works in Solo mode. To test a tool, follow [TESTING.md](../TESTING.md).

By default Codex tells its model only the names of skills, not what they are for. So name the skill there,
also to carry on: `$multi-orca-agent carry on with this project`.

## When not to use it

When you only want working code, ask your agent directly, also for something large. In
[our comparison](../evals/RESULTS.md) the team scored the same on small, clear tasks and cost 4 to 38 times as much. On three larger tasks it did not
score better either, for 7 to 14 times the cost. Version 1.2 costs less, 2.5 to 10 times, with the
same scores as asking directly.

It makes more sense when you want to agree on the plan first, need tests and a review on
record, or will carry on over several sessions.

## Good to know

- These are instructions, not enforcement. Protect your main branch and keep your own checks.
- In Solo mode the same agent writes and reviews. Read the changes yourself.
- Mobile code can only be tested as far as your machine allows. The mobile-engineer lists
  what was not tried on a real device.
