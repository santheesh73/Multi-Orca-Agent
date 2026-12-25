---
task: T2
role: business-analyst
status: done
next: none
---

## files_changed
- .team/docs/rules.md
- .team/handoffs/T2-business-analyst.md

## evidence
- Document: `.team/docs/rules.md` (R1-R18, decision tables, 3 open questions with defaults). No code exists, so no example was run.
- "Every rule has a number, an exact limit, a source and a worked example": the Rules table has one row per rule with Src and Example columns.
- "No two rules give different results for the same case": checked by reading; the booking and cancelling tables fix the precedence (not found, past, invalid, duplicate, place).
- "Every edge case has an answer or an open question with a default": past date R2, R6; class day R5; place limit R3, R11; several classes per date R4, R10; same email and case R9; rebooking R16; name and email R7, R8; waiting order and length R12; cancel per state R13-R15; after class date R6; simultaneous R17.
- PRD comparison (AC1-AC18): no contradiction found.

## open_issues
- minor: PRD has no AC for the refusals in R2, R6 and R9, or for rebooking (R16); QA should run the rules.md examples too.
- minor: PRD AC2 does not mention the class number (R4) or the past mark, needed to tell apart classes on one date.
- minor: editing and deleting classes is out of scope, so a mistyped or double-submitted class stays listed and bookable. For the product manager or user.
- minor: past-class cases (R6) cannot be set up through the app, since R2 refuses past dates; the design needs a way for tests to control today's date or seed data.
