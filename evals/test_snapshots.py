"""Run the snapshot commands from handoff-format.md, as written, in real repos. Needs git."""
import os
import re
import secrets
import shutil
import subprocess
import tempfile
import time
import unittest
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent / "skills" / "multi-orca-agent"
TEXT = (SKILL / "references" / "handoff-format.md").read_text(encoding="utf-8")
TAKE, COMPARE = re.findall(r"```bash\n(.*?)```", TEXT.partition("## Snapshots")[2], re.S)[:2]
# On Windows, plain "bash" starts another program than the bash that comes with Git.
BASH, SH = shutil.which("bash") or "bash", shutil.which("sh") or "sh"
# Git for Windows changes line ends. Leave that on, but without its warnings, which the tests do not expect.
os.environ.update(GIT_CONFIG_COUNT="1", GIT_CONFIG_KEY_0="core.safecrlf", GIT_CONFIG_VALUE_0="false")


class Snapshots(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.repo = Path(tmp.name) / "repo"
        self.write("src/a.js", "one\n")
        self.write("src/b.js", "a file long enough to be seen as renamed\n" * 5)
        self.sh("git init -q -b main")

    def sh(self, command):
        run = subprocess.run([SH, "-c", command], cwd=self.repo, capture_output=True, text=True)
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
        self.write("bin/git", "")
        (self.repo / "bin/git").write_bytes(b'#!/bin/sh\necho called >> "$CALLS"\n')
        # On macOS, mktemp does not fail for a wrong TMPDIR: it uses the user's own folder.
        (self.repo / "bin/mktemp").write_bytes(b"#!/bin/sh\nexit 1\n")
        for name in ("git", "mktemp"):
            (self.repo / "bin" / name).chmod(0o755)
        calls = self.repo / "calls"
        run = subprocess.run([SH, "-c", TAKE], cwd=self.repo, capture_output=True, text=True, env={
            **os.environ, "CALLS": calls.as_posix(),
            "PATH": f"{self.repo / 'bin'}{os.pathsep}{os.environ['PATH']}"})
        self.assertNotEqual(run.returncode, 0)
        self.assertEqual(run.stdout, "")
        self.assertFalse(calls.exists())

    def test_an_edit_right_after_a_git_command_is_seen(self):
        # Same size, same second as git's index. Git reads such a file again only if the copy of
        # the index keeps its time. The fixed times and checkStat make that moment repeatable.
        then = time.time() // 1 - 60
        self.sh("git config core.checkStat minimal")
        os.utime(self.repo / "src/a.js", (then, then))
        self.commit()
        if (self.repo / ".git/index").exists():
            os.utime(self.repo / ".git/index", (then, then))
        before = self.sh(TAKE)
        self.write("src/a.js", "two\n")
        os.utime(self.repo / "src/a.js", (then, then))
        self.assertEqual(self.changed(before, self.sh(TAKE)), ["src/a.js"])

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
            self.sh(command.replace("<starting point>", before).replace("<temp folder>", Path(old).as_posix()))
            self.assertEqual((Path(old) / "src/a.js").read_text(), "one\n")


class Subfolder(unittest.TestCase):
    """The project is the folder `my pkg` of a larger repo."""
    commits = True

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.top = Path(tmp.name) / "repo"
        self.project = self.top / "my pkg"
        self.copies = Path(tmp.name) / "copies"
        self.write("p.js", "one\n")
        self.write("../p.js", "the same name, outside\n")
        self.write("../lib/shared.js", "one\n")
        self.write(".team/state.json", "{}")
        self.sh("git init -q -b main ..")
        if self.commits:
            self.sh("git add -A :/ && git -c user.name=T -c user.email=t@example.com -c commit.gpgsign=false commit -qm start")
        self.before = self.sh(TAKE)

    def sh(self, command, cwd=None):
        run = subprocess.run([BASH, "-c", command], cwd=cwd or self.project, capture_output=True, text=True)
        self.assertEqual((run.returncode, run.stderr), (0, ""), command)
        return run.stdout.strip()

    def write(self, name, text):
        path = self.project / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text)

    def outside_owns(self, owns):
        """Do the scope check as the text says: the printed prefix goes in front of each path in `owns`."""
        self.assertIn("in front of each path in `owns`", " ".join(TEXT.split()))
        prefix = self.sh(re.search(r"`(git rev-parse --show-prefix)`", TEXT).group(1))
        command = COMPARE.replace("<earlier id>", self.before).replace("<new id>", self.sh(TAKE))
        names = self.sh(command.replace("git diff", "git diff --name-only")).splitlines()
        return sorted(set(names) - {prefix + path for path in owns})

    def test_the_tasks_own_file_is_inside_owns(self):
        self.write("p.js", "two\n")
        self.write(".team/state.json", "{ }")
        self.assertEqual(self.outside_owns(["p.js"]), [])
        self.assertEqual(self.outside_owns([]), ["my pkg/p.js"])

    def test_changes_outside_the_project_are_seen(self):
        self.write("../p.js", "two\n")
        self.write("../lib/new.js", "new\n")
        self.sh("rm ../lib/shared.js")
        self.assertEqual(self.outside_owns(["p.js"]), ["lib/new.js", "lib/shared.js", "p.js"])

    def test_putting_a_file_back(self):
        self.write("p.js", "spoiled\n")
        command = re.search(r"`(git show <before>[^`]*)`", TEXT).group(1)
        self.sh(command.replace("<before>", self.before).replace("<path>", "p.js"))
        self.assertEqual((self.project / "p.js").read_text(), "one\n")
        self.assertEqual((self.top / "p.js").read_text(), "the same name, outside\n")

    def test_qa_unpacks_the_whole_old_repo(self):
        self.write("p.js", "fixed\n")
        qa = " ".join((SKILL / "references" / "role-qa-engineer.md").read_text(encoding="utf-8").split())
        self.assertIn("in the top folder of the repo (`git rev-parse --show-toplevel`)", qa)
        self.copies.mkdir()
        command = re.search(r"`(git archive [^`]*)`", qa).group(1)
        self.sh(command.replace("<starting point>", self.before).replace("<temp folder>", self.copies.as_posix()), cwd=self.top)
        self.assertEqual((self.copies / "my pkg/p.js").read_text(), "one\n")
        self.assertEqual((self.copies / "lib/shared.js").read_text(), "one\n")

    def test_parallel_brings_back_every_file(self):
        text = (SKILL / "references" / "parallel-mode.md").read_text(encoding="utf-8")
        make, bring = (re.sub("^   ", "", b, flags=re.M) for b in re.findall(r"```bash\n(.*?)```", text, re.S)[:2])
        if not self.commits:
            make = make.replace("-p HEAD ", "")
        self.copies.mkdir()
        make = make.replace("$(mktemp -d)", f"'{self.copies.as_posix()}'").replace("<before>", self.before)
        subprocess.run([BASH, "-c", make], cwd=self.project, check=True, capture_output=True)
        copy = self.copies / "T3" / "my pkg"
        (copy / "p.js").write_text("from the copy\n")
        (copy / "new.bin").write_bytes(bytes(range(256)))
        (copy / "../lib/shared.js").write_text("also from the copy\n")
        after = self.sh(TAKE, cwd=copy)
        look = "git -C .. status --porcelain | grep -v 'my pkg\\|lib' ; git diff --cached; git for-each-ref"
        looked = self.sh(look)
        bring = bring.replace("<before>", self.before).replace("<after>", after)
        names = self.sh(f"copies='{self.copies.as_posix()}'\n" + bring).splitlines()
        self.assertEqual(names, ["lib/shared.js", "my pkg/new.bin", "my pkg/p.js"])
        self.assertEqual((self.project / "p.js").read_text(), "from the copy\n")
        self.assertEqual((self.project / "new.bin").read_bytes(), bytes(range(256)))
        self.assertEqual((self.top / "lib/shared.js").read_text(), "also from the copy\n")
        self.assertEqual(self.sh(look), looked)


