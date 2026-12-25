# Security

## Report a problem

Please do not open a public issue for a security problem. Use **Security → Report a
vulnerability** on this repo's GitHub page. Say which file is affected and what could
happen. Only the latest version gets fixes.

## What this skill can and cannot do

- It is a set of written instructions, plus one optional Python script that reads
  `.team/` and changes nothing. It makes no network calls and collects nothing.
- Your coding agent does the work, with whatever access you gave it. Written rules
  such as "ask before deploying" guide the agent. They cannot stop it. Use your tool's
  permission settings, branch protection and CI checks for that.
- `.team/` holds plans and decisions in plain text. The skill tells the agent to keep
  secrets out of it, but check before you publish.
- The security role is a first look, not an audit.

## Good to know when reading this repo

`evals/fixtures/` and `examples/release` contain bugs on purpose or known ones, so do not use
that code. The fake key for the `secret` test is
random and made when the test starts, so any real-looking key in this repo is a mistake: please
report it.
