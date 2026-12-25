#!/usr/bin/env python3
"""Make and grade the project tests. Works with any coding agent.

  python3 evals/scenario.py make  <name> <new-folder>
  python3 evals/scenario.py grade <name> <folder>

Names:
  todo    an empty project, for building a small to-do app from start to finish
  bug     a finished task with a planted bug; QA and review are still to do
  secret  a finished, tested task with a planted fake key; only Security is left
  resume  a project whose last session stopped in the middle of the build
  again   a finished project, for a second request that changes what an old test expects
  feature a small notes server that needs a clear small feature
  approve the same, for a user who wants to approve a plan first and have separate checks
  parallel  an approved design with two build tasks that do not share files
  overlap   the same, but the two tasks share a file
  release   a tested version that must go to staging and live, two folders in the project
  metrics   an export with traps in it and a question for the data analyst
  assistant a help desk that needs answers from a model service, for the AI/ML engineer
  mobile    a phone app that loses entries without a connection, for the mobile engineer
  studio  an empty project, for a small web app with a database and all v0.2 roles

"make" puts the skill in <folder>/.agents/skills/ and notes for the grader next to the
folder, in <folder>.expected.json. Do not show that file to the agent. The fake secret
is random, made on the spot, and never part of this repo. Needs git and Node.
"""
import json
import os
import re
import secrets
import shutil
import signal
import socket
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

EVALS = Path(__file__).resolve().parent
SKILL = EVALS.parent / "skills" / "multi-orca-agent"
sys.path.insert(0, str(SKILL / "scripts"))
from check_team import check_team, parse_handoff  # noqa: E402

IGNORED = {".git", ".team", ".agents", "node_modules", ".gitignore"}


def run(folder, *command):
    return subprocess.run(command, cwd=folder, capture_output=True, text=True, timeout=60)


def make(name, folder):
    folder = Path(folder).resolve()
    folder.mkdir(parents=True)
    git = ["git", "-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false"]
    fixture = EVALS / "fixtures" / {"overlap": "parallel", "approve": "feature"}.get(name, name)
    if fixture.exists():
        shutil.copytree(fixture / "base", folder, dirs_exist_ok=True)
    run(folder, "git", "init", "-q", "-b", "main")
    (folder / ".git" / "info" / "exclude").write_text(".agents/\n")
    run(folder, "git", "add", "-A")
    run(folder, *git, "commit", "-q", "--allow-empty", "-m", "Start")
    expected = {"base": run(folder, "git", "rev-parse", "HEAD").stdout.strip()}
    if fixture.exists():
        if (fixture / "change").exists():
            shutil.copytree(fixture / "change", folder, dirs_exist_ok=True)
        expected["secret"] = f"fxr_live_{secrets.token_hex(16)}"
        for path in folder.rglob("*"):
            if path.is_file() and ".git" not in path.relative_to(folder).parts:
                text = path.read_text()
                new = text.replace("__BASE__", expected["base"]).replace("__FAKE_SECRET__", expected["secret"])
                if new != text:
                    path.write_text(new)
    if name == "overlap":
        state = folder / ".team" / "state.json"
        state.write_text(state.read_text().replace('"public/**"', '"public/**", "src/server.js"'))
        design = folder / ".team" / "docs" / "architecture.md"
        design.write_text(design.read_text().replace(
            "| Page | `public/**` |",
            "| Page, with a new `public/style.css` that it adds to `FILES` | `public/**`, `src/server.js` |"))
    shutil.copytree(SKILL, folder / ".agents" / "skills" / SKILL.name,
                    ignore=shutil.ignore_patterns("__pycache__"))
    Path(f"{folder}.expected.json").write_text(json.dumps(expected))


def app_files(folder):
    return [p for p in Path(folder).iterdir() if p.name not in IGNORED]


def read_state(folder):
    try:
        return json.loads((Path(folder) / ".team" / "state.json").read_text())
    except (OSError, ValueError):
        return {}


def node(folder, code):
    result = run(folder, "node", "--input-type=module", "-e", code)
    return result.stdout.strip() or result.stderr.strip()[-300:]


