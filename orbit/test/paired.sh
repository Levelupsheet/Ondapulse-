#!/usr/bin/env bash
# Supply a clean scratch directory and a checkout of the SheeT repository.
set -eu
tests="$(cd "$(dirname "$0")" && pwd)"
flight="$(cd "$1" && pwd)"
work="$(mktemp -d)"
echo "Pilot diagnostics $work"
cd "$work"
trap 'if [[ -n ${srv:-} ]]; then kill "$srv" "$relay" 2>/dev/null || true; fi' EXIT
for dir in p0 pbase; do
 mkdir -p $dir
 hash=ea968c545d749a4dffde4f5d267ef5afe6ab168f; if test "$dir" = pbase;then hash=a19098e;fi
 git -C "$flight" archive $hash src ':(top,glob)*.js' ':(top,glob)*.json' style.css SheeTyGame.html ':(exclude)node_modules' ':(exclude)dist*' | tar -xf - -C $dir
 git -C "$flight" archive "$hash" public | tar -xf - -C "$dir"
 (cd "$dir" && npm ci --ignore-scripts --no-audit --no-fund && npm run build >../$dir-build.log 2>&1)
 (cd $dir && exec node server.js) >$dir-server.log 2>&1 & srv=$!
 node "$tests/paired.mjs" $dir >$dir-mock.log 2>&1 & relay=$!
 sleep .6
 python3 -u "$tests/paired.py" "$dir" >"$dir-result.log" 2>&1
 cat "$dir-result.log"
 kill "$srv" "$relay"
 srv=
done
