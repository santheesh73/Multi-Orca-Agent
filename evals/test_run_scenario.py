import json
import unittest

import run_scenario


def bash(command):
    return json.dumps({"type": "assistant", "message": {"content": [
        {"type": "tool_use", "name": "Bash", "input": {"command": command}}]}})


class BroadCommands(unittest.TestCase):
    def found(self, command):
        return len(run_scenario.broad_commands(bash(command)))

    def test_finds_stopping_by_name_and_wildcards_in_tmp(self):
        for command in ("pkill -f 'node src/server.js'", "sleep 1; killall node", "rm -rf /tmp/chrome-*",
                        "cd x && pkill node", "restart() { pkill -f x; }"):
            self.assertEqual(self.found(command), 1, command)

    def test_accepts_exact_ones_and_mentions(self):
        for command in ("kill $PID", "rm -rf /tmp/tmp.abc", "rm -f dist/*", "echo 'never use pkill'",
                        "cat > notes.md <<'EOF'\npkill -f x\nEOF\n", "pgrep -af node"):
            self.assertEqual(self.found(command), 0, command)


class Overlaps(unittest.TestCase):
    def pairs(self, *agents):
        return run_scenario.overlaps([{"role": r, "turn": t, "events": [a, b]} for r, t, a, b in agents])

    def test_two_engineers_may_overlap(self):
        pairs = self.pairs(("backend-engineer", 1, 0, 9), ("frontend-engineer", 1, 3, 12), ("qa-engineer", 1, 13, 20))
        self.assertEqual(len(pairs), 1)
        self.assertTrue(run_scenario.only_builders(pairs))

    def test_checks_may_not(self):
        pairs = self.pairs(("qa-engineer", 1, 0, 9), ("code-reviewer", 1, 3, 12))
        self.assertFalse(run_scenario.only_builders(pairs))

    def test_turns_are_separate(self):
        self.assertEqual(self.pairs(("qa-engineer", 1, 0, 9), ("code-reviewer", 2, 3, 12)), [])


if __name__ == "__main__":
    unittest.main()
