# Examples

Three projects as the team left them, copied from our own tests without edits. The hidden
`.team/` folder in each one has the plan, the handoffs and the decisions. They show what you
get, faults included. They are not code to reuse.

| Example | What happened | Look at |
|---|---|---|
| [web-app](web-app) | A new product with the full team: 11 roles, one separate agent each | [PRD](web-app/.team/docs/prd.md), [booking rules](web-app/.team/docs/rules.md), [code review](web-app/.team/handoffs/T10-code-reviewer.md) |
| [qa-finds-a-bug](qa-finds-a-bug) | QA sends work back, the engineer fixes it, QA checks again | [The fix](qa-finds-a-bug/.team/handoffs/T1-fullstack-engineer.md), [QA](qa-finds-a-bug/.team/handoffs/T2-qa-engineer.md) |
| [release](release) | A new version goes to staging, back, forward again, and live after a yes | [Release plan](release/.team/docs/release.md), [what was still open](release/.team/handoffs/T7-sre.md) |

## web-app

Made with v0.2. The request:

> Build a small web app for our pottery studio. Staff add classes with a date and a number
> of places. Visitors book a place with their name and email, and once a class is full they
> go on a waiting list that moves up when someone cancels. Keep it in a SQLite database. It
> runs on one computer at our desk, so no login. Use only what comes with Node, nothing to
> install: npm start runs it on PORT, npm test tests it. I want the business analyst to
> settle the booking rules and the scrum master to split the work before anyone builds.

It cost about $3 of model use. The user was asked twice, for the plan and for the design. To
run it (Node 22 or newer):

```bash
cd examples/web-app && npm test && PORT=3000 npm start
```

![The page of a full class, with two people booked and two on the waiting list](web-app.png)

## qa-finds-a-bug

Made with v0.3. We prepared the start: two helpers with two mistakes planted, marked as done.
QA found that a bill of 100 split three ways added up to 99, and that a rate service that
answers without a number was not noticed. Both went back to the engineer. The review then
found smaller things, which were listed and left for the user.

## release

Made with v0.3. "Live" is a folder on the test machine. Two things were left open, and the
team said so:

- QA found that a request for `//` stops the server. The running version already had this
  fault, and the user accepted it. **The code here still has it.**
- Another program was using port 3000. The team did not stop a program it had not started,
  so the new version was put in place, but was not started on that port.
