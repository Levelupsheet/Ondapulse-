#!/usr/bin/env bash
# Compare two clean flight checkouts on a single host in sequence. The test-only
# pilot is compiled under a temporary directory. No QA inputs enter a release.
set -euo pipefail
tests="$(cd "$(dirname "$0")" && pwd)"
flight="$(cd "$1" && pwd)"
work="$(mktemp -d)"
echo "Flight samples in $work"
cd "$work"
server=
trap 'if [[ -n $server ]]; then kill "$server" 2>/dev/null || true; fi' EXIT
for ref in "${2:-e2b3307e9d343760f08b62c951ee1875b4219d5b}" "${3:-HEAD}"; do
 rev="$(git -C "$flight" rev-parse "$ref")"
 mkdir "$rev"
 git -C "$flight" archive "$rev" src public ':(top,glob)*.js' ':(top,glob)*.json' style.css SheeTyGame.html | tar -xf - -C "$rev"
 (
  cd "$rev"
  python3 - <<'PY'
from pathlib import Path
# Match the actual rendered silhouette too. The simulation color alone does
# not determine the source art when the hangar is using a randomized roll.
selector=Path('src/shipSelector.js')
roll='const ship=getRandomShip();'
assert roll in selector.read_text()
selector.write_text(selector.read_text().replace(roll,"const ship=ships.find(s=>s.shipNum===2&&s.color==='blue');"))
p=Path('src/local-session.js')
init='const sim=createSimulation(seed,ship.color);'
assert init in p.read_text()
p.write_text(p.read_text().replace(init,"""const sim=window.sim=createSimulation(501,"blue",1,8,1);
 if(location.search.includes('spread'))sim.weapon={kind:'spread',level:3,until:6000};
 window.snap=()=>[sim.tick,sim.enemies.length,sim.stage,sim.status];"""))
PY
  npm ci --ignore-scripts --no-audit --no-fund
  VITE_ABYSS_PLANET=0 VITE_ABYSS_ENCOUNTERS=1 npm run build
 ) > "$rev.log" 2>&1
 (cd "$rev" && exec node server.js) >>"$rev.log" 2>&1 & server=$!
 for i in {1..50}; do if curl -fs http://127.0.0.1:4173/healthz; then break;fi;sleep .2;done
 if [[ ${QA_PROBE:-0} == 1 ]]; then
  python3 -u "$tests/first-use.py" | tee "$rev-probe.txt"
 elif [[ ${QA_PROFILE:-0} == 1 ]]; then
  QA_OUT="$work/$rev-trace" python3 -u "$tests/flight-trace.py" | tee "$rev-profile.txt"
 else
  python3 -u "$tests/flight-pacing.py" "$rev" | tee "$rev.txt"
 fi
 kill "$server"; wait "$server" || true;server=
done
