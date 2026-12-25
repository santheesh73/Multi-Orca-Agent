"""Run the snapshot commands from handoff-format.md, as written, in real repos. Needs git."""
import os
import re
import subprocess
import tempfile
import unittest
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent / "skills" / "multi-orca-agent"
TEXT = (SKILL / "references" / "handoff-format.md").read_text(encoding="utf-8")
TAKE, COMPARE = re.findall(r"```bash\n(.*?)```", TEXT.partition("## Snapshots")[2], re.S)[:2]


class Snapshots(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.repo = Path(tmp.name) / "repo"
        self.write("src/a.js", "one\n")
        self.write("src/b.js", "a file long enough to be seen as renamed\n" * 5)
        self.sh("git init -q -b main")

    def sh(self, command):
        run = subprocess.run(["sh", "-c", command], cwd=self.repo, capture_output=True, text=True)
        self.assertEqual((run.returncode, run.stderr), (0, ""), command)
        return run.stdout.strip()

    def write(self, name, text):
        path = self.repo / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text)

    def commit(self):
        self.sh("git add -A && git -c user.name=T -c user.email=t@example.com -c commit.gpgsign=false commit -qm start")

    def changed(self, before, after):
        command = COMPARE.replace("<earlier id>", before).replace("<new id>", after)
        return self.sh(command.replace("git diff", "git diff --name-only")).split()

    def test_only_what_the_task_changed(self):
        self.commit()
        self.write("src/a.js", "one\nthe user's own edit\n")
        self.write("notes.txt", "the user's own new file\n")
        before = self.sh(TAKE)
        self.assertEqual(self.changed(before, self.sh(TAKE)), [])
        self.write("src/a.js", "one\nthe task's edit\n")  # The same file, with the same number of changed lines.
        self.write("src/new.js", "new\n")
        self.assertEqual(self.changed(before, self.sh(TAKE)), ["src/a.js", "src/new.js"])

    def test_putting_a_file_back_keeps_the_users_edit(self):
        self.commit()
        self.write("src/a.js", "one\nthe user's own edit\n")
        before = self.sh(TAKE)
        self.write("src/a.js", "spoiled\n")
        command = re.search(r"`(git show <before>[^`]*)`", TEXT).group(1)
        self.sh(command.replace("<before>", before).replace("<path>", "src/a.js"))
        self.assertEqual((self.repo / "src/a.js").read_text(), "one\nthe user's own edit\n")
        self.assertEqual(self.changed(before, self.sh(TAKE)), [])

    def test_nothing_is_written_elsewhere_without_a_temp_folder(self):
        # A git that only notes that it was called: the real one would write to /index.
        self.write("bin/git", '#!/bin/sh\necho called >> "$CALLS"\n')
        (self.repo / "bin/git").chmod(0o755)
        calls = self.repo / "calls"
        run = subprocess.run(["sh", "-c", TAKE], cwd=self.repo, capture_output=True, text=True, env={
            **os.environ, "TMPDIR": "/no/such/folder", "CALLS": str(calls), "PATH": f"{self.repo}/bin:{os.environ['PATH']}"})
        self.assertNotEqual(run.returncode, 0)
        self.assertEqual(run.stdout, "")
        self.assertFalse(calls.exists())

    def test_a_moved_file_shows_both_names(self):
        self.commit()
        before = self.sh(TAKE)
        self.sh("mv src/b.js src/c.js")
        self.assertEqual(self.changed(before, self.sh(TAKE)), ["src/b.js", "src/c.js"])

    def test_team_folder_is_left_out_tracked_or_ignored(self):
        self.write(".team/state.json", "{}")
        self.commit()
        commit, before = self.sh("git rev-parse HEAD"), self.sh(TAKE)
        self.write(".team/state.json", "{ }")
        self.assertEqual(self.changed(before, self.sh(TAKE)), [])
        self.assertEqual(self.changed(commit, self.sh(TAKE)), [])  # An older project's starting point.
        self.write(".gitignore", ".team/\n")
        self.assertEqual(self.changed(before, self.sh(TAKE)), [".gitignore"])

    def test_git_looks_untouched(self):
        self.commit()
        self.write("src/a.js", "staged\n")
        self.sh("git add src/a.js")
        self.write("src/a.js", "staged, then changed\n")
        look = "git status --porcelain; git diff --cached; git diff; git rev-parse HEAD; git for-each-ref; git stash list"
        before = self.sh(look)
        self.sh(TAKE)
        self.assertEqual(self.sh(look), before)


class NoCommits(Snapshots):
    """The same commands in a repo where `git rev-parse HEAD` fails."""

    def commit(self):
        pass

    def test_team_folder_is_left_out_tracked_or_ignored(self):
        self.write(".team/state.json", "{}")
        self.assertEqual(self.changed(self.sh("git hash-object -t tree /dev/null"), self.sh(TAKE)),
                         ["src/a.js", "src/b.js"])

    def test_git_looks_untouched(self):
        self.sh("git add src/a.js")
        before = self.sh("git status --porcelain")
        self.sh(TAKE)
        self.assertEqual(self.sh("git status --porcelain"), before)

    def test_qa_can_unpack_the_old_code(self):
        before = self.sh(TAKE)
        self.write("src/a.js", "fixed\n")
        qa = (SKILL / "references" / "role-qa-engineer.md").read_text(encoding="utf-8")
        command = re.search(r"`(git archive [^`]*)`", qa).group(1)
        with tempfile.TemporaryDirectory() as old:
            self.sh(command.replace("<starting point>", before).replace("<temp folder>", old))
            self.assertEqual((Path(old) / "src/a.js").read_text(), "one\n")


class OneRule(unittest.TestCase):
    def test_no_role_judges_scope_by_file_names_alone(self):
        for path in (SKILL / "references").glob("role-*.md"):
            self.assertNotIn("git status --short", path.read_text(encoding="utf-8"), path.name)

    def test_every_role_that_changes_code_does_the_scope_check(self):
        for role in ("frontend-engineer", "backend-engineer", "fullstack-engineer", "mobile-engineer",
                     "database-administrator", "ai-ml-engineer", "devops-engineer"):
            text = (SKILL / "references" / f"role-{role}.md").read_text(encoding="utf-8")
            self.assertIn("The scope check in the handoff format file", text, role)


if __name__ == "__main__":
    unittest.main()
