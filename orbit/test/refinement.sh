#!/usr/bin/env bash
# Usage from the web checkout after installing orbit dependencies and Python Playwright:
# bash orbit/test/refinement.sh /absolute/path/to/SheeT [boss|gap|auto|watch|resume|mission|eighth|choice|recovery|all]
set -euo pipefail
tests="$(cd "$(dirname "$0")" && pwd)"
origin="$(cd "$1" && pwd)"
work="$(mktemp -d)"
echo "Diagnostic output in $work"
cd "$work"
mkdir flight
git -C "$origin" archive HEAD src public tests ':(top,glob)*.js' ':(top,glob)*.json' style.css SheeTyGame.html | tar -xf - -C flight
cmp flight/src/abyss-simulation.js "$tests/../../server/abyss-simulation.js"
(cd "$tests/.." && npm run build && npx --no-install vite build --mode test --outDir dist-test)
export VITE_ABYSS_HULL_V4=1 VITE_ABYSS_RETURN_V4=1 SHEETY_ORBIT_DIST="$tests/../dist-test" VITE_ABYSS_ENCOUNTERS=1 VITE_ABYSS_PLANET=1
(cd flight && npm ci --ignore-scripts --no-fund --no-audit && npm run build)
(cd flight && exec node server.js) >server.log 2>&1 & server=$!
relay=
cleanup(){
 if [[ -n $relay ]]; then kill "$relay" 2>/dev/null || true; fi
 kill "$server" 2>/dev/null || true
}
trap cleanup EXIT
for name in boss gap auto watch resume mission eighth choice recovery; do
 if [[ ${2:-all} != all && ${2:-all} != "$name" ]]; then continue; fi
 echo "Running $name"
 export QA_OUT="$work/$name"
 export QA_BOSS=0 QA_DEATH=0 QA_AUTO=0 QA_CANCEL=0 QA_GAP=0 QA_WATCH_TOUCH=0
 script=pilots
 case "$name" in
   boss) QA_BOSS=1;;
   gap) QA_GAP=1;;
   auto) QA_AUTO=1; QA_CANCEL=1; QA_DEATH=1;;
   watch) QA_WATCH_TOUCH=1; QA_DEATH=1;;
   resume) script=rejoin;;
   mission|eighth|choice|recovery)
    extra=()
    if [[ $name == eighth ]]; then extra+=(--mission --stage 8)
    elif [[ $name != choice ]]; then extra+=("--$name"); fi
    python3 -u "$tests/approach.py" flight --out "$QA_OUT" "${extra[@]}"
    continue;;
 esac
 # The 3D wing scenarios exercise automatic consent. Manual consent and
 # cancellation remain covered by the regular matrix.
 if [[ ${QA_3D:-0} == 1 && ( $name == gap || $name == boss ) ]]; then QA_AUTO=1; fi
 node "$tests/pilot-host.mjs" flight >"$name-host.log" 2>&1 & relay=$!
 for i in {1..80}; do
   if grep -q ^ready "$name-host.log"; then break; fi
   sleep .25
 done
 grep -q ^ready "$name-host.log" || { cat "$name-host.log"; exit 1; }
 python3 -u "$tests/$script.py" | tee "$name.log"
 kill "$relay"; wait "$relay" || true; relay=
done
