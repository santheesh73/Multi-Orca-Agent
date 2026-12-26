"""Tests for scripts/check_team.py. Run: python3 -m unittest discover -s evals"""
import copy
import json
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent / "skills" / "multi-orca-agent"
SCRIPT = SKILL / "scripts" / "check_team.py"

STATE = {
    "schema": 1, "mode": "solo", "size": "small", "phase": "verify",
    "approvals": {"plan": "skipped", "design": "skipped", "ship": "skipped"},
    "tasks": [
        {"id": "T1", "role": "fullstack-engineer", "status": "done",
         "depends_on": [], "owns": ["src/a.js"], "attempts": 0},
        {"id": "T2", "role": "qa-engineer", "status": "todo",
         "depends_on": ["T1"], "owns": ["test/**"], "attempts": 0},
    ],
}
HANDOFF = """---
task: T1
role: fullstack-engineer
status: done
next: T2
---

## files_changed
- src/a.js

## evidence
- `npm test` -> exit 0

## open_issues
- none
"""


class CheckTeam(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.state = copy.deepcopy(STATE)
        self.handoffs = {"T1-fullstack-engineer.md": HANDOFF}

    def run_check(self, raw_state=None):
        team = Path(self.tmp.name) / ".team"
        (team / "handoffs").mkdir(parents=True, exist_ok=True)
        (team / "state.json").write_text(raw_state or json.dumps(self.state))
        for name, text in self.handoffs.items():
            (team / "handoffs" / name).write_text(text)
        run = subprocess.run([sys.executable, str(SCRIPT), self.tmp.name],
                             capture_output=True, text=True)
        self.assertEqual(run.stderr, "")
        return run.returncode, run.stdout

    def assertProblem(self, text, raw_state=None):
        code, out = self.run_check(raw_state)
        self.assertEqual(code, 1, out)
        self.assertIn(text, out)

    def test_valid_project_passes(self):
        code, out = self.run_check()
        self.assertEqual(code, 0, out)

    def test_no_team_folder(self):
        run = subprocess.run([sys.executable, str(SCRIPT), self.tmp.name],
                             capture_output=True, text=True)
        self.assertEqual(run.returncode, 2)

    def test_shipped_state_template_is_valid(self):
        self.handoffs = {}
        self.state = json.loads((SKILL / "assets" / "state.json").read_text())
        code, out = self.run_check()
        self.assertEqual(code, 0, out)

    def test_documented_handoff_example_is_valid(self):
        doc = (SKILL / "references" / "handoff-format.md").read_text()
        example = re.search(r"```markdown\n(---\n.*?)```", doc, re.S).group(1)
        self.state["tasks"][0]["id"] = "T3"
        self.state["tasks"][1]["depends_on"] = ["T3"]
        self.handoffs = {"T3-fullstack-engineer.md": example}
        code, out = self.run_check()
        self.assertEqual(code, 0, out)

    def test_done_without_handoff(self):
        self.handoffs = {}
        self.assertProblem("T1-fullstack-engineer.md is missing")

    def test_done_without_evidence(self):
        self.handoffs["T1-fullstack-engineer.md"] = HANDOFF.replace("- `npm test` -> exit 0", "")
        self.assertProblem("section 'evidence' is missing or empty")

    def test_placeholder_evidence(self):
        self.handoffs["T1-fullstack-engineer.md"] = HANDOFF.replace("- `npm test` -> exit 0", "- none")
        self.assertProblem("evidence is only a placeholder")

    def test_done_task_with_failed_handoff(self):
        self.handoffs["T1-fullstack-engineer.md"] = HANDOFF.replace("status: done", "status: failed")
        self.assertProblem("its handoff does not say done")

    def test_handoff_name_mismatch(self):
        self.handoffs["T9-qa-engineer.md"] = HANDOFF
        self.assertProblem("name must be <task>-<role>.md")

    def test_handoff_without_header(self):
        self.handoffs["T1-fullstack-engineer.md"] = "All good!"
        self.assertProblem("no '---' header")

    def test_started_before_dependency(self):
        self.state["tasks"][0]["status"] = "doing"
        self.state["tasks"][1]["status"] = "doing"
        self.assertProblem("T2: is doing but T1 is doing")

    def sent_back(self, *later):
        """T1 was sent back after QA, and maybe more checks, had finished."""
        self.state["tasks"][0].update(status="todo", attempts=1)
        self.state["tasks"][1].update(status="todo")
        self.state["tasks"] += [{"id": i, "role": r, "status": s, "depends_on": d, "owns": [], "attempts": 0}
                                for i, r, s, d in later]

    def test_finished_check_of_changed_code_goes_back(self):
        self.sent_back()
        self.state["tasks"][1]["status"] = "done"
        self.assertProblem("T2: is done but T1 is todo")

    def test_review_does_not_outlive_qa(self):
        self.sent_back(("T3", "code-reviewer", "done", ["T2"]))
        self.assertProblem("T3: is done but T2 is todo")

    def test_checks_of_the_same_work_run_in_order(self):
        self.sent_back(("T3", "code-reviewer", "todo", ["T1"]), ("T4", "security-engineer", "doing", ["T1"]))
        self.state["tasks"][0].update(status="done")
        code, out = self.run_check()
        self.assertEqual(code, 1)
        self.assertIn("T4: is doing but T2, an earlier check", out)
        self.assertIn("T4: is doing but T3, an earlier check", out)

    def test_checks_of_other_work_do_not_wait(self):
        self.sent_back(("T3", "backend-engineer", "todo", []), ("T4", "code-reviewer", "todo", ["T3"]))
        self.state["tasks"][0].update(status="done")
        self.state["tasks"][3]["status"] = "doing"
        self.assertNotIn("earlier check", self.run_check()[1])

    def test_other_finished_work_stands(self):
        self.sent_back(("T3", "frontend-engineer", "done", ["T1"]))
        self.assertNotIn("T3: is done but T1", self.run_check()[1])

    def test_every_role_finishes_before_the_job_does(self):
        self.state["phase"] = "done"
        self.assertProblem("T2: is todo, but phase is 'done'")

    def test_no_phase_starts_before_the_approval_it_needs(self):
        self.state.update(size="medium", phase="build")
        self.state["approvals"]["design"] = "pending"
        self.assertProblem("approvals.design is still 'pending'")

    def design_with_a_pending_plan(self, size):
        self.state.update(size=size, phase="design")
        self.state["approvals"].update(plan="pending", design="pending")
        return self.run_check()[1]

    def test_a_medium_job_asks_for_plan_and_design_together(self):
        self.assertNotIn("still 'pending'", self.design_with_a_pending_plan("medium"))
        self.state["phase"] = "build"
        self.assertProblem("approvals.plan is still 'pending'")

    def test_a_large_job_asks_for_the_plan_first(self):
        self.assertIn("approvals.plan is still 'pending'", self.design_with_a_pending_plan("large"))

    def test_small_job_with_a_design_role_does_not_stop(self):
        self.state["phase"] = "design"
        self.state["tasks"][1].update(role="system-architect", depends_on=[], owns=[".team/docs/architecture.md"])
        code, out = self.run_check()
        self.assertEqual(code, 0, out)

    def test_small_job_stops_for_the_plan_only_before_building(self):
        self.state["approvals"]["plan"] = "pending"
        self.assertProblem("approvals.plan is still 'pending'")
        self.state["phase"] = "plan"
        for task in self.state["tasks"]:
            task["status"] = "todo"
        (Path(self.tmp.name) / ".team" / "handoffs" / "T1-fullstack-engineer.md").unlink(missing_ok=True)
        code, out = self.run_check()
        self.assertEqual(code, 0, out)

    def test_small_job_has_no_pending_design(self):
        self.state["approvals"]["design"] = "pending"
        self.assertProblem("a small job does not stop for it")

    def test_a_build_task_owns_files(self):
        self.state["tasks"][0]["owns"] = []
        self.assertProblem("T1: builds something, but owns no files")

    def archive(self, text):
        folder = Path(self.tmp.name) / ".team" / "archive" / "1"
        folder.mkdir(parents=True)
        (folder / "state.json").write_text(text)

    def test_new_round_continues_the_ids(self):
        self.archive(json.dumps(STATE))
        self.state["tasks"] = [{**self.state["tasks"][1], "id": "T3", "depends_on": []}]
        code, out = self.run_check()  # The handoff of T1 is still there.
        self.assertEqual(code, 0, out)

    def test_new_round_must_not_reuse_an_id(self):
        self.archive(json.dumps(STATE))
        self.assertProblem("task T1: the id was already used in archive/1")

    def test_broken_archive_is_reported_not_crashed(self):
        self.archive("[]")
        self.assertProblem("archive/1/state.json: cannot be read")

    def test_before(self):
        task = self.state["tasks"][1]
        task["status"] = "doing"
        self.assertProblem("T2: is doing without 'before'")

    def test_before_is_a_snapshot_or_no_git(self):
        self.state["tasks"][0]["before"] = "4b825dc642cb6eb9a060e54bf8d69288fbee4904"
        self.state["tasks"][1]["before"] = "no git"
        code, out = self.run_check()
        self.assertEqual(code, 0, out)

    def test_before_must_be_complete(self):
        self.state["tasks"][0]["before"] = "4b825dc"
        self.assertProblem("T1: before is '4b825dc'")

    def test_unknown_dependency(self):
        self.state["tasks"][1]["depends_on"] = ["T7"]
        self.assertProblem("depends on T7, which does not exist")

    def test_three_attempts_must_stop(self):
        self.state["tasks"][1]["attempts"] = 3
        self.assertProblem("status must be 'failed' until the user decides")

    def test_unknown_role_and_field(self):
        self.state["tasks"][1]["role"] = "wizard"
        self.state["notes"] = "x"
        code, out = self.run_check()
        self.assertEqual(code, 1)
        self.assertIn("unknown role 'wizard'", out)
        self.assertIn("unknown field 'notes'", out)

    def test_bad_values(self):
        self.state["phase"] = "coding"
        self.state["approvals"]["plan"] = True
        code, out = self.run_check()
        self.assertEqual(code, 1)
        self.assertIn("phase is 'coding'", out)
        self.assertIn("plan is True", out)

    def test_broken_json_is_reported_not_crashed(self):
        self.assertProblem("not valid JSON", raw_state="{oops")

    def test_wrong_shapes_are_reported_not_crashed(self):
        for i, raw in enumerate(["[]", '{"tasks": "x"}', '{"tasks": [1]}',
                                 '{"tasks": [{"id": ["a"], "depends_on": 3, "attempts": true}]}',
                                 '{"schema": [], "approvals": {"plan": {}}, "tasks": []}']):
            with self.subTest(raw=raw):
                self.tmp = tempfile.TemporaryDirectory()
                self.addCleanup(self.tmp.cleanup)
                self.handoffs = {}
                code, out = self.run_check(raw)
                self.assertEqual(code, 1, out)


if __name__ == "__main__":
    unittest.main()
