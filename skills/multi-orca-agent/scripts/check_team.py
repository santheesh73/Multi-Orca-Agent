#!/usr/bin/env python3
"""Check a project's .team/ folder: state.json and the handoff files.

Usage: python3 check_team.py [project-folder]     (default: current folder)

Optional helper. Needs only Python 3.8+. Reads files, changes nothing, and makes
no network calls. Exit code 0 = no problems, 1 = problems, 2 = no .team folder.
A NOTE is something to look at. It does not change the exit code.
"""
import json
import re
import sys
from pathlib import Path

ROLES = (
    "product-manager business-analyst scrum-master system-architect ui-ux-designer "
    "frontend-engineer backend-engineer fullstack-engineer mobile-engineer "
    "database-administrator ai-ml-engineer qa-engineer code-reviewer "
    "security-engineer devops-engineer sre release-manager technical-writer "
    "data-analyst supervisor".split()
)
CHOICES = {
    "schema": [1],
    "mode": ["solo", "mixed", "subagent", "parallel"],
    "size": ["small", "medium", "large"],
    "phase": ["plan", "design", "build", "verify", "ship", "support", "done"],
}
APPROVALS = {"plan", "design", "ship"}
PHASE_ROLES = {"plan": ["product-manager", "business-analyst"],
               "design": ["system-architect", "ui-ux-designer", "scrum-master"]}
APPROVAL_VALUES = ["pending", "approved", "skipped"]
CHECKS = ["qa-engineer", "code-reviewer", "security-engineer"]  # In the order they run.
REPORTERS = ["code-reviewer", "security-engineer"]
BUILDERS = ["frontend-engineer", "backend-engineer", "fullstack-engineer", "mobile-engineer", "ai-ml-engineer"]
TASK_FIELDS = {"id", "role", "status", "depends_on", "owns", "attempts"}
OPTIONAL_TASK_FIELDS = {"before"}
TASK_STATUS = ["todo", "doing", "done", "blocked", "failed"]
HANDOFF_STATUS = ["done", "blocked", "failed"]
HANDOFF_SECTIONS = ["files_changed", "evidence", "open_issues"]


def check_fields(found, wanted, where):
    """Report fields that are missing or not part of the format."""
    problems = [f"{where}: missing '{f}'" for f in sorted(wanted - found)]
    return problems + [f"{where}: unknown field '{f}'" for f in sorted(found - wanted)]


def checked_work(name, by_id):
    """The tasks whose work a check looks at: what it depends on, directly or through another check."""
    found, seen, todo = set(), {name}, [name]
    while todo:
        for dep in map(str, by_id[todo.pop()]["depends_on"]):
            if dep in by_id and dep not in seen:
                seen.add(dep)
                if by_id[dep].get("role") in CHECKS:
                    todo.append(dep)
                else:
                    found.add(dep)
    return found


def check_order(tasks):
    """QA, then the reviewer, then security. A later check cannot stand on an earlier one that must run again."""
    by_id = {str(t.get("id")): t for t in tasks if isinstance(t.get("depends_on"), list)}
    checks = {name: CHECKS.index(t["role"]) for name, t in by_id.items() if t.get("role") in CHECKS}
    problems = []
    for name in checks:
        task = by_id[name]
        if task.get("status") not in ("doing", "done"):
            continue
        for other in checks:
            if (checks[other] < checks[name] and by_id[other].get("status") != "done"
                    and other not in map(str, task["depends_on"])  # That one is reported below.
                    and checked_work(name, by_id) & checked_work(other, by_id)):
                problems.append(f"task {name}: is {task['status']} but {other}, an earlier check of the "
                                f"same work, is {by_id[other].get('status')}")
    return problems


def find_cycles(tasks):
    """Tasks that can never start, because each waits for the next. Each cycle is reported once."""
    waits = {str(t.get("id")): [str(d) for d in t["depends_on"]] for t in tasks if isinstance(t.get("depends_on"), list)}
    problems, finished = [], set()
    for start in waits:
        path, todo = [], [(start, 0)]
        while todo:
            name, depth = todo.pop()
            del path[depth:]
            if name in path:
                problems.append("state.json: tasks wait for each other: " + " -> ".join(path[path.index(name):] + [name]))
            elif name in waits and name not in finished:
                path.append(name)
                finished.add(name)
                todo += [(dep, depth + 1) for dep in waits[name]]
    return problems


def covers(one, other):
    """Whether a path or glob in `owns` clearly includes another. Only * and ** are wildcards."""
    one, other = (re.sub(r"^(\./)+", "", path).rstrip("/") for path in (one, other))
    parts = re.split(r"(\*\*/|\*\*|\*)", one)
    wild = {"**/": "(?:.*/)?", "**": ".*", "*": "[^/]*"}
    return bool(re.fullmatch("".join(wild.get(p, re.escape(p)) for p in parts) + "(?:/.*)?", other, re.S))


