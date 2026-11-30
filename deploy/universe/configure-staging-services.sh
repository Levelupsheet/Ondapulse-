#!/usr/bin/env bash
# Privileged one-time install from a reviewed checkout. Never touches an existing unit.
set -euo pipefail
[[ $(id -u) = 0 && $# -gt 0 ]] || { echo 'Usage as root: configure-staging-services.sh portal [onda cheat abyss]'; exit 2; }
: "${UNIVERSE_ROOT:?Set the staging release root}"
: "${SERVICE_NODE:?Set an absolute system Node executable accessible to service accounts}"
[[ $SERVICE_NODE = /* && -x $SERVICE_NODE && -d "$UNIVERSE_ROOT/staging/config" ]]
for cmd in useradd install systemctl setfacl; do command -v "$cmd" >/dev/null; done
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
python3 "$(dirname "$0")/render-host.py" staging "$tmp/out"
units=()
for app in "$@"; do
  [[ $app =~ ^(portal|onda|cheat|abyss)$ ]] || exit 2
  units+=("sheety-staging-$app.service")
  if [[ $app == onda ]]; then
    for job in full intraday crypto; do units+=("sheety-staging-scan-$job.service" "sheety-staging-scan-$job.timer"); done
  fi
done
for name in "${units[@]}"; do
  [[ ! -e /etc/systemd/system/$name && ! -L /etc/systemd/system/$name ]]
  [[ $(systemctl show -p LoadState --value "$name") == not-found ]] || { echo "$name exists"; exit 1; }
done
for app in "$@"; do
  account=sheety-staging-$app
  if ! id "$account" >/dev/null 2>&1; then
    useradd --system --no-create-home --home-dir /nonexistent --shell "$(command -v nologin)" "$account"
  fi
  [[ $(id -u "$account") != 0 ]]
  runuser -u "$account" -- "$SERVICE_NODE" --version >/dev/null
done
for name in "${units[@]}"; do install -m 0644 "$tmp/out/$name" "/etc/systemd/system/$name"; done
systemctl daemon-reload
echo 'Installed isolated staging units. Review and enable the approved services and timers after validation.'
