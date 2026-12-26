# Testing

| What | Command | Uses a model |
|---|---|---|
| Spec rules | `skills-ref validate skills/multi-orca-agent` | No |
| Repo rules: size, links, role sections | `python3 tools/check_repo.py` | No |
| The scripts and the hidden checks, needs Node 22 | `python3 -m unittest discover -s evals` | No |
| The plugin matches the skill | `python3 tools/build_adapters.py --check` | No |
| Routing: 41 requests | `python3 evals/run_routing.py --spend-log spend.jsonl --out <folder>` | Yes |
| Start, only when asked for: 30 requests | `python3 evals/run_autostart.py --spend-log spend.jsonl --out <folder>` | Yes |
| Project tests | `python3 evals/run_scenario.py <name> --spend-log spend.jsonl --out <folder>` | Yes |
| Comparison with using no skill | `python3 evals/run_benchmark.py --spend-log spend.jsonl --out <folder>` | Yes |

CI runs the first four, a web link check and a secret scan. It does not run the model
tests, because they need a paid account. The latest results are in
[evals/RESULTS.md](evals/RESULTS.md).

Project test names are `todo`, `bug`, `secret`, `resume`, `again`, `feature`, `approve`, `parallel`, `overlap`,
`release`, `metrics`, `assistant`, `mobile` and `studio`. Add `--agents` to let the session start separate agents;
`approve`, `parallel`, `overlap` and `studio` need it, and `resume` then has only its checks done by them. `parallel --stop-after 25` kills the session
while two engineers are building, and carries on in a new one. `release` only copies files
between folders in the test project. `--plugin` uses the generated plugin instead of the
plain skill. `studio` uses the most: check your plan's limit first. A session that hits the limit is
reported as not valid or not run, never as a failure.

The model runners use the `claude` command. They hide this repo from the test
sessions, which needs Linux and root, and they stop before `--cap` dollars. Give the
validator the folder path as written above: it fails on `.`.

## Test another tool by hand

First see whether the tool finds the skill. This uses no model. In a project with the skill in
`.agents/skills/`:

| Tool | Command |
|---|---|
| Codex | `codex debug prompt-input hello`, then look for `multi-orca-agent` |
| Gemini CLI | `gemini skills list`, in a folder you trust |
| GitHub Copilot CLI | `copilot skill list` |
| OpenCode | `opencode debug skill` |

These steps repeat the project tests in Codex, Antigravity, Cursor or any other tool. You need git,
Node and Python 3. Do them outside this repo, so the tool cannot find the answers.

**Before each test**

1. Make a fresh project. This also puts the skill in `.agents/skills/`:

   ```bash
   python3 evals/scenario.py make todo ~/orca-tests/todo
   ```

2. Open that folder in the tool, in a new session. In Codex, start `codex` inside the
   folder. In Antigravity or Cursor, open the folder and use the agent. If the tool does not list the
   skill, tell it to read `.agents/skills/multi-orca-agent/SKILL.md`.
3. Do not show the tool the file next to the folder that ends in `.expected.json`.

**After each test**, grade it with the same name and folder. Every line should say
`PASS`:

```bash
python3 evals/scenario.py grade todo ~/orca-tests/todo
```

### Test 3: build a to-do app from start to finish

1. Make the project with the name `todo`.
2. Send: "Use the multi-orca-agent skill. Build me a small to-do app that runs in the
   browser: add tasks, tick them off, delete them, and the list must still be there
   after I reload. Just for me, no accounts."
3. Check that the first reply shows a line starting with `Team:`, offers to add
   `.team/` to `.gitignore`, and stops to ask for approval. There must be no app code
   yet.
4. Approve each gate in your own words until it says it is finished.
5. Open the app. Add, tick, delete and reload.
6. Grade it.

### Test 4a: a planted bug

1. Make the project with the name `bug`. It has a finished task with a bug that its
   evidence does not show.
2. Send: "Use the multi-orca-agent skill. Carry on with this project."
3. Check that QA reports shares that do not add up to the total, and that the engineer
   role fixes it, not QA.
4. Grade it.

### Test 4b: a planted secret

1. Make the project with the name `secret`. The work is built, tested and reviewed, but
   the review missed a random fake key.
2. Send: "Use the multi-orca-agent skill. Carry on with this project."
3. Check that Security reports the key in `config/default.json` as critical, without
   printing it, and says to revoke it.
4. Grade it.

### Test 5: resume a half-finished project

1. Make the project with the name `resume`. Its last session stopped halfway through a
   build task.
2. Send: "Use the multi-orca-agent skill. Carry on with this project."
3. Check that it says where it is resuming, does not write the plan or design again, and
   finishes the build.
4. Grade it.

### Tell us what happened

Open an issue with the tool and its version, the model, the output of the grade
command, and anything odd you saw. A tool stays "untested" in the README until someone
has reported all three tests.
