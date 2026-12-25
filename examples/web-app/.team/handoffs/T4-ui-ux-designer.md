---
task: T4
role: ui-ux-designer
status: done
next: T5
---

## files_changed
- .team/docs/ux.md
- .team/handoffs/T4-ui-ux-designer.md

## evidence
- Document: .team/docs/ux.md. Nothing was rendered or run; contrast and browser behaviour (`autofocus` on a box, `<details>`) are not tested.
- Criteria with something to see are mapped: AC1-AC3 screen 1; AC4-AC10, AC18 screen 2; AC11, AC12, AC16 screen 3. AC13-AC15, AC17 have no screen (stated there).
- States: empty, error, success and long content per screen; loading has a stated reason for none.
- Wording: fields, buttons, notices, field errors and error pages are written out.
- Fits api-contract.md: same routes and render arguments; the cancel confirmation is `<details>` around the existing POST form.

## open_issues
- minor: a double click on "Yes, cancel booking" can show the second response (409 "not there") instead of the result, so staff miss who moved up; the class page does not mark promoted people. No fix without JavaScript or a contract change.
- minor: `errorPage` takes only status and message, so its one link goes to `/`, not back to the class, and typed values may be lost after a 503.
- minor: a class added by mistake (the form is visible to visitors) cannot be removed; editing and deleting are out of scope in prd.md.
- minor: names and emails of others are visible on the class page (accepted by the user). `autocomplete="off"` is a request browsers may ignore.
- minor: a cancel confirmation on a stale page can describe an outdated consequence (R15 applies the state at processing time).
- note for build: `app.js` supplies the notice and error wording in ux.md.
