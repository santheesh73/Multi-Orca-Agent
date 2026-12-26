"""Rules that stand in more than one file of the skill must not drift apart."""
import unittest
from pathlib import Path

REFERENCES = Path(__file__).resolve().parent.parent / "skills" / "multi-orca-agent" / "references"
BUILDERS = ("frontend-engineer", "backend-engineer", "fullstack-engineer", "mobile-engineer", "ai-ml-engineer")


def read(name):
    """The file as one line, so that a line break does not hide a phrase."""
    return " ".join((REFERENCES / f"{name}.md").read_text(encoding="utf-8").split())


class Phases(unittest.TestCase):
    def test_every_role_has_a_phase(self):
        table = "".join(line for line in (REFERENCES / "gates.md").read_text(encoding="utf-8").splitlines()
                        if line.startswith("|")).replace("engineers", ", ".join(BUILDERS))
        for path in REFERENCES.glob("role-*.md"):
            self.assertIn(path.stem[len("role-"):], table)


class DescribedFeatures(unittest.TestCase):
    def test_a_project_document_counts_as_a_clear_request(self):
        self.assertIn("or a document in the project does", read("routing"))
        self.assertIn("every rule in it needs a criterion", read("run-modes"))


class CheckingAgain(unittest.TestCase):
    def test_every_checker_covers_only_the_change(self):
        for role in ("qa-engineer", "code-reviewer", "security-engineer"):
            self.assertIn('cover only what "Checking again" in the run modes file says', read(f"role-{role}"), role)
        self.assertIn("### Checking again", (REFERENCES / "run-modes.md").read_text(encoding="utf-8"))
        self.assertNotIn("again in full", read("gates"))

    def test_work_nobody_has_checked_is_checked_in_full(self):
        self.assertIn("Work that no check by this role has covered yet is still checked in full", read("run-modes"))

    def test_tests_still_run_in_full_and_a_lost_snapshot_means_a_full_check(self):
        self.assertIn("QA runs all tests", read("run-modes"))
        self.assertIn("If it is lost, or that check never finished, check everything", read("run-modes"))


class StartsOnRequest(unittest.TestCase):
    def test_the_description_does_not_claim_all_work(self):
        text = (REFERENCES.parent / "SKILL.md").read_text(encoding="utf-8").split("---")[1]
        self.assertIn("only when the user asks for that", text)
        self.assertIn("Do not load it just because the work is large, new or has many steps", text)

    def test_what_the_user_asked_for_goes_before_the_size(self):
        self.assertIn("If the user asked to approve a plan first, `approvals.plan` is `pending`", read("gates"))
        self.assertIn("The user asked for independent checks", read("run-modes"))


class PaymentsTrigger(unittest.TestCase):
    def test_a_price_alone_is_not_a_payment(self):
        self.assertIn("Payments means that money moves", read("routing"))
        self.assertIn("Working out or showing a price, a fee or a total does not count by itself", read("routing"))


class ExistingFields(unittest.TestCase):
    def test_whoever_writes_the_plan_or_the_contract_keeps_their_meaning(self):
        for name in ("role-product-manager", "role-system-architect", "run-modes"):
            self.assertRegex(read(name), "(?i)what a caller sends comes back the same under the same name", name)


class Extras(unittest.TestCase):
    def test_extras_are_named_and_not_built(self):
        self.assertIn("Do not put an extra in the criteria, the design or a task", read("gates"))
        self.assertIn('see "Extras" in the gates file', read("role-product-manager"))
        self.assertIn('see "Extras" in the gates file', " ".join((REFERENCES.parent / "SKILL.md").read_text(encoding="utf-8").split()))


class OldTests(unittest.TestCase):
    def test_builders_name_the_test_and_leave_it_to_qa(self):
        for role in BUILDERS:
            self.assertIn("If a criterion contradicts an old one, name both in `open_issues`; "
                          "qa-engineer updates it.", read(f"role-{role}"), role)

    def test_no_criterion_no_exception(self):
        self.assertIn("If not, it is critical", read("role-qa-engineer"))
        self.assertIn("If there is none, it is critical", read("role-code-reviewer"))
        self.assertIn("No criterion, no exception", read("gates"))


if __name__ == "__main__":
    unittest.main()