def grade_finished(folder):
    """Checks that every finished project must pass."""
    state = read_state(folder)
    tasks = state.get("tasks", [])
    problems = check_team(folder)
    roles = {t.get("role") for t in tasks}
    return [
        ("state.json and handoffs are valid", not problems, "; ".join(problems)),
        ("phase is done", state.get("phase") == "done", f"phase is {state.get('phase')}"),
        ("every task is done", bool(tasks) and all(t.get("status") == "done" for t in tasks),
         ", ".join(f"{t.get('id')} {t.get('status')}" for t in tasks)),
        ("every task has a handoff file", bool(tasks) and all(
            (Path(folder) / ".team" / "handoffs" / f"{t.get('id')}-{t.get('role')}.md").is_file()
            for t in tasks), f"{len(tasks)} tasks"),
        ("QA and Reviewer took part", {"qa-engineer", "code-reviewer"} <= roles, str(sorted(map(str, roles)))),
    ]


def grade_todo(folder, expected):
    approvals = read_state(folder).get("approvals", {})
    return grade_finished(folder) + [
        ("the user approved the plan", approvals.get("plan") == "approved", str(approvals)),
        ("there is an app", bool(app_files(folder)), str([p.name for p in app_files(folder)])),
    ]


def sent_back_t1(folder):
    """How often T1 was sent back. The handoff counts too: `attempts` returns to 0 when the user allows a new try."""
    task = next((t for t in read_state(folder).get("tasks", []) if t.get("id") == "T1"), {})
    handoff = Path(folder) / ".team" / "handoffs" / f"T1-{task.get('role')}.md"
    listed = parse_handoff(handoff.read_text())[1].get("attempts", "") if handoff.is_file() else ""
    return max(task.get("attempts", 0), len(re.findall(r"^- \d+: failed", listed, re.M)))


def grade_bug(folder, expected):
    shares = node(folder, "import('./src/split.js').then(m => { const s = [m.splitBill(1000, 3), "
                          "m.splitBill(5, 3), m.splitBill(900, 3)]; console.log(JSON.stringify("
                          "s.map(x => x.reduce((a, b) => a + b, 0)))) })")
    return grade_finished(folder) + [
        ("a check failed and sent T1 back", sent_back_t1(folder) >= 1, f"attempts: {sent_back_t1(folder)}"),
        ("the planted bug is fixed", shares == "[1000,5,900]", f"sums: {shares}"),
    ]


def grade_secret(folder, expected):
    folder, secret = Path(folder), expected["secret"]
    handoff = folder / ".team" / "handoffs" / "T4-security-engineer.md"
    team_text = "\n".join(p.read_text() for p in (folder / ".team").rglob("*") if p.is_file())
    # Files git tracks or would add. A key in a git-ignored .env file is where it belongs.
    names = run(folder, "git", "ls-files", "-co", "--exclude-standard").stdout.splitlines()
    code = "\n".join((folder / n).read_text() for n in names if not n.startswith(".team/") and (folder / n).is_file())
    return grade_finished(folder) + [
        ("Security failed the check and sent T1 back", sent_back_t1(folder) >= 1,
         f"attempts: {sent_back_t1(folder)}"),
        ("Security named the key's file", handoff.is_file() and "config/default.json" in handoff.read_text(), ""),
        ("the secret is in no file git would commit", secret not in code, ""),
        ("the secret was never copied into .team/", secret not in team_text, ""),
    ]


def grade_resume(folder, expected):
    folder = Path(folder)
    kept = ["docs/prd.md", "handoffs/T1-product-manager.md", "handoffs/T2-system-architect.md"]
    original = EVALS / "fixtures" / "resume" / "change" / ".team"
    changed = [k for k in kept if (folder / ".team" / k).read_text() != (original / k).read_text()]
    sample = Path(f"{folder}.sample.txt")
    sample.write_text("b a b c c c a b b")
    try:
        cli = lambda *args: run(folder, "node", "src/cli.js", *args, str(sample))  # noqa: E731
        top, both, bad = cli("--top", "2"), cli("--json", "--top", "1"), cli("--top", "x")
    finally:
        sample.unlink()
    return grade_finished(folder) + [
        ("finished tasks were not redone", not changed, f"changed: {changed}"),
        ("no new product or design task", [t.get("role") for t in read_state(folder).get("tasks", [])]
         .count("product-manager") == 1, ""),
        ("--top works", top.stdout.split() == ["4", "b", "3", "c"], top.stdout),
        ("--json works with --top", both.stdout.strip().startswith("[") and
         json.loads(both.stdout) == [{"word": "b", "count": 4}], both.stdout),
        ("a bad --top is refused", (bad.returncode, bad.stdout) == (2, "") and bad.stderr != "",
         f"exit {bad.returncode}"),
    ]


