---
task: T1
role: product-manager
status: done
next: T2
---

## files_changed
- .team/docs/prd.md
- .team/handoffs/T1-product-manager.md

## evidence
- Document: .team/docs/prd.md
- "Each request item maps to a criterion or Not now": add classes AC1-AC3; book AC4, AC6; waiting list AC5, AC7; move up on cancel AC8-AC11; SQLite kept data AC13, AC16; one computer, no login AC14 and assumptions; Node only, nothing to install, `npm test` AC17; `npm start` on PORT AC14, AC15. "Business analyst and scrum master before build" is process, held by the supervisor (T2 and the work split).
- "Each criterion can be checked by running or opening something": AC1-AC18 are each given/when/then with an observable result. Not run: no code exists yet.
- "No vague words without a number or example": criteria use concrete values; "valid"/"invalid" is defined by rules.md (T2), with examples in AC3 and AC6.
- Triggers from SKILL.md listed in the PRD "Triggers" section.

## open_issues
- minor: open question, will visitors book from their own devices? Default: no, desk computer only.
- minor: open question, is no email on promotion acceptable? Default: yes.
- minor: rules listed under "Rules and edge cases" in the PRD are for T2 to settle in rules.md.