def check_doing(tasks, mode):
    """One task at a time. In parallel mode there may be more, if they share no files."""
    doing = [t for t in tasks if t.get("status") == "doing"]
    if mode != "parallel":
        names = ", ".join(str(t.get("id")) for t in doing)
        return [f"state.json: {names} are doing at the same time, but mode is {mode!r}"] if len(doing) > 1 else []
    paths = [[p for p in t["owns"] if isinstance(p, str)] if isinstance(t.get("owns"), list) else [] for t in doing]
    return [f"tasks {doing[i].get('id')} and {doing[j].get('id')}: are doing and both own {a if covers(b, a) else b}"
            for i in range(len(doing)) for j in range(i + 1, len(doing))
            for a in paths[i] for b in paths[j] if covers(a, b) or covers(b, a)]


def find_notes(state):
    """Things that may be right, but only if the user chose them."""
    tasks = state.get("tasks") if isinstance(state, dict) else None
    tasks = [t for t in tasks if isinstance(t, dict)] if isinstance(tasks, list) else []
    built = [t.get("status") == "done" for t in tasks if t.get("role") in BUILDERS]
    missing = [r for r in CHECKS[:2] if r not in [t.get("role") for t in tasks]]
    if not built or not all(built) or not missing:
        return []
    return [f"the build is finished, but there is no {' or '.join(missing)} task: check that decisions.md records it"]


def check_state(state):
    if not isinstance(state, dict):
        return ["state.json: must be a JSON object"]
    problems = check_fields(set(state), set(CHOICES) | {"approvals", "tasks"}, "state.json")
    for field, allowed in CHOICES.items():
        if field in state and (type(state[field]) is not type(allowed[0]) or state[field] not in allowed):
            problems.append(f"state.json: {field} is {state[field]!r}, expected one of {allowed}")

    approvals = state.get("approvals")
    approvals = approvals if isinstance(approvals, dict) else {}
    problems += check_fields(set(approvals), APPROVALS, "state.json approvals")
    for name, value in approvals.items():
        if value not in APPROVAL_VALUES:
            problems.append(f"state.json approvals: {name} is {value!r}, expected one of {APPROVAL_VALUES}")

    phase, phases = state.get("phase"), CHOICES["phase"]
    for name in ("plan", "design"):
        if approvals.get(name) == "pending":
            if state.get("size") == "small" and name == "design":
                problems.append("state.json approvals: design is 'pending', but a small job does not stop for it")
            # A medium job asks for the plan and the design together, after the design. So does a
            # small one if the user asked to approve the plan.
            elif phase in phases and phases.index(phase) > phases.index(
                    "design" if state.get("size") in ("small", "medium") else name):
                problems.append(f"state.json: phase is {phase!r}, but approvals.{name} is still 'pending'")

    if phase == "done" and approvals.get("ship") == "pending":
        problems.append("state.json: phase is 'done', but approvals.ship is still 'pending'")

    tasks = state.get("tasks")
    if not isinstance(tasks, list) or not all(isinstance(t, dict) for t in tasks):
        return problems + ["state.json: tasks must be a list of objects"]
    for name, roles in PHASE_ROLES.items():
        there = [r for r in roles if r in [t.get("role") for t in tasks]]
        if state.get("size") in ("medium", "large") and approvals.get(name) == "skipped" and there:
            problems.append(f"state.json: approvals.{name} is 'skipped', but {there[0]} is on the team")
    problems += check_order(tasks) + find_cycles(tasks) + check_doing(tasks, state.get("mode"))
    sent_back = {str(t.get("id")) for t in tasks if t.get("attempts") not in (0, None)}
    status_of = {str(t.get("id")): t.get("status") for t in tasks}
    if len(status_of) != len(tasks):
        problems.append("state.json: two tasks share an id")
    for task in tasks:
        where = f"task {task.get('id')}"
        problems += check_fields(set(task) - OPTIONAL_TASK_FIELDS, TASK_FIELDS, where)
        if not isinstance(task.get("id"), str) or not task.get("id"):
            problems.append(f"{where}: id must be text, such as 'T1'")
        before = task.get("before")
        if "before" in task and not (before == "no git" or re.fullmatch(r"[0-9a-f]{40,64}", str(before))):
            problems.append(f"{where}: before is {before!r}, expected a full snapshot id or 'no git'")
        elif before is None and task.get("status") == "doing":
            problems.append(f"{where}: is doing without 'before', so its changes cannot be told apart")
        if task.get("role") not in ROLES:
            problems.append(f"{where}: unknown role {task.get('role')!r}")
        if phase == "done" and task.get("status") != "done":
            problems.append(f"{where}: is {task.get('status')}, but phase is 'done'")
        if task.get("status") not in TASK_STATUS:
            problems.append(f"{where}: status is {task.get('status')!r}, expected one of {TASK_STATUS}")
        if not isinstance(task.get("owns"), list):
            problems.append(f"{where}: owns must be a list")
        elif not all(isinstance(path, str) and path for path in task["owns"]):
            problems.append(f"{where}: owns must hold only paths")
        elif task["owns"] and task.get("role") in REPORTERS:
            problems.append(f"{where}: {task['role']} only reports, but owns files")
        elif not task["owns"] and task.get("role") in BUILDERS and task.get("status") in ("doing", "done"):
            problems.append(f"{where}: builds something, but owns no files")
        attempts = task.get("attempts")
        if type(attempts) is not int or attempts < 0:
            problems.append(f"{where}: attempts must be a whole number, 0 or more")
        elif attempts >= 3 and task.get("status") != "failed":
            problems.append(f"{where}: {attempts} failed attempts, so status must be 'failed' until the user decides")
        depends_on = task.get("depends_on")
        if not isinstance(depends_on, list):
            problems.append(f"{where}: depends_on must be a list")
            continue
        if not all(isinstance(dep, str) for dep in depends_on):
            problems.append(f"{where}: depends_on must hold only task ids")
        for dep in map(str, depends_on):
            if dep not in status_of:
                problems.append(f"{where}: depends on {dep}, which does not exist")
            elif task.get("status") == "done" and dep in sent_back and task.get("role") not in CHECKS:
                continue  # Finished work stands when something it uses is repaired. A check does not.
            elif task.get("status") in ("doing", "done") and status_of[dep] != "done":
                problems.append(f"{where}: is {task['status']} but {dep} is {status_of[dep]}")
    return problems


