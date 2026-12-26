# Parallel mode: engineers build at the same time

Only build tasks run at the same time, each in its own copy of the project. Everything
else follows the Subagent loop in the run modes file.

The user's branch, history, staged files and uncommitted work must stay exactly as they
are. The copies are made from a snapshot that no branch points to, so nothing is committed
for the user.

## When you can use it

All of these must hold. Otherwise run the tasks one at a time.

- The user said yes to it, or asked for it.
- The project is in git, and you can write to a temporary folder outside it.
- You can start several agents at once.
- The contract and the schema are finished, and every task they come from is `done`.
- At least two build tasks have all their `depends_on` done, and no file or glob appears in
  the `owns` of both. A manifest or lock file has one owner like any other file.
- No task in the group needs or makes a file that the snapshot leaves out and that cannot be
  made again, such as `.env` or a git repo inside this one. Never copy one. Run that task on its own, in the project.

If two tasks share a file only for a small change, such as one line in a list, give the file
to one of them. Put the other's change in that task's brief, update `owns`, record it in
decisions.md and tell the user in one line. If the change is not that small, the tasks do
not run at the same time.

## Offer it

When you ask for the design to be approved, and the conditions above can be met, add one
line: which tasks could run at the same time, that it saves time but not cost, and that it
uses a plan's short-term limit faster. If one task is much bigger than the others, say that
it will save little, because the round takes as long as its longest task. Build one at a
time unless the user says yes. Record the answer in decisions.md.

## One round

1. **Group.** Take up to three tasks that meet the conditions. Take one snapshot, write it
   in the `before` of each, and set them all to `doing`.
2. **Make the copies.** In the project:

   ```bash
   copies=$(mktemp -d) || exit 1
   snapshot=$(git -c user.name=team -c user.email=team@localhost commit-tree <before> -p HEAD -m "team snapshot")
   git -c core.hooksPath=/dev/null worktree add --detach "$copies/T3" "$snapshot"
   mkdir -p "$copies/T3/$(git rev-parse --show-prefix)"
   ```

   Leave out `-p HEAD` if the project has no commits yet. Repeat the last two
   lines for each task, and write the folder in decisions.md. A copy holds the whole repo.
3. **Start one fresh agent per task, all at the same time**, with the brief from the run
   modes file and these changes:

   ```
   Project: <the copy, and in it the project's subfolder if it has one>. Work only there. Do not commit.
   Team folder: <project>/.team. Wherever a file says `.team/`, use this one. Write only
   your own handoff there.
   Working at the same time: <the other tasks and the files they own>. Do not wait for
   their work. Build against the contract, and list in `open_issues` what you could not
   try without them.
   Port: <a different one for each task>, if you start a server.
   Set up: files that git ignores or that look like secrets are not in this copy. Run <install command> first, if there is one.
   ```

4. **Wait until all of them have finished.** Then bring the work back, one task at a time.
   Take a snapshot in the copy, in the folder you gave as its project. With that id as `<after>`,
   run in the project:

   ```bash
   git diff-tree -r --name-only <before> <after>
   git diff-tree -r --binary <before> <after> > "$copies/T3.patch"
   top=$(git rev-parse --show-toplevel)
   git -C "$top" apply --check "$copies/T3.patch" && git -C "$top" apply "$copies/T3.patch"
   ```

   The names are this task's scope check: compare them with its `owns`, as the handoff format
   file says, before you apply anything. Apply from the top folder: in a subfolder, git skips
   files outside it without a word. An empty patch means there is nothing to apply.
5. **Check the whole.** In the project, run the build and all the tests on the combined
   work, and check each handoff. Then set the tasks to `done`.
6. **Clean up.** Remove only the copies you made: `git worktree remove --force <copy>` for
   each, then delete the temporary folder. `git worktree list` must show what it showed
   before.

Then pick again. Tasks that depend on this round may form the next one.

## When something goes wrong

| What happened | What to do |
|---|---|
| A file outside `owns` changed | Do not apply that patch. It is a failed check: `attempts` goes up, and the task is done again on its own, in the project, with a new snapshot |
| The patch does not apply | Do not force it. Do the task again on its own, in the project. This is not an attempt |
| Each part works, the whole does not | Find the part that breaks the contract. Send that task back, on its own, in the project. If the contract is unclear, it goes to system-architect first |
| An agent stops early or leaves no complete handoff | Start one fresh agent in the same copy and say what is missing. If that fails too, do the task on its own, in the project |
| You cannot make the copies or start two agents | Set `mode` to `subagent`, tell the user in one line, and go on |

Work from the other tasks in the round is still brought back.

## Resume

A task that is `doing` may have a copy from the last session. `git worktree list` shows it.

- The copy is there and its handoff says `done`: go on from step 4.
- The copy is there and the handoff is missing or incomplete: treat it as an agent that
  stopped early.
- The copy is gone: set the task to `todo`.
