#!/usr/bin/env python3
"""Run the routing cases, each in a fresh session that sees only the skill, the case's
own files and the request, and grade the "Team:" line it announces.

  python3 evals/run_routing.py --spend-log FILE --out FOLDER [--cap 10]
                               [--runs 1] [--only ID ...] [--no-isolation]

Starts real agent sessions with the `claude` command, which use your plan or credits.
Stops before the cap. Full transcripts go to --out. For held-out cases only pass or
fail is printed, so that nobody tunes the skill to them.
"""
import argparse
import json
import re
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from spend import Spend

EVALS = Path(__file__).resolve().parent
SKILL = EVALS.parent / "skills" / "multi-orca-agent"
SKILL_IN_PROJECT = ".agents/skills/multi-orca-agent"
BUILT = {p.stem[len("role-"):] for p in (SKILL / "references").glob("role-*.md")}
PROMPT = f"Use the skill in {SKILL_IN_PROJECT}/SKILL.md for this request:\n\n"
RUN_CAP = 0.15  # Runs cost $0.05 to $0.12 when this was written.


def parse_team(text):
    """Return ({role: stand-in or None}, [leads]) from the first 'Team:' line."""
    for line in text.splitlines():
        line = re.sub(r"[*`_>]", "", line.replace("->", "→")).strip()
        if not line.startswith("Team:"):
            continue
        team, leads = {}, []
        listed = re.split(r"\.\s+Size:", line[len("Team:"):])[0]
        for item in listed.split("→"):
            match = re.match(r"\s*([a-z][a-z-]*)\s*((?:\([^)]*\)\s*)*)\.?\s*$", item)
            if not match:
                return {}, []
            role, notes = match.groups()
            via = re.search(r"\bvia ([a-z-]+)", notes)
            team[role] = via.group(1) if via else None
            if re.search(r"\blead\b", notes):
                leads.append(role)
        return team, leads
    return {}, []


def grade(case, stand_ins, text):
    """Return a list of reasons the case fails. Empty means it passes."""
    team, leads = parse_team(text)
    if not team:
        return ["no readable 'Team:' line"]
    reasons = []
    if len(leads) != 1 or leads[0] not in case["lead"]:
        reasons.append(f"lead is {leads or 'missing'}, expected one of {case['lead']}")
    for need in case["required"]:
        if not set(need.split("|")) & set(team):
            reasons.append(f"missing {need}")
    fine = {role for need in case["required"] for role in need.split("|")} | set(case["allowed"])
    for role, stand_in in team.items():
        if role not in fine:
            reasons.append(f"unneeded {role}")
        if role not in BUILT and stand_in not in stand_ins.get(role, []):
            reasons.append(f"{role} has no sensible stand-in (got {stand_in})")
        if role in BUILT and stand_in:
            reasons.append(f"{role} has its own file, but {stand_in} stands in")
    return reasons


def hit_limit(stdout):
    """True if the account's usage limit ended the session, so it proves nothing."""
    return '"api_error_status":429' in stdout.replace(" ", "")


def read_stream(stdout):
    """Return (assistant text, cost, paths the session used that are outside its folder)."""
    text, cost, outside = [], 0.0, []
    for line in stdout.splitlines():
        try:
            event = json.loads(line)
        except ValueError:
            continue
        if event.get("type") == "result":
            cost = event.get("total_cost_usd") or 0.0
        if event.get("type") != "assistant":
            continue
        for block in event["message"]["content"]:
            if block["type"] == "text":
                text.append(block["text"])
            elif block["type"] == "tool_use":
                # Only look at paths. File contents and search text may well contain "..".
                keys = ("file_path", "path", "pattern") if block["name"] == "Glob" else ("file_path", "path")
                for value in (block["input"].get(key, "") for key in keys):
                    if ".." in Path(value).parts or re.match(r"/(?!mnt/work)", value):
                        outside.append(value)
    return "\n".join(text), cost, outside


def run_case(case, number, stand_ins, args, spend):
    name = f"{case['id']}#{number}"
    if not spend.reserve(RUN_CAP):
        return case, name, None, 0.0
    with tempfile.TemporaryDirectory(dir=args.out) as tmp:
        work, sessions = Path(tmp) / "work", Path(tmp) / "sessions"
        sessions.mkdir()
        shutil.copytree(SKILL, work / SKILL_IN_PROJECT, ignore=shutil.ignore_patterns("__pycache__"))
        for path, content in case["files"].items():
            (work / path).parent.mkdir(parents=True, exist_ok=True)
            (work / path).write_text(content)
        command = ["claude", "-p", PROMPT + case["request"], "--model", args.model,
                   "--tools", "Read,Glob,Grep", "--safe-mode", "--restricted", "--strict-mcp-config",
                   "--no-session-persistence", "--max-budget-usd", str(RUN_CAP),
                   "--output-format", "stream-json", "--verbose"]
        if not args.no_isolation:
            command = [str(EVALS / "isolate.sh"), str(work), str(sessions)] + command
        run = subprocess.run(command, cwd=work, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    text, cost, outside = read_stream(run.stdout)
    spend.record(f"routing {name}", cost, RUN_CAP)
    (args.out / f"{name.replace('#', '-')}.jsonl").write_text(run.stdout + run.stderr)
    if hit_limit(run.stdout):
        return case, name, None, cost
    reasons = [f"session looked outside its folder: {outside}"] if outside else []
    return case, name, reasons + grade(case, stand_ins, text), cost


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--spend-log", required=True)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--cap", type=float, default=10.0)
    parser.add_argument("--runs", type=int, default=1)
    parser.add_argument("--only", nargs="*")
    parser.add_argument("--model", default="sonnet")
    parser.add_argument("--jobs", type=int, default=5)
    parser.add_argument("--no-isolation", action="store_true")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)

    data = json.loads((EVALS / "routing_cases.json").read_text())
    cases = [c for c in data["cases"] if not args.only or c["id"] in args.only]
    spend = Spend(args.spend_log, args.cap)
    with ThreadPoolExecutor(args.jobs) as pool:
        jobs = [pool.submit(run_case, case, n + 1, data["stand_ins"], args, spend)
                for case in cases for n in range(args.runs)]
        results = [job.result() for job in jobs]

    summary = {}
    for case, name, reasons, cost in results:
        word = "NOT RUN (cap or usage limit)" if reasons is None else "FAIL" if reasons else "PASS"
        detail = "" if not reasons else "held out, details not shown" if case["held_out"] else "; ".join(reasons)
        print(f"{word:5} {name:22} ${cost:.3f}  {'[held out] ' if case['held_out'] else ''}{detail}")
        summary.setdefault((case["held_out"], case["id"]), []).append(reasons == [])
    for held_out, label in ((False, "Tuned cases"), (True, "Held-out cases")):
        group = [passes for (held, _), passes in summary.items() if held == held_out]
        if group:
            print(f"{label}: {sum(all(p) for p in group)}/{len(group)} passed every run "
                  f"({sum(map(sum, group))}/{sum(map(len, group))} runs)")
    print(f"Spent so far: ${spend.total():.2f} of ${args.cap:.2f}")
    return 0 if all(all(p) for p in summary.values()) else 1


if __name__ == "__main__":
    sys.exit(main())
