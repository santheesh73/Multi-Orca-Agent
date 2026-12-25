# Routing: from request to team

Work through steps 1 to 5 in order. Triggers (step 5) are in SKILL.md.

## 1. Existing or new code

Look for source files and a manifest or build file. If they are there, this is
existing code: read them before choosing an engineer. If not, it is new.

## 2. Project type

For something new, start from this team. For existing code, use the type only to
work out which engineer owns the code.

| Project type | Core team |
|---|---|
| Landing page, portfolio | ui-ux-designer, frontend-engineer |
| Prototype, hackathon, small personal app | product-manager, fullstack-engineer |
| Web app, SaaS | product-manager, system-architect, ui-ux-designer, database-administrator, backend-engineer, frontend-engineer, security-engineer |
| E-commerce | Web app team + business-analyst |
| API, backend service | system-architect, database-administrator, backend-engineer, security-engineer |
| Mobile app | product-manager, system-architect, ui-ux-designer, mobile-engineer, security-engineer |
| AI app, RAG, chatbot | product-manager, system-architect, ai-ml-engineer, backend-engineer, security-engineer |
| Data dashboard | business-analyst, data-analyst, database-administrator, frontend-engineer |
| CLI tool, library | system-architect, backend-engineer, technical-writer, release-manager |
| Infrastructure | devops-engineer, sre, security-engineer |

Keep every role in the row. Drop one only when the thing it works on does not exist
in this product, for example the database-administrator when nothing is stored. "The
job is small" or "that can come later" is not a reason. A tool or library always has
usage instructions and a version, so its technical-writer and release-manager stay.

## 3. Task and lead

The lead owns the main output of the request.

- **Something new:** the lead is the first role in its project-type row.
- **Anything else:** use this table.

| Task | Lead |
|---|---|
| Raw idea | product-manager |
| Unclear rules, edge cases | business-analyst |
| Break down work | scrum-master |
| Stack choice, API design | system-architect |
| Wireframe, user flow, accessibility | ui-ux-designer |
| Page, component, styling | frontend-engineer |
| Endpoint, business logic | backend-engineer |
| Small feature across UI and API | fullstack-engineer |
| iOS, Android, cross-platform | mobile-engineer |
| Schema, migration, slow query | database-administrator |
| LLM, RAG, embeddings, fine-tuning | ai-ml-engineer |
| Write tests, reproduce a bug | qa-engineer |
| Fix a bug | The engineer who owns that code |
| Review a pull request | code-reviewer |
| Vulnerabilities, secrets | security-engineer |
| CI/CD, Docker, failed build | devops-engineer |
| Cloud, outage, monitoring | sre |
| Version, changelog, rollout | release-manager |
| README, API docs, user guide | technical-writer |
| Metrics, user behaviour | data-analyst |

Easy to confuse:

- product-manager decides what and why. business-analyst defines exact rules and
  edge cases.
- fullstack-engineer for small jobs. frontend-engineer + backend-engineer when the
  work is big enough to split.
- system-architect picks the data store and the model. database-administrator writes
  schemas and migrations.
- qa-engineer runs the code. code-reviewer reads it. security-engineer looks for
  abuse.
- devops-engineer gets code to production. sre keeps it running.

## 4. Size

| Size | Choose it when | Team, in order |
|---|---|---|
| Small | A bug fix, a clear small feature (below), or a job that belongs to one role | lead → qa-engineer → code-reviewer |
| Medium | Any other feature: new behaviour in existing code | product-manager → system-architect → engineers → qa-engineer → code-reviewer |
| Large | A new product or app | The project-type team, by phase → qa-engineer → code-reviewer |

A **clear small feature** meets all three. If one does not hold, or you are not sure, it is
Medium.

1. The request says what should happen, or a document in the project does. Look for one
   before you size the job. You can write the criteria from these and from the existing
   code. How long the document is does not matter. A gap with a normal default that is easy
   to change later is fine: take the default and name it when you finish. A gap that is hard
   to undo, or that changes what the feature is for, is not.
2. One engineer can do it in existing code.
3. It changes no database structure and adds no screen.

- qa-engineer and code-reviewer join whenever code changes. Code is anything that
  runs: application code, tests, migrations, pipelines, infrastructure. Plans and
  documents are not code; for those, the user is the reviewer.
- Add scrum-master to a Large job when three or more build tasks need splitting, or when
  the user asks for a breakdown. Otherwise system-architect splits the work, or the
  supervisor if there is no system-architect.
- A job that only reads or reports (a review, an audit, an analysis) needs its lead
  alone, plus triggers.
- A role that a trigger adds works in its own phase, on a Small job too. The gates file says
  when that needs the user's approval.
- If qa-engineer or code-reviewer is the lead, do not add it a second time.
- If a Small job turns out to need a product decision, stop, re-size it to Medium
  and tell the user.

Order by phase: product-manager, business-analyst / system-architect,
ui-ux-designer, scrum-master / database-administrator, engineers / qa-engineer,
code-reviewer, security-engineer / devops-engineer, sre, release-manager /
technical-writer, data-analyst.

## 5. Triggers

Apply the table in SKILL.md. A trigger adds roles even to a Small job. It matches
what the work changes, not every topic the project contains: a colour change in a
shop does not touch payments.

Personal data means data about people that the product stores, sends, or shows to
someone else. A tool that only handles its user's own files on their own machine does
not count.

Payments means that money moves, or that the work handles what moves it: charging, refunds,
credit that can be spent, card or bank details, a file or call that pays someone. Working out
or showing a price, a fee or a total does not count by itself, even if someone pays it later.

An API that outsiders use means that people outside the project call it: partners,
customers, a published library. If nothing says so, assume that only the project's own app
uses it. Then an endpoint or function adds no role by itself.

A production deploy means the request is to put a new version in front of users. Work on
something that is already live, or that will be deployed some day, does not count.
