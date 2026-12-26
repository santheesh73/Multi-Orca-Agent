# Contributing

Read [docs/SPEC.md](docs/SPEC.md) first. It holds the design rules and the milestones.

## Change the skill

1. Branch from `main`.
2. Keep instructions short and specific. If an agent would do the right thing without a
   sentence, leave it out.
3. Describe features, not products: "if you can start a subagent", never a tool's name.
4. Role files keep their eight sections and 5 to 8 steps. References do not link to each
   other.
5. Update the plugin, which is generated from the skill, and run the free checks:

   ```bash
   python3 tools/build_adapters.py && python3 tools/check_repo.py && python3 -m unittest discover -s evals
   ```

6. If users should get the change, raise `version` in `SKILL.md`: the plugin is updated only when
   its version changes.
7. If you changed routing, a gate or a role, run the matching test in
   [TESTING.md](TESTING.md) and put the output in your pull request, failures included.

## Change the examples

They are real results. Do not improve them by hand. Replace one with a newer run, and check it
for names, keys and paths first.

## Change the tests

- If a test fails, fix the skill, not the test. Change an expected answer only when it
  contradicts the spec, and say so in the pull request.
- Never copy an eval request into the skill. `check_repo.py` looks for this.
- Cases marked `held_out` are there to catch over-fitting. Do not read their transcripts
  to tune the skill.
- Never commit anything that looks like a real key.

By contributing you agree that your work is licensed under [Apache-2.0](LICENSE).
