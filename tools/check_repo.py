#!/usr/bin/env python3
"""Check this repo's own rules, which the spec validator does not cover.

Usage: python3 tools/check_repo.py [repo-folder]

Needs only Python 3.8+. Reads files, changes nothing, makes no network calls.
"""
import json
import re
import sys
from pathlib import Path

MAX_LINES = 500
MAX_TOKENS = 5000
CHARS_PER_TOKEN = 3.5  # Low on purpose, so the estimate errs on the high side.
MAX_DESCRIPTION = 1024
COPIED_WORDS = 6  # This many words in a row from an eval request counts as copied.
SECTIONS = ["Mission", "Use when", "Don't use when", "Read first", "Steps",
            "Output", "Done when", "Never do"]
PRODUCT_NAMES = re.compile(r"\b(Claude|Codex|Cursor|Copilot|Gemini|Windsurf)\b", re.I)
SKIP_DIRS = {".git", ".venv", "node_modules"}


def links_in(text):
    """Local link targets, without code blocks, web links and #anchors."""
    text = re.sub(r"```.*?```", "", text, flags=re.S)
    found = re.findall(r"\]\(([^)\s]+)\)", text)
    return [t.split("#")[0] for t in found if not re.match(r"[a-z]+:|#", t)]


def words(text):
    return re.findall(r"[a-z0-9']+", text.lower())


def check_skill_file(skill):
    text = (skill / "SKILL.md").read_text(encoding="utf-8")
    problems = []
    lines, tokens = len(text.splitlines()), round(len(text) / CHARS_PER_TOKEN)
    print(f"SKILL.md: {lines} lines (limit {MAX_LINES}), about {tokens} tokens (limit {MAX_TOKENS})")
    if lines >= MAX_LINES:
        problems.append(f"SKILL.md: {lines} lines, must be under {MAX_LINES}")
    if tokens >= MAX_TOKENS:
        problems.append(f"SKILL.md: about {tokens} tokens, must be under {MAX_TOKENS}")
    description = re.search(r"^description: *(.+)$", text, re.M)
    if not description or len(description.group(1)) > MAX_DESCRIPTION:
        problems.append(f"SKILL.md: description missing or over {MAX_DESCRIPTION} characters")

    # One level deep: SKILL.md links every file, and references link to no other file.
    linked = set(links_in(text))
    for folder in ("references", "assets"):
        for path in sorted((skill / folder).glob("*")):
            name = path.relative_to(skill).as_posix()
            if name not in linked:
                problems.append(f"{name}: not linked from SKILL.md")
            if folder == "references" and links_in(path.read_text(encoding="utf-8")):
                problems.append(f"{name}: links to another file, but references must stay one level deep")
    return problems


def check_roles(skill):
    problems, built = [], set()
    for path in sorted((skill / "references").glob("role-*.md")):
        text = path.read_text(encoding="utf-8")
        built.add(path.stem[len("role-"):])
        if re.findall(r"^## (.+)$", text, re.M) != SECTIONS:
            problems.append(f"{path.name}: sections must be exactly: {' / '.join(SECTIONS)}")
            continue
        steps = re.search(r"^## Steps$(.*?)^## ", text, re.M | re.S).group(1)
        count = len(re.findall(r"^\d+\. ", steps, re.M))
        if not 5 <= count <= 8:
            problems.append(f"{path.name}: has {count} steps, must have 5 to 8")

    routing = (skill / "references" / "routing.md").read_text(encoding="utf-8")
    table = routing.partition("## 6. Stand-ins")[2]
    stand_ins = dict(re.findall(r"^\| ([a-z-]+) \| ([a-z-]+) \|", table, re.M))
    for role, stand_in in stand_ins.items():
        if role in built:
            problems.append(f"routing.md: {role} has a role file, so remove its stand-in")
        if stand_in not in built:
            problems.append(f"routing.md: stand-in {stand_in} for {role} has no role file")
    if len(built | set(stand_ins)) != 19:
        problems.append(f"routing.md: {len(built | set(stand_ins))} roles have a file or a stand-in, expected 19")
    return problems


def check_no_product_names(skill):
    return [f"{path.relative_to(skill)}: names a product; describe the feature instead"
            for path in sorted(skill.rglob("*"))
            if path.is_file() and path.suffix != ".pyc"
            and PRODUCT_NAMES.search(path.read_text(encoding="utf-8"))]


def check_links(repo):
    problems = []
    for path in sorted(repo.rglob("*.md")):
        if SKIP_DIRS & set(path.relative_to(repo).parts):
            continue
        for target in links_in(path.read_text(encoding="utf-8")):
            if target and not (path.parent / target).exists():
                problems.append(f"{path.relative_to(repo)}: broken link to {target}")
    return problems


def check_no_copied_evals(repo, skill):
    cases = repo / "evals" / "routing_cases.json"
    if not cases.exists():
        return []
    skill_text = {p: " " + " ".join(words(p.read_text(encoding="utf-8"))) + " " for p in skill.rglob("*.md")}
    problems = []
    for case in json.loads(cases.read_text(encoding="utf-8"))["cases"]:
        request = words(case["request"])
        runs = [" ".join(request[i:i + COPIED_WORDS]) for i in range(len(request) - COPIED_WORDS + 1)]
        for path, text in skill_text.items():
            if any(f" {run} " in text for run in runs):
                problems.append(f"{path.relative_to(skill)}: repeats wording from eval '{case['id']}'")
    return problems


def main():
    repo = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent)
    skill = repo / "skills" / "multi-orca-agent"
    problems = (check_skill_file(skill) + check_roles(skill) + check_no_product_names(skill)
                + check_links(repo) + check_no_copied_evals(repo, skill))
    for problem in problems:
        print(f"PROBLEM  {problem}")
    print(f"{len(problems)} problem(s) found" if problems else "OK: all repo checks passed")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
