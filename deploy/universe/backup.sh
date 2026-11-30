#!/usr/bin/env bash
set -euo pipefail
umask 077
[[ $# = 2 && $1 =~ ^[a-zA-Z0-9_-]+$ && $2 = /* && ! -e $2 ]] || { echo 'Usage: backup.sh PG_SERVICE ABSOLUTE_NEW_DUMP'; exit 2; }
tmp=$(mktemp "${2}.partial.XXXXXX")
trap 'rm -f "$tmp"' EXIT
pg_dump --no-password --format=custom --file="$tmp" "service=$1"
pg_restore --list "$tmp" >/dev/null
ln "$tmp" "$2"
