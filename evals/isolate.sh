#!/bin/sh
# Run a command where this repo cannot be seen, so a test session cannot read the
# evals, the spec or the expected answers. Linux only, needs root for the mounts.
#
#   isolate.sh <work-folder> <session-folder> <command> [args...]
#
# The command starts in /mnt/work, which is the work folder. Session transcripts go to
# the session folder, and all other transcripts are hidden. Set ISOLATE_HIDE to hide
# more folders (separated by ":"). The command sees only its own processes, and has its
# own /tmp, kept in <session-folder>-tmp so that the next turn finds it again. So it cannot
# stop a program or delete a temporary file outside this test.
set -eu
ISOLATE_WORK=$(realpath "$1") ISOLATE_SESSIONS=$(realpath "$2")
ISOLATE_REPO=$(realpath "$(dirname "$0")/..")
ISOLATE_TMP="$ISOLATE_SESSIONS-tmp"
mkdir -p "$ISOLATE_TMP"
export ISOLATE_TMP ISOLATE_WORK ISOLATE_SESSIONS ISOLATE_REPO ISOLATE_HIDE="${ISOLATE_HIDE:-}"
shift 2
# These two point a nested agent session at the folders of the outer one.
unset CLAUDE_ADDITIONAL_DIRECTORIES CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD
exec unshare --mount --pid --fork --kill-child --mount-proc sh -c '
  set -eu
  mount -t tmpfs none /mnt
  mkdir /mnt/work
  mount --bind "$ISOLATE_WORK" /mnt/work
  mkdir -p "$HOME/.claude/projects"
  mount --bind "$ISOLATE_SESSIONS" "$HOME/.claude/projects"
  mount --bind "$ISOLATE_TMP" /tmp
  cd /mnt/work
  IFS=:
  for folder in $ISOLATE_REPO $ISOLATE_HIDE; do
    if [ -e "$folder" ]; then mount -t tmpfs none "$folder"; fi  # Gone already if it was in /tmp.
  done
  unset IFS ISOLATE_TMP ISOLATE_WORK ISOLATE_SESSIONS ISOLATE_REPO ISOLATE_HIDE
  exec "$@"
' sh "$@"
