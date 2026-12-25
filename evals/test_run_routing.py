"""Tests for the routing grader and the spend cap. No agent sessions are started."""
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from run_routing import grade, hit_limit, parse_team, read_stream  # noqa: E402
from spend import Spend  # noqa: E402

CASE = {"lead": ["mobile-engineer"], "allowed": ["system-architect"],
        "required": ["mobile-engineer|fullstack-engineer", "qa-engineer", "code-reviewer"]}
STAND_INS = {"mobile-engineer": ["fullstack-engineer"], "sre": ["fullstack-engineer"]}
GOOD = ("Team: mobile-engineer (lead, via fullstack-engineer) → qa-engineer → code-reviewer. "
        "Size: small. Why: styling.")


class Grader(unittest.TestCase):
    def test_usage_limit_is_not_a_result(self):
        self.assertTrue(hit_limit('{"type":"result","is_error":true,"api_error_status":429}'))
        self.assertFalse(hit_limit('{"type":"result","is_error":false,"api_error_status":null}'))

    def test_reads_team_line(self):
        self.assertEqual(parse_team("Hi\n" + GOOD), (
            {"mobile-engineer": "fullstack-engineer", "qa-engineer": None, "code-reviewer": None},
            ["mobile-engineer"]))

    def test_reads_markdown_and_separate_notes(self):
        team, leads = parse_team("**Team:** `sre` (lead) (via fullstack-engineer) -> `qa-engineer`. Size: small.")
        self.assertEqual((team, leads), ({"sre": "fullstack-engineer", "qa-engineer": None}, ["sre"]))

    def test_good_answer_passes(self):
        self.assertEqual(grade(CASE, STAND_INS, GOOD), [])

    def test_bad_answers_fail(self):
        for change, reason in [
            (("Team:", "The team:"), "no readable"),
            (("(lead, via", "(via"), "lead is missing"),
            (("qa-engineer", "qa-engineer (lead)"), "lead is ['mobile-engineer', 'qa-engineer']"),
            ((" → code-reviewer", ""), "missing code-reviewer"),
            (("code-reviewer.", "code-reviewer → security-engineer."), "unneeded security-engineer"),
            ((", via fullstack-engineer", ""), "no sensible stand-in"),
            (("via fullstack-engineer", "via qa-engineer"), "no sensible stand-in"),
        ]:
            with self.subTest(change=change):
                self.assertIn(reason, "; ".join(grade(CASE, STAND_INS, GOOD.replace(*change))))

    def test_looking_outside_the_folder_is_seen(self):
        line = ('{"type":"assistant","message":{"content":[{"type":"tool_use","name":"Read","input":{"file_path":"%s","content":"wait..."}}]}}')
        self.assertEqual(read_stream(line % "/mnt/work/a.js")[2], [])
        self.assertEqual(read_stream(line % "/home/x/docs/SPEC.md")[2], ["/home/x/docs/SPEC.md"])
        self.assertEqual(read_stream(line % "../evals/x")[2], ["../evals/x"])


class Cap(unittest.TestCase):
    def test_stops_before_the_cap(self):
        with tempfile.TemporaryDirectory() as tmp:
            spend = Spend(Path(tmp) / "log", 1.0)
            self.assertTrue(spend.reserve(0.5))
            self.assertTrue(spend.reserve(0.5))
            self.assertFalse(spend.reserve(0.1))
            spend.record("a", 0.2, 0.5)
            self.assertTrue(spend.reserve(0.3))
            self.assertAlmostEqual(spend.total(), 0.2)


if __name__ == "__main__":
    unittest.main()
