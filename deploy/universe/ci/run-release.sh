#!/usr/bin/env bash
set -euo pipefail

# Run from the fixed SSM document. The operator owns this file and its config.
[[ $EUID == 0 && $# == 1 && $1 =~ ^[0-9a-f]{40}$ ]] || exit 2
expected_commit=$1
source /etc/sheety-ci.conf
[[ ${DEPLOY_USER:?} != root && ${DEPLOY_CHECKOUT:?} == /* ]] || exit 2
exec /usr/sbin/runuser -u "$DEPLOY_USER" -- /bin/bash -s -- "$DEPLOY_CHECKOUT" "$expected_commit" "$DEPLOY_NODE_DIR" <<'DEPLOY'
set -euo pipefail
cd "$1"
expected_commit=$2
export PATH="$3:$PATH"
exec 9>.git/sheety-ci.lock
flock -n 9
[[ $(git branch --show-current) == main && -z $(git status --porcelain) ]]
case "$(git remote get-url origin)" in
  https://github.com/Levelupsheet/Ondapulse-.git|https://github.com/Levelupsheet/Ondapulse-|git@github.com:Levelupsheet/Ondapulse-.git) ;;
  *) echo 'Unexpected deployment remote' >&2; exit 2 ;;
esac
git fetch origin refs/heads/main
[[ $(git rev-parse FETCH_HEAD) == "$expected_commit" ]] || {
  echo 'The tested commit is no longer the tip of main. Deploy the current main run.' >&2
  exit 1
}
git merge --ff-only "$expected_commit"
python3 - <<'VERIFY'
import json
from pathlib import Path
config=json.loads(Path('/opt/sheety-universe/production/config/deployment.json').read_text())
assert set(config.get('multiplayer_services', [])) == {'nexus','quantum'}, 'Provision both room services before enabling CI deploys'
assert config.get('verify_flight_pair') is True, 'Enable Abyss verification'
assert config.get('public_routing_verified') is True, 'Enable production HTTPS verification'
VERIFY
command -v node >/dev/null
export SHEETY_SKIP_SELF_UPDATE=1
./deploy-all.sh --production --all --approve-production
DEPLOY
