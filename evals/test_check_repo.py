"""Tests for tools/check_repo.py: break a copy of the repo, expect a complaint."""
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent


class CheckRepo(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.repo = Path(tmp.name) / "repo"
        shutil.copytree(REPO, self.repo, ignore=shutil.ignore_patterns(".git", "__pycache__", ".venv"))
        self.skill = self.repo / "skills" / "multi-orca-agent"

    def run_check(self):
        run = subprocess.run([sys.executable, str(REPO / "tools" / "check_repo.py"), str(self.repo)],
                             capture_output=True, text=True)
        self.assertEqual(run.stderr, "")
        return run.returncode, run.stdout

    def append(self, path, text):
        path.write_text(path.read_text() + text)

    def assertProblem(self, text):
        code, out = self.run_check()
        self.assertEqual(code, 1, out)
        self.assertIn(text, out)

    def test_repo_passes(self):
        code, out = self.run_check()
        self.assertEqual(code, 0, out)

    def test_too_many_lines(self):
        self.append(self.skill / "SKILL.md", "\n" * 500)
        self.assertProblem("must be under 500")

    def test_too_many_tokens(self):
        self.append(self.skill / "SKILL.md", "word " * 4000)
        self.assertProblem("tokens, must be under 5000")

    def test_broken_link(self):
        self.append(self.skill / "SKILL.md", "\n[x](references/nope.md)\n")
        self.assertProblem("broken link to references/nope.md")

    def test_unlinked_reference(self):
        (self.skill / "references" / "extra.md").write_text("# Extra\n")
        self.assertProblem("references/extra.md: not linked from SKILL.md")

    def test_nested_reference(self):
        self.append(self.skill / "references" / "gates.md", "\n[x](routing.md)\n")
        self.assertProblem("references must stay one level deep")

    def test_role_sections(self):
        path = self.skill / "references" / "role-qa-engineer.md"
        path.write_text(path.read_text().replace("## Never do", "## Avoid"))
        self.assertProblem("role-qa-engineer.md: sections must be exactly")

    def test_role_steps(self):
        path = self.skill / "references" / "role-qa-engineer.md"
        path.write_text(path.read_text().replace("## Output", "8. a\n9. b\n\n## Output"))
        self.assertProblem("role-qa-engineer.md: has 9 steps")

    def test_missing_stand_in(self):
        (self.skill / "references" / "role-qa-engineer.md").unlink()
        self.assertProblem("18 roles have a file or a stand-in, expected 19")

    def test_product_name(self):
        self.append(self.skill / "references" / "gates.md", "\nIn Cursor, press a key.\n")
        self.assertProblem("names a product")

    def test_copied_eval_request(self):
        (self.repo / "evals" / "routing_cases.json").write_text(json.dumps(
            {"cases": [{"id": "probe", "request": "Please paint the garden shed dark green by Friday"}]}))
        self.append(self.skill / "references" / "routing.md", "\nE.g. paint the garden shed dark green.\n")
        self.assertProblem("repeats wording from eval 'probe'")


if __name__ == "__main__":
    unittest.main()