class SubfolderNoCommits(Subfolder):
    commits = False


class Throwaway(unittest.TestCase):
    """A repo with one commit and a project in it. Shared by the tests below."""

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp = Path(tmp.name) / "tmp"
        self.tmp.mkdir()
        self.repo = Path(tmp.name) / "repo"
        self.write("src/a.js", "one\n")
        self.sh("git init -q -b main && git add -A && " + COMMIT)

    def run_in(self, command, cwd=None):
        return subprocess.run([BASH, "-c", command], cwd=cwd or self.repo, capture_output=True, text=True,
                              env={**os.environ, "TMPDIR": self.tmp.as_posix()})

    def sh(self, command, cwd=None):
        run = self.run_in(command, cwd)
        self.assertEqual(run.returncode, 0, run.stderr)
        return run.stdout.strip()

    def write(self, name, text):
        path = self.repo / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text)

    def names(self, snapshot):
        return self.sh(f"git ls-tree -r --name-only {snapshot}").splitlines()


COMMIT = "git -c user.name=T -c user.email=t@example.com -c commit.gpgsign=false commit -qm start"


class Secrets(Throwaway):
    LEFT_OUT = [".env", ".env.local", "config/prod.env", "certs/site.pem", "deep/er/server.KEY", "id_ed25519",
                "my app/.env"]

    def setUp(self):
        super().setUp()
        self.value = secrets.token_hex(20)  # Made here, so that no secret is ever committed.
        for name in self.LEFT_OUT:
            self.write(name, f"{name} {self.value}\n")

    def stored(self):
        """Every object in the store, also those that nothing points to."""
        return self.sh("git cat-file --batch-all-objects --batch | grep -ac " + self.value + " || true")

    def test_the_value_never_reaches_git(self):
        self.write(".env.example", "KEY=\n")
        self.write("src/keys.js", "code\n")
        self.write("src/monkey", "code\n")
        run = self.run_in(TAKE)
        self.assertEqual(run.returncode, 0, run.stderr)
        self.assertEqual(self.stored(), "0")
        self.assertEqual(self.names(run.stdout.strip()), [".env.example", "src/a.js", "src/keys.js", "src/monkey"])
        for name in self.LEFT_OUT:
            self.assertIn("left out: " + name + "\n", run.stderr)
        self.assertNotIn(self.value, run.stderr)

    def test_it_runs_from_the_file_without_retyping(self):
        # In model runs, more than half of the retyped blocks had lost the lines that keep secrets out.
        command = re.search(r"`(bash -c [^`]*)`", TEXT).group(1)
        run = self.run_in(command.replace("<this file>", (SKILL / "references" / "handoff-format.md").as_posix()))
        self.assertEqual((run.returncode, run.stdout.strip()), (0, self.sh(TAKE)), run.stderr)
        self.assertIn("left out: .env\n", run.stderr)
        self.assertEqual(self.stored(), "0")

    def test_a_file_that_git_tracks_is_still_compared(self):
        self.write("test/fake.pem", "one\n")
        self.sh("git add test/fake.pem && " + COMMIT)
        before = self.sh(TAKE)
        self.write("test/fake.pem", "two\n")
        self.assertEqual(self.sh(f"git diff --name-only {before} $({TAKE})"), "test/fake.pem")

    def test_ignored_files_are_not_mentioned(self):
        self.write(".gitignore", "".join(f"{name}\n" for name in self.LEFT_OUT))
        self.assertEqual(self.run_in(TAKE).stderr, "")

    def test_a_parallel_copy_does_not_have_it(self):
        text = (SKILL / "references" / "parallel-mode.md").read_text(encoding="utf-8")
        make = re.sub("^   ", "", re.search(r"```bash\n(.*?)```", text, re.S).group(1), flags=re.M)
        copies = self.tmp / "copies"
        copies.mkdir()
        self.sh(make.replace("$(mktemp -d)", f"'{copies.as_posix()}'").replace("<before>", self.sh(TAKE)))
        self.assertTrue((copies / "T3/src/a.js").is_file())
        self.assertEqual(self.sh(f"grep -r {self.value} '{copies.as_posix()}' || true"), "")