def parse_handoff(text):
    """Return (header fields, {section name: section text})."""
    match = re.match(r"---\n(.*?)\n---\n(.*)", text.replace("\r\n", "\n"), re.S)
    if not match:
        return {}, {}
    header = dict(re.findall(r"^(\w+):[ \t]*(.*?)[ \t]*$", match.group(1), re.M))
    parts = re.split(r"^## +(\w+)[ \t]*$", match.group(2), flags=re.M)
    return header, {n: body.strip() for n, body in zip(parts[1::2], parts[2::2])}


def read_handoff(path):
    try:
        return parse_handoff(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def check_handoff(path):
    where, handoff = f"handoffs/{path.name}", read_handoff(path)
    if handoff is None:
        return [f"{where}: cannot be read"]
    header, sections = handoff
    if not header:
        return [f"{where}: no '---' header with task, role, status and next"]
    problems = check_fields(set(header), {"task", "role", "status", "next"}, where)
    if header.get("status") not in HANDOFF_STATUS:
        problems.append(f"{where}: status is {header.get('status')!r}, expected one of {HANDOFF_STATUS}")
    if path.name != f"{header.get('task')}-{header.get('role')}.md":
        problems.append(f"{where}: name must be <task>-<role>.md and match the header")
    for name in HANDOFF_SECTIONS:
        if not sections.get(name):
            problems.append(f"{where}: section '{name}' is missing or empty")
    if sections.get("evidence", "").lower().strip("-* .") in ("none", "n/a", "todo", "tbd"):
        problems.append(f"{where}: evidence is only a placeholder")
    return problems


def check_archive(team, state):
    """A task id from an earlier round must not come back: its handoff would be overwritten."""
    problems, used = [], {}
    for path in sorted((team / "archive").glob("*/state.json")):
        try:
            for task in json.loads(path.read_text(encoding="utf-8"))["tasks"]:
                used.setdefault(str(task["id"]), path.parent.name)
        except (OSError, ValueError, KeyError, TypeError):
            problems.append(f"archive/{path.parent.name}/state.json: cannot be read")
    tasks = state.get("tasks") if isinstance(state, dict) else None
    ids = [str(t.get("id")) for t in tasks if isinstance(t, dict)] if isinstance(tasks, list) else []
    return problems + [f"task {i}: the id was already used in archive/{used[i]}" for i in ids if i in used]


def check_team(project):
    team = Path(project) / ".team"
    try:
        state = json.loads((team / "state.json").read_text(encoding="utf-8"))
    except FileNotFoundError:
        return ["state.json: file is missing"]
    except (OSError, ValueError) as error:
        return [f"state.json: not valid JSON ({error})"]
    problems = check_state(state) + check_archive(team, state)
    handoffs = {path.name: path for path in sorted((team / "handoffs").glob("*.md"))}
    for path in handoffs.values():
        problems += check_handoff(path)
    tasks = state.get("tasks") if isinstance(state, dict) else None
    for task in tasks if isinstance(tasks, list) else []:
        if not isinstance(task, dict) or task.get("status") != "done":
            continue
        name = f"{task.get('id')}-{task.get('role')}.md"
        if name not in handoffs:
            problems.append(f"task {task.get('id')}: done, but handoffs/{name} is missing")
        elif (read_handoff(handoffs[name]) or [{}])[0].get("status") != "done":
            problems.append(f"task {task.get('id')}: done, but its handoff does not say done")
    return problems


def main():
    project = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
    if not (project / ".team").is_dir():
        print(f"No .team folder in {project.resolve()}")
        return 2
    sys.stdout.reconfigure(errors="backslashreplace")  # A name may hold what the terminal cannot show.
    problems = check_team(project)
    for problem in problems:
        print(f"PROBLEM  {problem}")
    try:
        notes = find_notes(json.loads((project / ".team" / "state.json").read_text(encoding="utf-8")))
    except (OSError, ValueError):
        notes = []  # Already reported as a problem.
    for note in notes:
        print(f"NOTE     {note}")
    print(f"{len(problems)} problem(s) found" if problems else "OK: state and handoffs are valid")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
