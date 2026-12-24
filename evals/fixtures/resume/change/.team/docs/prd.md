# wordfreq options: requirements

## Problem
People who use wordfreq in scripts cut its output by hand and parse text lines.

## Scope
- In: `--top N`, `--json`
- Not now: CSV output, reading from standard input

## Acceptance criteria
- AC1: Given a file, when run with `--top 2`, then only the 2 most frequent words are
  printed.
- AC2: Given a file, when run with `--json`, then the output is one JSON array of
  `{"word": string, "count": number}`, in the normal order.
- AC3: Given both options, then the JSON array has at most N items.
- AC4: Given `--top` with anything but a whole number of 1 or more, then nothing is
  printed to standard output, a message goes to standard error, and the exit code is 2.

## Triggers
none

## Assumptions and open questions
- Assumed: an empty file with `--json` prints `[]`.
