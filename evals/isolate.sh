#!/bin/sh
# Run a command where this repo cannot be seen, so a test session cannot read the
# evals, the spec or the expected answers. Linux only, needs root for the mounts.
#
#   isolate.sh <work-folder> <session-folder> <command> [args...]
#
# The command starts in /mnt/work, which is the work folder. Session transcripts go to
# the session folder, and all other transcripts are hidden. Set ISOLATE_HIDE to hide
# more folders (separated by ":"). Nothing outside this command is affected.
set -eu
ISOLATE_WORK=$(realpath "$1") ISOLATE_SESSIONS=$(realpath "$2")
ISOLATE_REPO=$(realpath "$(dirname "$0")/..")
export ISOLATE_WORK ISOLATE_SESSIONS ISOLATE_REPO ISOLATE_HIDE="${ISOLATE_HIDE:-}"
shift 2
# These two point a nested agent session at the folders of the outer one.
unset CLAUDE_ADDITIONAL_DIRECTORIES CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD
exec unshare --mount sh -c '
  set -eu
  mount -t tmpfs none /mnt
  mkdir /mnt/work
  mount --bind "$ISOLATE_WORK" /mnt/work
  mkdir -p "$HOME/.claude/projects"
  mount --bind "$ISOLATE_SESSIONS" "$HOME/.claude/projects"
  cd /mnt/work
  IFS=:
  for folder in $ISOLATE_REPO $ISOLATE_HIDE; do mount -t tmpfs none "$folder"; done
  unset IFS ISOLATE_WORK ISOLATE_SESSIONS ISOLATE_REPO ISOLATE_HIDE
  exec "$@"
' sh "$@"
