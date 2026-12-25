"""Tests for run_benchmark.py. No agent sessions are started."""
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import run_benchmark  # noqa: E402


class Benchmark(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.work = Path(tmp.name) / "work"

    def test_only_the_skill_differs(self):
        run_benchmark.make("reminders", "none", self.work)
        self.assertFalse((self.work / ".agents").exists())
        other = self.work.with_name("other")
        run_benchmark.make("reminders", "skill", other)
        self.assertTrue((other / ".agents/skills/multi-orca-agent/SKILL.md").is_file())
        names = lambda folder: {p.relative_to(folder) for p in folder.rglob("*")  # noqa: E731
                                if not {".git", ".agents"} & set(p.relative_to(folder).parts)}
        self.assertEqual(names(self.work), names(other))

    def test_no_session_folder_holds_the_answers(self):
        for task in run_benchmark.TASKS.iterdir():
            if task.is_dir():
                self.assertEqual({p.name for p in task.iterdir()}, {"base", "check.mjs", "prompt.txt", "solution"})

    def test_finished_needs_a_change_and_a_closed_team(self):
        run_benchmark.make("reminders", "none", self.work)
        self.assertFalse(run_benchmark.finished(self.work))
        team = self.work / ".team"
        team.mkdir()
        (team / "state.json").write_text('{"phase": "plan"}')
        self.assertFalse(run_benchmark.finished(self.work))
        (self.work / "src" / "reminders.js").write_text("// changed\n")
        self.assertFalse(run_benchmark.finished(self.work))
        (team / "state.json").write_text('{"phase": "done"}')
        self.assertTrue(run_benchmark.finished(self.work))

    def test_report_counts_and_lists_failures(self):
        run = {"task": "a", "run": 1, "finished": True, "own_tests_pass": True, "usd": 0.2, "minutes": 1.0}
        text = run_benchmark.report([
            {**run, "arm": "none", "checks": [["asked: x", True], ["expected: y", False]]},
            {**run, "arm": "skill", "checks": [["asked: x", True], ["expected: y", True]], "finished": False}])
        self.assertIn("| a | none | 1 | 1/1 | 0/1 | $0.20 | 1.0 |", text)
        self.assertIn("| all | skill | 1 | 1/1 | 1/1 |", text)
        self.assertIn("- a, none, run 1: expected: y", text)
        self.assertIn("- a, skill, run 1: did not finish", text)


if __name__ == "__main__":
    unittest.main()
