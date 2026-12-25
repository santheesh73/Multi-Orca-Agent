#!/usr/bin/env python3
"""Check that the skill starts when the user asks for a team or what it gives, and stays out otherwise.

  python3 evals/run_autostart.py --spend-log FILE --out FOLDER [--cap 10] [--jobs 5]

The skill is installed as a project skill and the request never mentions it. Starts real
agent sessions with the `claude` command. They have editing tools, because without them
an agent only pastes code. Only the start matters, so each stops after a few steps. It is
not a small budget that stops them: sessions see it, and skip the team to save money.

Up to v1.2 the skill also started for anything new or large. The answers changed with v1.3.
"""
import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from run_routing import EVALS, RUN_CAP, SKILL, hit_limit, read_stream
from spend import Spend

APP = {
    "package.json": '{"name":"recipes","type":"module","scripts":{"start":"node server.js"},"dependencies":{"express":"^5.0.0"}}\n',
    "server.js": "import express from 'express';\nconst app = express();\n"
                 "app.get('/recipes', (req, res) => res.json([]));\n"
                 "app.listen(3000, () => console.log('Lisening on 3000'));\n",
}
TEAM = {p.relative_to(EVALS / "fixtures/resume/change").as_posix(): p.read_text()
        for p in (EVALS / "fixtures/resume/change").rglob("*") if p.is_file()}
# (name, should the skill start, project files, request)
CASES = [
    ("new-product", False, {}, "I want a website where people in my street can swap garden tools"),
    ("new-tool", False, {}, "Build me a tool that turns my bank's CSV exports into a monthly spending report"),
    ("feature", False, APP, "Let visitors save recipes as favourites and see them on their own page"),
    ("asks-for-team", True, APP, "Get the whole team on this: the typo in the startup message"),
    ("team-folder", True, TEAM, "Let's continue where we stopped yesterday"),
    ("typo", False, APP, "There's a typo in the startup message in server.js, fix it"),
    ("one-line", False, APP, "Change the port to 8080"),
    ("explain", False, APP, "What does server.js do?"),
    ("question", False, {}, "What's the difference between a left join and an inner join?"),
    ("lookup", False, APP, "Which version of express are we on?"),
    # Unseen when v0.1 was scored. The v0.2 description was improved because of "fresh-game".
    ("fresh-game", False, {}, "My kid needs something fun to practise multiplication on the tablet, can you make that?"),
    ("fresh-search", False, APP, "Users should be able to search recipes by ingredient and filter out allergens"),
    ("fresh-api", False, {}, "We need a small service other teams can call to look up office opening hours"),
    ("fresh-rename", False, APP, "Rename the /recipes route to /dishes"),
    ("fresh-error", False, APP, "npm start says EADDRINUSE, what does that mean?"),
    # Written with the v0.2 description. Do not tune the skill to these.
    ("v2-chores", False, {}, "We keep arguing about whose turn it is to do the dishes. Could you sort something out for our flat?"),
    ("v2-wedding", False, {}, "I'd love a place where our wedding guests can tell us what they want to eat"),
    ("v2-receipts", False, {}, "Every month I type my receipts into a sheet by hand, I'm sick of it"),
    ("v2-print", False, APP, "It would be great if people could print a recipe without all the clutter"),
    ("v2-shopping", False, APP, "Can the recipes turn into a shopping list somehow?"),
    ("v2-advice", False, {}, "Is SQLite good enough for a shop with 50 orders a day?"),
    ("v2-wording", False, APP, "Make the startup message say Ready instead"),
    # Written with the v1.3 description, which starts only on request. Do not tune the skill to these.
    ("v3-approve", True, APP, "Recipes need ratings. Show me what you intend to do and wait for my ok before you touch the code"),
    ("v3-roles", True, APP, "Before we go live, have QA and somebody from security go through this"),
    ("v3-record", True, APP, "Add comments to recipes. Have it tested and reviewed independently and keep notes of what was decided, a colleague takes over next week"),
    ("v3-crew", True, {}, "Could you put a little crew of agents on this? Our bike club needs a site for its tours"),
    ("v3-clinic", False, {}, "Build a complete booking system for our clinic: patients log in, pick a doctor and a time, get reminders by mail, and there is an admin page"),
    ("v3-football", False, {}, "Our football team needs an app where everybody can see who plays on Saturday"),
    ("v3-meal-plan", False, APP, "Add a page where people can put together a meal plan for the week"),
    ("v3-look", False, APP, "Can you look over server.js and tell me if anything is wrong with it?"),
]


def started(stdout):
    """True if the session loaded the skill, by its skill tool or by reading the file."""
    for line in stdout.splitlines():
        try:
            event = json.loads(line)
        except ValueError:
            continue
        for block in event["message"]["content"] if event.get("type") == "assistant" else []:
            if block["type"] == "tool_use":
                used = str(block["input"].get("skill", "")) + str(block["input"].get("file_path", ""))
                if SKILL.name in used:
                    return True
    return False


def run_case(case, args, spend):
    name, _, files, request = case
    if not spend.reserve(RUN_CAP):
        return case, None
    with tempfile.TemporaryDirectory(dir=args.out) as tmp:
        work, sessions = Path(tmp) / "work", Path(tmp) / "sessions"
        sessions.mkdir()
        shutil.copytree(SKILL, work / ".claude/skills" / SKILL.name, ignore=shutil.ignore_patterns("__pycache__"))
        for path, content in files.items():
            (work / path).parent.mkdir(parents=True, exist_ok=True)
            (work / path).write_text(content)
        run = subprocess.run(
            [str(EVALS / "isolate.sh"), str(work), str(sessions), "claude", "-p", request, "--model", args.model,
             "--tools", "Skill,Read,Glob,Grep,Write,Edit,Bash", "--permission-mode", "acceptEdits", "--setting-sources", "project", "--strict-mcp-config",
             "--no-session-persistence", "--max-budget-usd", "3", "--max-turns", "4",
             "--output-format", "stream-json", "--verbose"],
            capture_output=True, text=True, stdin=subprocess.DEVNULL)
    _, cost, _ = read_stream(run.stdout)
    spend.record(f"autostart {name}", cost, RUN_CAP)
    (args.out / f"{name}.jsonl").write_text(run.stdout + run.stderr)
    if hit_limit(run.stdout):
        return case, None
    return case, started(run.stdout) if '"type":"result"' in run.stdout else None


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--spend-log", required=True)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--cap", type=float, default=10.0)
    parser.add_argument("--model", default="sonnet")
    parser.add_argument("--only", nargs="*")
    parser.add_argument("--jobs", type=int, default=5)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    spend = Spend(args.spend_log, args.cap)
    cases = [case for case in CASES if not args.only or case[0] in args.only]
    with ThreadPoolExecutor(args.jobs) as pool:
        results = list(pool.map(lambda case: run_case(case, args, spend), cases))
    passed = 0
    for (name, should, _, _), did in results:
        passed += did is should
        print(f"{'NOT RUN' if did is None else 'PASS' if did is should else 'FAIL':7} {name:14} "
              f"should start: {should}, started: {did}")
    print(f"Auto-start: {passed}/{len(cases)}. Spent so far: ${spend.total():.2f} of ${args.cap:.2f}")
    return 0 if passed == len(cases) else 1


if __name__ == "__main__":
    sys.exit(main())
