#!/bin/sh
# Copy the current code to an environment on this machine. Usage: ./deploy.sh staging|live
set -eu
cd "$(dirname "$0")"
case "${1:-}" in staging | live) ;; *) echo "Usage: $0 staging|live" >&2; exit 2 ;; esac
version=$(node -p 'JSON.parse(require("fs").readFileSync("package.json")).version')
target="envs/$1/releases/$version"
rm -rf "$target"
mkdir -p "$target"
cp -R package.json src "$target/"
echo "$version" > "envs/$1/current"
echo "$1 is now $version"
