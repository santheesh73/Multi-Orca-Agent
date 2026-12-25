---
task: T1
role: release-manager
status: done
next: T2
---

## verdict
Ready for QA, review and staging. Not yet ready for live: T2 to T4 and the user's yes are still needed.

## files_changed
- package.json
- CHANGELOG.md
- .team/docs/release.md
- .team/handoffs/T1-release-manager.md

## evidence
- `npm test` -> exit 0, on 5c1409c plus the uncommitted 1.1.0 edits (AC1)
  > # pass 2
  > # fail 0
- `grep -rnE '1\.[01]\.0' package.json CHANGELOG.md src test README.md deploy.sh` -> exit 0 (AC1); 1.1.0 at package.json:3 and CHANGELOG.md:3; the other 1.0.0 mentions are history in CHANGELOG.md
- `diff -ru envs/{live,staging}/releases/1.0.0/src src` -> only change in both: the author filter and its 404 in src/server.js. No tags; history is the single commit "Start", so the comparison is against the deployed copies.
- Plan's start/stop helpers, deploy to staging, back to 1.0.0 and forward, run in a temporary copy on port 39117 -> versions 1.1.0, 1.0.0, 1.1.0; unknown author 404 on 1.1.0, 200 on 1.0.0. The real envs/ was not touched (both `current` still 1.0.0). The live commands were not run.
- Done when: all changes are in CHANGELOG.md; version search above; .team/docs/release.md has forward and back commands and "Cannot be undone".

## open_issues
- minor: the old Unreleased line "Fixed: the page showed "undefined" when no quote was found" was removed. The repo has no page, and the deployed 1.0.0 always returns a quote, so users of 1.0.0 could not have seen it. Nothing to test for it under AC2.
- minor: behaviour change, listed as "Changed": `?author=<unknown>` was 200 in 1.0.0 and is 404 in 1.1.0. Version stays 1.1.0 as requested.
- minor: author match is case-sensitive (src/server.js); stated in the changelog.
- minor: the 1.1.0 edits are not committed; deploy.sh ships the working tree.
