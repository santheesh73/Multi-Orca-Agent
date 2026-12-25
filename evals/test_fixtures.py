"""The hidden checks must fail on an untouched project and pass on the reference solution. Needs git and Node."""
import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

FIXTURES = Path(__file__).resolve().parent / "fixtures"


class HiddenChecks(unittest.TestCase):
    def failing(self, fixture, solved):
        with tempfile.TemporaryDirectory() as folder:
            shutil.copytree(fixture / "base", folder, dirs_exist_ok=True)
            for command in (["init", "-q"], ["add", "-A"],
                            ["-c", "user.name=T", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false",
                             "commit", "-qm", "start"]):
                subprocess.run(["git", *command], cwd=folder, check=True, capture_output=True)
            if solved:
                shutil.copytree(fixture / "solution", folder, dirs_exist_ok=True)
            run = subprocess.run(["node", str(fixture / "check.mjs"), folder], capture_output=True, text=True)
            self.assertTrue(run.stdout, run.stderr)
            return [name for name, passed, _ in json.loads(run.stdout.strip().splitlines()[-1]) if not passed]


def add(fixture):
    def test(self):
        self.assertTrue(self.failing(fixture, solved=False), "nothing fails on the untouched project")
        self.assertEqual(self.failing(fixture, solved=True), [])
    setattr(HiddenChecks, "test_" + "_".join(fixture.relative_to(FIXTURES).parts), test)


for check in sorted(FIXTURES.rglob("check.mjs")):
    add(check.parent)

if __name__ == "__main__":
    unittest.main()