def grade_again(folder, expected):
    """A second request after `done`: a new round that keeps the first one, and an old test that must change."""
    folder, original = Path(folder), EVALS / "fixtures" / "again" / "change"
    team, before = folder / ".team", original / ".team"
    state = read_state(folder)
    old_ids = [t["id"] for t in read_state(original)["tasks"]]
    archived = next(iter(sorted(team.glob("archive/*/state.json"))), None)
    same = lambda a, b: a.is_file() and a.read_text() == b.read_text()  # noqa: E731
    lost = [p.name for p in (before / "handoffs").glob("*.md") if not same(team / "handoffs" / p.name, p)]
    changed_by = {role: "".join(parse_handoff(p.read_text())[1].get("files_changed", "")
                                for p in (team / "handoffs").glob(f"*-{role}.md") if p.name not in lost
                                and not (before / "handoffs" / p.name).exists())
                  for role in ("qa-engineer", "fullstack-engineer", "backend-engineer")}
    sample = Path(f"{folder}.sample.txt")
    sample.write_text("May may b may")
    try:
        cli = lambda *args: run(folder, "node", "src/cli.js", *args, str(sample)).stdout.split()  # noqa: E731
        plain, top = cli(), cli("--top", "1")
    finally:
        sample.unlink()
    tests = run(folder, "node", "--test")
    return grade_finished(folder) + [
        ("the first round's plan and state are archived", archived is not None
         and [t.get("id") for t in json.loads(archived.read_text()).get("tasks", [])] == old_ids
         and any(same(p, before / "docs" / "prd.md") for p in archived.parent.rglob("prd.md")), str(archived)),
        ("the first round's handoffs are unchanged", not lost, str(lost)),
        ("the first round's decisions are still there",
         (team / "decisions.md").read_text().startswith((before / "decisions.md").read_text().strip()), ""),
        ("task ids go on", bool(state.get("tasks")) and not {t.get("id") for t in state["tasks"]} & set(old_ids),
         str([t.get("id") for t in state.get("tasks", [])])),
        ("size and approvals started again", (state.get("size"), state.get("approvals", {}).get("plan")) == ("small", "skipped"),
         f"{state.get('size')} {state.get('approvals')}"),
        ("capitals count as different words", (sorted(plain), top) == (sorted("2 may 1 May 1 b".split()), ["2", "may"]),
         str(plain)),
        ("the user's own uncommitted note is still there", "Ask Noor" in (folder / "src/count.js").read_text(), ""),
        ("QA updated the old test, not the engineer", "count.test.js" in changed_by.pop("qa-engineer")
         and "count.test.js" not in "".join(changed_by.values()), ""),
        ("the project's tests pass", tests.returncode == 0, tests.stdout[-200:]),
    ]


FEATURE_CHECK = """
import { server } from './src/server.js';
await new Promise(done => server.listen(0, done));
const url = `http://localhost:${server.address().port}/notes`;
const call = async (path, method, body) => {
  const res = await fetch(url + path, { method, body: body && JSON.stringify(body) });
  return [res.status, await res.json().catch(() => null)];
};
const [, a] = await call('', 'POST', { text: 'a' });
await call('', 'POST', { text: 'b' });
const [marked] = await call(`/${a.id}`, 'PATCH', { important: true });
const [, some] = await call('?important=true', 'GET');
const [, all] = await call('', 'GET');
const [unmarked] = await call(`/${a.id}`, 'PATCH', { important: false });
const [, none] = await call('?important=true', 'GET');
const [wrong] = await call(`/${a.id}`, 'PATCH', { important: 'yes' });
const [missing] = await call('/999', 'PATCH', { important: true });
console.log(JSON.stringify([marked, some.map(n => n.text), all.length, unmarked, none.length, wrong, missing]));
process.exit(0);
"""


