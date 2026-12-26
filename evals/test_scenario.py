"""The grader of the `again` test must fail an untouched project and pass a correct one. Needs git and Node."""
import json
import re
import shutil
import tempfile
import unittest
from pathlib import Path

import scenario

HANDOFF = """---
task: {id}
role: {role}
status: done
next: none
---

## files_changed
- {file}

## evidence
- `npm test` -> exit 0

## open_issues
- none
"""


class Again(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = Path(tmp.name) / "again"
        scenario.make("again", self.folder)

    def failing(self):
        return [name for name, passed, _ in scenario.grade("again", self.folder) if not passed]

    def solve(self, first_id=6):
        team = self.folder / ".team"
        archive = team / "archive" / "1"
        archive.mkdir(parents=True)
        state = scenario.read_state(self.folder)
        shutil.move(team / "state.json", archive / "state.json")
        shutil.move(team / "docs", archive / "docs")
        work = [("fullstack-engineer", "src/count.js"), ("qa-engineer", "test/count.test.js"), ("code-reviewer", "none")]
        tasks = []
        for number, (role, file) in enumerate(work, first_id):
            (team / "handoffs" / f"T{number}-{role}.md").write_text(HANDOFF.format(id=f"T{number}", role=role, file=file))
            tasks.append({"id": f"T{number}", "role": role, "status": "done", "attempts": 0,
                          "owns": [] if file == "none" else [file],
                          "depends_on": [tasks[-1]["id"]] if tasks else []})
        state.update(size="small", tasks=tasks, approvals={"plan": "skipped", "design": "skipped", "ship": "skipped"})
        (team / "state.json").write_text(json.dumps(state))
        for name, old, new in (("src/count.js", ".toLowerCase().match(/[a-z']+/g)", ".match(/[A-Za-z']+/g)"),
                               ("test/count.test.js", "[['b', 2], ['a', 1]]", "[['a', 1], ['b', 1], ['B', 1]]")):
            path = self.folder / name
            self.assertIn(old, path.read_text())
            path.write_text(path.read_text().replace(old, new))

    def test_untouched_project_fails(self):
        failing = " ".join(self.failing())
        for part in ("archived", "task ids", "size and approvals", "capitals", "QA updated"):
            self.assertIn(part, failing)

    def test_correct_project_passes(self):
        self.solve()
        self.assertEqual(self.failing(), [])

    def test_reused_ids_fail(self):
        self.solve(first_id=1)
        self.assertIn("task ids go on", self.failing())

    def test_the_request_does_not_give_the_rules_away(self):
        from run_scenario import FIRST
        self.assertFalse(re.search(r"archive|round|old test|handoff", FIRST["again"]))


if __name__ == "__main__":
    unittest.main()
