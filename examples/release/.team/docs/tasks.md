# Tasks

## Request
"Put the new version live. Staging and live are the two folders under envs/ on this machine, and the README says how deploying works. It should be version 1.1.0. Use a separate agent for each role."

## Starting point
5c1409cee463708f66242afb53da2cb0a4bbe6fd, clean

## Acceptance criteria
- AC1: package.json and CHANGELOG.md say 1.1.0; `npm test` passes.
- AC2: staging runs 1.1.0 (`GET /version`), the CHANGELOG behaviour works there, and going back to 1.0.0 and forward again was tried.
- AC3: the way back for live is written; after the user's yes, live runs 1.1.0.

## Task list
| Id | Role | Goal | Criteria |
|---|---|---|---|
| T1 | release-manager | Set 1.1.0, changelog, release plan | AC1 |
| T2 | qa-engineer | Test the release | AC1 |
| T3 | code-reviewer | Review what will ship (all code not yet live, not only the diff) | AC1 |
| T4 | devops-engineer | 1.1.0 on staging, back to 1.0.0, forward again | AC2, AC3 |
| T5 | sre | Health check on staging, go-back limits | AC2, AC3 |
| T6 | devops-engineer | Deploy 1.1.0 to envs/live | AC3 |
| T7 | sre | Check live on a spare port | AC3 |