class Failures(Throwaway):
    LOOK = "git status --porcelain; git diff --cached; git diff; git rev-parse HEAD; git for-each-ref; git stash list"

    def nested(self, commits):
        self.write("vendor/lib/n.js", "one\n")
        self.sh("git init -q -b main" + (" && git add -A && " + COMMIT if commits else ""), self.repo / "vendor/lib")

    def test_an_error_is_an_error(self):
        # Each git command of the block fails once. The real git does the rest.
        real = self.sh("command -v git")
        steps = re.findall(r"\bgit ([a-z-]+)", TAKE)
        self.assertGreaterEqual(len(steps), 4)
        for step in sorted(set(steps)):
            with self.subTest(step=step):
                fake = self.tmp.parent / "bin" / "git"
                fake.parent.mkdir(exist_ok=True)
                fake.write_bytes(f'#!/bin/sh\n[ "$1" = {step} ] && exit 1\nexec {real} "$@"\n'.encode())
                fake.chmod(0o755)
                run = self.run_in(f'PATH="$(cd "{fake.parent.as_posix()}" && pwd):$PATH"\n{TAKE}')
                self.assertNotEqual(run.returncode, 0)
                self.assertEqual(run.stdout, "")
                self.assertEqual(list(self.tmp.iterdir()), [])

    def test_no_git_is_an_error(self):
        self.write("../plain/a.js", "one\n")
        run = self.run_in(TAKE, self.repo.parent / "plain")
        self.assertNotEqual(run.returncode, 0)
        self.assertEqual((run.stdout, list(self.tmp.iterdir())), ("", []))

    def test_a_nested_repo_is_named_and_does_not_stop_the_job(self):
        for commits in (False, True):
            with self.subTest(commits=commits):
                self.setUp()
                self.nested(commits)
                looked = self.sh(self.LOOK)
                run = self.run_in(TAKE)
                self.assertEqual(run.returncode, 0, run.stderr)
                self.assertEqual(run.stderr, "left out: vendor/lib/\n")
                self.assertEqual(self.names(run.stdout.strip()), ["src/a.js"])
                self.assertEqual(self.sh(self.LOOK), looked)
                self.assertEqual(list(self.tmp.iterdir()), [])

    def test_a_submodule_is_named(self):
        self.nested(True)
        self.sh("git -c advice.addEmbeddedRepo=false add vendor/lib && " + COMMIT)
        self.assertEqual(self.run_in(TAKE).stderr, "left out: inside vendor/lib\n")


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
