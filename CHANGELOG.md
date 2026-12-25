# Changelog

## 0.2.0 (unreleased)

- Subagent mode: each task goes to a fresh agent, one at a time. Used for Medium and Large
  jobs when the tool can start separate agents, with Solo mode as the fallback
- Six more role files: business-analyst, scrum-master, ui-ux-designer,
  frontend-engineer, backend-engineer, database-administrator. The other 7 use a stand-in
- The skill starts by itself on more casually worded requests
- New tests: a feature and a web app built by separate agents, changing mode halfway, and
  unseen routing and auto-start requests
- Fixed: the project test runner counted some costs twice

## 0.1.0 (unreleased)

First version.

- Supervisor with routing for 19 roles, approval gates and Solo mode
- Six role files: product-manager, system-architect, fullstack-engineer, qa-engineer,
  code-reviewer, security-engineer. The other 13 use a stand-in
- Shared `.team/` format for state, handoffs and decisions, with an optional checker
- Routing tests and three project tests, with steps to repeat them in other tools
- CI: spec validator, repo rules, link check and secret scan
