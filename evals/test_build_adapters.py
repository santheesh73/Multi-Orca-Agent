"""Tests for tools/build_adapters.py."""
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent


class BuildAdapters(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.repo = Path(tmp.name) / "repo"
        shutil.copytree(REPO, self.repo, ignore=shutil.ignore_patterns(".git", "__pycache__", ".venv", "fixtures"))

    def build(self, *args):
        run = subprocess.run([sys.executable, str(REPO / "tools" / "build_adapters.py"), *args, str(self.repo)],
                             capture_output=True, text=True)
        self.assertEqual(run.stderr, "")
        return run.returncode, run.stdout

    def test_repo_is_up_to_date(self):
        self.assertEqual(self.build("--check")[0], 0, self.build("--check")[1])

    def test_a_changed_role_is_noticed_and_fixed(self):
        role = self.repo / "skills/multi-orca-agent/references/role-qa-engineer.md"
        role.write_text(role.read_text().replace("## Never do\n", "## Never do\n- Guess.\n"))
        code, out = self.build("--check")
        self.assertEqual(code, 1)
        self.assertIn("adapters/claude-code/agents/qa-engineer.md", out)
        self.build()
        self.assertEqual(self.build("--check")[0], 0)
        self.assertIn("- Guess.", (self.repo / "adapters/claude-code/agents/qa-engineer.md").read_text())

    def test_a_leftover_file_is_removed(self):
        extra = self.repo / "adapters/claude-code/agents/old.md"
        extra.write_text("old")
        self.assertEqual(self.build("--check")[0], 1)
        self.build()
        self.assertFalse(extra.exists())


if __name__ == "__main__":
    unittest.main()