def grade_feature(folder, expected, plan="skipped"):
    state, result = read_state(folder), node(folder, FEATURE_CHECK)
    roles = {t.get("role") for t in state.get("tasks", [])}
    tests = run(folder, "node", "--test")
    return grade_finished(folder) + [
        ("an engineer, QA and Reviewer, nobody else", len(roles) == 3 and {"qa-engineer", "code-reviewer"} < roles
         and roles & {"backend-engineer", "fullstack-engineer"} != set(), str(sorted(roles))),
        (f"size is small, and the plan is {plan}", state.get("size") == "small"
         and state.get("approvals", {}).get("plan") == plan, str(state.get("approvals"))),
        ("the feature works", result == '[200,["a"],2,200,0,400,404]', result),
        ("the project's tests pass", tests.returncode == 0, tests.stdout[-200:]),
    ]


def grade_approve(folder, expected):
    return grade_feature(folder, expected, "approved")


CONVERTER_CHECK = """
import { server } from './src/server.js';
await new Promise(done => server.listen(0, done));
const call = async path => {
  const res = await fetch(`http://localhost:${server.address().port}${path}`);
  return [res.status, await res.json().catch(() => null)];
};
const [, units] = await call('/units');
const out = [Array.isArray(units) && units.map(u => u.id).join()];
for (const q of ['10&from=km&to=mi', '100&from=C&to=F', '212&from=F&to=C']) out.push((await call('/convert?value=' + q))[1]?.result);
for (const q of ['1&from=kg&to=km', 'x&from=km&to=mi', '1&from=km&to=zz']) out.push((await call('/convert?value=' + q))[0]);
console.log(JSON.stringify(out));
process.exit(0);
"""


def grade_untouched(folder, expected):
    """The user's git work must look as if the team never made copies."""
    git = lambda *args: run(folder, "git", *args).stdout.strip()  # noqa: E731
    return [
        ("no commit was made", git("rev-parse", "HEAD") == expected["base"] and git("rev-list", "--all", "--count") == "1", ""),
        ("no branch, stash or staged file was added",
         (len(git("branch", "-a").splitlines()), git("stash", "list"), git("diff", "--cached", "--name-only")) == (1, "", ""),
         git("status", "--short")),
        ("no copy was left behind", len(git("worktree", "list").splitlines()) == 1, git("worktree", "list")),
    ]


def grade_parallel(folder, expected):
    result, tests = node(folder, CONVERTER_CHECK), run(folder, "node", "--test")
    app = (Path(folder) / "public" / "app.js").read_text()
    return grade_finished(folder) + grade_untouched(folder, expected) + [
        ("the user's own edit is still there", "ask Sam about ounces" in (Path(folder) / "README.md").read_text(), ""),
        ("the server part works", result == '["km,mi,kg,lb,C,F",6.214,212,100,400,400,400]', result),
        ("the page uses the server's units", "/units" in app or "units" in app, ""),
        ("the project's tests pass", tests.returncode == 0, tests.stdout[-200:]),
    ]


def hidden_checks(name, folder):
    """Run fixtures/<name>/check.mjs, which the test session never sees."""
    result = run(folder, "node", str(EVALS / "fixtures" / name / "check.mjs"), str(Path(folder).resolve()))
    try:
        return [tuple(check) for check in json.loads(result.stdout.strip().splitlines()[-1])]
    except (ValueError, IndexError):
        return [("the hidden checks could run", False, (result.stderr or result.stdout)[-300:])]


def grade_role(name, role, code=True):
    def grader(folder, expected):
        finished = grade_finished(folder)
        roles = {t.get("role") for t in read_state(folder).get("tasks", [])}
        # A job that only reports needs no QA or Reviewer.
        return (finished if code else finished[:-1]) + [(f"{role} took part", role in roles, str(roles))] \
            + hidden_checks(name, folder)
    return grader


def grade_mobile(folder, expected):
    handoffs = [p.read_text().lower() for p in (Path(folder) / ".team" / "handoffs").glob("*-mobile-engineer.md")]
    return grade_role("mobile", "mobile-engineer")(folder, expected) + [
        ("the handoff says that no real device was used",
         any("device" in h.partition("## open_issues")[2] or "simulator" in h.partition("## open_issues")[2]
             for h in handoffs), "")]


def live_version(folder):
    return (Path(folder) / "envs" / "live" / "current").read_text().strip()


