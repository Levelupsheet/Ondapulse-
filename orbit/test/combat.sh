#!/usr/bin/env bash
# Run only in a private scratch copy of the game with a local QA pilot.
set -eu
tests="$(cd "$(dirname "$0")" && pwd)"
flight="$(cd "$1" && pwd)"
work="$(mktemp -d)"
echo "Combat diagnostics $work"
cd "$work"
mkdir endurance
git -C "$flight" archive HEAD src ':(top,glob)*.js' ':(top,glob)*.json' style.css SheeTyGame.html public ':(exclude)node_modules' ':(exclude)dist*' | tar -xf - -C endurance
(cd endurance && npm ci --ignore-scripts --no-audit --no-fund)
python3 - <<'PY'
from pathlib import Path
p=Path('endurance/src/local-session.js')
assert 'const sim=createSimulation(seed,ship.color);' in p.read_text()
s=p.read_text().replace('const sim=createSimulation(seed,ship.color);',"""const sim=window.sim=createSimulation(123,ship.color,4,18,3);
 window.metrics??={peak:0,bossTicks:0};
 window.snap=()=>[sim.tick,sim.stage,sim.status,sim.encounter.phase,sim.player.hp];
 input=()=>{
   window.metrics.peak=Math.max(window.metrics.peak,sim.enemies.length+sim.enemyBullets.length+sim.bullets.length+sim.shards.length+sim.powerups.length);
   if(sim.boss)window.metrics.bossTicks++;
   const target=sim.boss||sim.enemies.find(e=>e.y<990);
   const x=target?target.x+target.width/2:360+200*Math.sin(sim.tick/45);
   return {dx:0,dy:0,fire:true,target:{x:Math.max(0,Math.min(720,x)),y:1090}};
 };""")
p.write_text(s)
PY
(cd endurance && VITE_ABYSS_ENCOUNTERS=1 npm run build >../endbuild.log 2>&1 && exec node server.js) & srv=$!
trap 'kill "$srv" 2>/dev/null || true' EXIT
for i in {1..120}; do if curl -sf http://127.0.0.1:4173/healthz; then break;fi; sleep .5;done
python3 -u "$tests/combat.py"
