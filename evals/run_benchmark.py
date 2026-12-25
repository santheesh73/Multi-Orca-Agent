#!/usr/bin/env python3
"""Compare the skill with using no skill, on small tasks with hidden checks.

  python3 evals/run_benchmark.py --spend-log FILE --out FOLDER [--runs 2] [--cap 10]
                                 [--tasks reminders ...] [--arms none skill] [--jobs 2]
  python3 evals/run_benchmark.py --report FOLDER

Both arms get the same model, tools, request and approvals. The only difference is the skill
and one sentence that asks for it. The checks are in fixtures/benchmark/<task>/check.mjs,
which no session can see. "asked" checks are in the request. "expected" checks are things a
user would be right to complain about.

Starts real agent sessions with the `claude` command, which use your plan or credits. Needs
Linux and root, see isolate.sh. Results go to FOLDER/results.jsonl, one line per run.
"""
import argparse
import json
import shutil
import subprocess
import sys
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import scenario
from run_routing import hit_limit, read_stream
from run_scenario import APPROVE, USE
from spend import Spend

EVALS = Path(__file__).resolve().parent
TASKS = EVALS / "fixtures" / "benchmark"
TOOLS = "Read,Write,Edit,Glob,Grep,Bash,Agent"
ARMS = {"none": "", "skill": USE}
MAX_TURNS = 5


def make(task, arm, work):
    shutil.copytree(TASKS / task / "base", work)
    for command in (["init", "-q", "-b", "main"], ["add", "-A"],
                    ["-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false",
                     "commit", "-qm", "Start"]):
        subprocess.run(["git", *command], cwd=work, check=True, capture_output=True)
    (work / ".git" / "info" / "exclude").write_text(".agents/\n")
    if arm == "skill":
        shutil.copytree(scenario.SKILL, work / ".agents" / "skills" / scenario.SKILL.name,
                        ignore=shutil.ignore_patterns("__pycache__"))


def finished(work):
    """Files were changed, and the team, if there is one, says it is done. The same rule for both arms."""
    changed = scenario.run(work, "git", "status", "--short", "--", ".", ":(exclude).team").stdout.strip()
    state = scenario.read_state(work)
    return bool(changed) and (not state or state.get("phase") == "done")


def run_one(task, arm, number, args, spend):
    name = f"{task}-{arm}-{number}"
    work, sessions, session = args.out / name, args.out / f"{name}-sessions", str(uuid.uuid4())
    make(task, arm, work)
    sessions.mkdir()
    prompt, cost, seconds, turns = ARMS[arm] + (TASKS / task / "prompt.txt").read_text().strip(), 0.0, 0.0, 0
    while turns < MAX_TURNS and not finished(work):
        if not spend.reserve(args.turn_cap):
            return print(f"{name}: not run, the next turn could pass the spend cap")
        turns, began = turns + 1, time.time()
        run = subprocess.run(
            [str(EVALS / "isolate.sh"), str(work), str(sessions), "claude", "-p", prompt, "--model", args.model,
             "--session-id" if turns == 1 else "--resume", session, "--safe-mode", "--strict-mcp-config",
             "--permission-mode", "acceptEdits", "--tools", TOOLS, "--allowed-tools", TOOLS,
             "--max-budget-usd", str(round(cost + args.turn_cap, 2)), "--output-format", "stream-json", "--verbose"],
            capture_output=True, text=True, stdin=subprocess.DEVNULL)
        (args.out / f"{name}-turn-{turns}.jsonl").write_text(run.stdout + run.stderr)
        seconds += time.time() - began
        total = read_stream(run.stdout)[1] or cost  # A resumed session reports its cost since the first turn.
        spend.record(f"{name} turn {turns}", total - cost, args.turn_cap)
        cost, prompt = total, APPROVE
        if hit_limit(run.stdout) or not total:
            return print(f"{name}: NOT VALID, a usage limit or an error ended the session. Run it again later.")
    result = {"task": task, "arm": arm, "run": number, "finished": finished(work), "turns": turns,
              "usd": round(cost, 3), "minutes": round(seconds / 60, 1),
              "own_tests_pass": scenario.run(work, "node", "--test").returncode == 0,
              "checks": [[check, passed] for check, passed, _ in scenario.hidden_checks(f"benchmark/{task}", work)]}
    with (args.out / "results.jsonl").open("a") as log:
        log.write(json.dumps(result) + "\n")
    print(f"{name}: {sum(p for _, p in result['checks'])}/{len(result['checks'])}, ${cost:.2f}, "
          f"{result['minutes']} min", flush=True)


def share(results, kind):
    checks = [passed for r in results for name, passed in r["checks"] if name.startswith(kind)]
    return f"{sum(checks)}/{len(checks)}"


def report(results):
    """The tables for RESULTS.md, and every check that failed."""
    lines = ["| Task | Arm | Runs | Asked | Expected | Cost per run | Minutes per run |", "|---|---|---|---|---|---|---|"]
    for task in sorted({r["task"] for r in results}) + ["all"]:
        for arm in ARMS:
            some = [r for r in results if r["arm"] == arm and task in (r["task"], "all")]
            if some:
                usd, minutes = (sum(r[key] for r in some) / len(some) for key in ("usd", "minutes"))
                lines.append(f"| {task} | {arm} | {len(some)} | {share(some, 'asked')} | {share(some, 'expected')} "
                             f"| ${usd:.2f} | {minutes:.1f} |")
    lines.append("")
    for r in results:
        failed = [name for name, passed in r["checks"] if not passed]
        failed += [] if r["own_tests_pass"] else ["the project's own tests fail"]
        failed += [] if r["finished"] else ["did not finish"]
        lines += [f"- {r['task']}, {r['arm']}, run {r['run']}: {name}" for name in failed]
    return "\n".join(lines)


def read_results(folder):
    path = folder / "results.jsonl"
    return [json.loads(line) for line in path.read_text().splitlines()] if path.is_file() else []


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--report", type=Path)
    parser.add_argument("--out", type=Path)
    parser.add_argument("--spend-log")
    parser.add_argument("--cap", type=float, default=10.0)
    parser.add_argument("--turn-cap", type=float, default=4.0)  # The agent can see it. A low one makes it skip roles.
    parser.add_argument("--model", default="sonnet")
    parser.add_argument("--runs", type=int, default=2)
    parser.add_argument("--jobs", type=int, default=2)
    parser.add_argument("--arms", nargs="+", choices=ARMS, default=list(ARMS))
    parser.add_argument("--tasks", nargs="+", default=sorted(p.name for p in TASKS.iterdir() if p.is_dir()))
    args = parser.parse_args()
    if args.report:
        return print(report(read_results(args.report)))
    if not args.out or not args.spend_log:
        parser.error("--out and --spend-log are needed")
    args.out.mkdir(parents=True, exist_ok=True)
    spend = Spend(args.spend_log, args.cap)
    with ThreadPoolExecutor(args.jobs) as pool:
        # The arms take turns, so that a slow hour hits both.
        jobs = [pool.submit(run_one, task, arm, n + 1, args, spend)
                for n in range(args.runs) for task in args.tasks for arm in args.arms]
        for job in jobs:
            job.result()
    print(f"Spent so far: ${spend.total():.2f} of ${args.cap:.2f}")
    print(report(read_results(args.out)))


if __name__ == "__main__":
    sys.exit(main())
