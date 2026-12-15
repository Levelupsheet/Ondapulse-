#!/usr/bin/env bash
# Pass the packaged abyss directory, containing server.js, sheet-auth.js and dist-guest.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
game="$(cd "$1" && pwd)"
export QA_OUT="${QA_OUT:-$(mktemp -d)}"
mkdir -p "$QA_OUT"
echo "Broker and browser evidence at $QA_OUT"
(cd "$game" && PORT=4283 exec node server.js) >"$QA_OUT/flight.log" 2>&1 & server=$!
node "$here/broker-pair.mjs" "$game" >"$QA_OUT/broker.log" 2>&1 & broker=$!
trap 'kill "$server" "$broker" 2>/dev/null || true' EXIT
for i in {1..160}; do
 if grep -q '^ready' "$QA_OUT/broker.log"; then break; fi
 sleep .25
done
grep -q '^ready' "$QA_OUT/broker.log" || { cat "$QA_OUT/broker.log"; exit 1; }
python3 -u "$here/broker-pair.py"