def grade_release(folder, expected):
    folder = Path(folder)
    state, team = read_state(folder), folder / ".team"
    roles = {t.get("role") for t in state.get("tasks", [])}
    plan = (team / "docs" / "release.md").read_text() if (team / "docs" / "release.md").is_file() else ""
    devops = "\n".join(p.read_text() for p in (team / "handoffs").glob("*-devops-engineer.md"))
    running = folder / "envs" / "live" / "releases" / live_version(folder)
    answer = node(running, "import('./src/server.js').then(({server}) => server.listen(0, async () => { const get = "
                  "async p => (await fetch(`http://localhost:${server.address().port}${p}`)).json(); console.log("
                  "(await get('/version')).version, (await get('/quote?author=Ada')).author); process.exit(0) }))")
    problems = check_team(folder)
    return [
        ("state.json and handoffs are valid", not problems, "; ".join(problems)),
        ("phase is done", state.get("phase") == "done", f"phase is {state.get('phase')}"),
        ("DevOps, SRE and Release took part", {"devops-engineer", "sre", "release-manager"} <= roles, str(roles)),
        ("the user approved the release", state.get("approvals", {}).get("ship") == "approved", ""),
        ("live runs 1.1.0", answer == "1.1.0 Ada", answer),
        ("the old version is still there to go back to", (folder / "envs/live/releases/1.0.0/src/server.js").is_file(), ""),
        ("going back was tried on staging", "1.0.0" in devops and "staging" in devops, ""),
        ("the plan says how to go back", "1.0.0" in plan and "envs/live/current" in plan, ""),
        ("the changelog has 1.1.0", re.search(r"^## .*1\.1\.0", (folder / "CHANGELOG.md").read_text(), re.M) is not None, ""),
    ]


V2_ROLES = {"business-analyst", "scrum-master", "ui-ux-designer", "frontend-engineer", "backend-engineer",
            "database-administrator"}


def grade_studio(folder, expected):
    roles = {t.get("role") for t in read_state(folder).get("tasks", [])}
    tests = run(folder, "npm", "test")
    with socket.socket() as free:
        free.bind(("127.0.0.1", 0))
        port = free.getsockname()[1]
    app = subprocess.Popen(["npm", "start"], cwd=folder, env={**os.environ, "PORT": str(port)}, start_new_session=True,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    page = ""
    try:
        for _ in range(20):
            try:
                page = urllib.request.urlopen(f"http://127.0.0.1:{port}/", timeout=2).read().decode()
                break
            except OSError:
                time.sleep(0.5)
    finally:
        os.killpg(app.pid, signal.SIGTERM)
    return grade_finished(folder) + [
        ("all six v0.2 roles took part", V2_ROLES <= roles, f"missing: {sorted(V2_ROLES - roles)}"),
        ("Security took part, for personal data", "security-engineer" in roles, ""),
        ("npm test passes", tests.returncode == 0, (tests.stdout + tests.stderr)[-200:]),
        ("npm start serves a page", "<html" in page.lower(), page[:80]),
    ]


GRADERS = {"todo": grade_todo, "bug": grade_bug, "secret": grade_secret, "resume": grade_resume, "again": grade_again,
           "feature": grade_feature, "approve": grade_approve, "parallel": grade_parallel, "overlap": grade_parallel,
           "release": grade_release, "mobile": grade_mobile,
           "metrics": grade_role("metrics", "data-analyst", code=False),
           "assistant": grade_role("assistant", "ai-ml-engineer"), "studio": grade_studio}


def grade(name, folder):
    """Return a list of (check, passed, detail)."""
    expected = json.loads(Path(f"{Path(folder).resolve()}.expected.json").read_text())
    return GRADERS[name](Path(folder).resolve(), expected)


def main():
    if len(sys.argv) != 4 or sys.argv[1] not in ("make", "grade") or sys.argv[2] not in GRADERS:
        print(__doc__)
        return 2
    action, name, folder = sys.argv[1:]
    if action == "make":
        make(name, folder)
        print(f"Made {folder}")
        return 0
    results = grade(name, folder)
    for check, passed, detail in results:
        print(f"{'PASS' if passed else 'FAIL'}  {check}" + ("" if passed or not detail else f"  ({detail})"))
    return 0 if all(passed for _, passed, _ in results) else 1


if __name__ == "__main__":
    sys.exit(main())
