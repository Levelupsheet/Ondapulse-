#!/usr/bin/env bash
set -Eeuo pipefail

[[ $# == 1 ]] || { printf '%s\n' 'Usage: bash deploy/ec2/package.sh /path/to/ondapulse-ec2.tar.gz' >&2; exit 1; }
destination=$(realpath -m -- "$1")
source_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)
commit=$(git -C "$source_dir" rev-parse HEAD)
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
git -C "$source_dir" archive "$commit" README.md package.json package-lock.json src scripts server deploy |
  tar -xf - -C "$scratch"
node "$scratch/scripts/build.mjs"
printf '%s\n' "$commit" > "$scratch/RELEASE"
tar -czf "$destination" -C "$scratch" .
printf 'Packaged %s at %s\n' "$commit" "$destination"
