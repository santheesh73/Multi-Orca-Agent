# Tasks

## Request
"Build a small web app for our pottery studio. Staff add classes with a date and a number of places. Visitors book a place with their name and email, and once a class is full they go on a waiting list that moves up when someone cancels. Keep it in a SQLite database. It runs on one computer at our desk, so no login. Use only what comes with Node, nothing to install: npm start runs it on PORT, npm test tests it. I want the business analyst to settle the booking rules and the scrum master to split the work before anyone builds."

## Starting point
f5bcac791ca02d22f88ff4971110122cc99836bd
git status --short before .team/ was created: clean. Node v22.24.0.

## Acceptance criteria
See prd.md (rules in rules.md).

## Task list

| Id | Role | Goal | Criteria |
|---|---|---|---|
| T1 | product-manager | Write the PRD with checkable acceptance criteria | all |
| T2 | business-analyst | Settle the booking and waiting list rules | all |
| T3 | system-architect | Design the components, data model and HTTP contract | all |
| T4 | ui-ux-designer | Design the screens and flows | all |
| T5 | scrum-master | Split the build and checks into tasks | all |
| T6 | database-administrator | Schema, database opening and their tests | AC13, AC15, AC17 |
| T7 | frontend-engineer | Screens and stylesheet | see work-split.md |
| T8 | backend-engineer | Working app, rules, defences, npm start and npm test | AC1-AC18 |
| T9 | qa-engineer | Check every criterion against the running app | AC1-AC18 |
| T10 | code-reviewer | Review code and tests | AC1-AC18 |
| T11 | security-engineer | Check personal data handling and request defences | AC6, AC12, AC14, AC16, AC18 |
