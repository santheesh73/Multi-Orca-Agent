"""The team diagram in the README shows every role, and no other."""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class Diagram(unittest.TestCase):
    def test_every_role_is_in_the_diagram(self):
        roles = {p.stem[len("role-"):] for p in (ROOT / "skills/multi-orca-agent/references").glob("role-*.md")}
        svg = (ROOT / "docs/team.svg").read_text(encoding="utf-8")
        shown = {re.sub("[ /]", "-", name.lower()) for name in re.findall(r'font-size="16"[^>]*>([^<]+)<', svg)}
        self.assertEqual(shown, roles)


if __name__ == "__main__":
    unittest.main()
