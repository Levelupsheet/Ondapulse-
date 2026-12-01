#!/usr/bin/env bash
# Privileged one-time install from a reviewed checkout. Never touches an existing unit.
set -euo pipefail
[[ $(id -u) = 0 && $# -ge 2 && $1 =~ ^(staging|production)$ ]] || {
  echo 'Usage as root: configure-services.sh staging|production portal [onda cheat abyss]'
  exit 2
}
environment=$1
shift
: "${UNIVERSE_ROOT:?Set the release root}"
: "${SERVICE_NODE:?Set an absolute system Node executable accessible to service accounts}"
[[ $SERVICE_NODE = /* && -x $SERVICE_NODE && -d "$UNIVERSE_ROOT/$environment/config" ]]
for cmd in useradd install systemctl setfacl; do command -v "$cmd" >/dev/null; done
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
python3 "$(dirname "$0")/render-host.py" "$environment" "$tmp/out"
units=()
for app in "$@"; do
  [[ $app =~ ^(portal|onda|cheat|abyss)$ ]] || exit 2
  units+=("sheety-$environment-$app.service")
  if [[ $app == onda ]]; then
    for job in full intraday crypto; do units+=("sheety-$environment-scan-$job.service" "sheety-$environment-scan-$job.timer"); done
  fi
done
for name in "${units[@]}"; do
  [[ ! -e /etc/systemd/system/$name && ! -L /etc/systemd/system/$name ]]
  [[ $(systemctl show -p LoadState --value "$name") == not-found ]] || { echo "$name exists"; exit 1; }
done
for app in "$@"; do
  account=sheety-$environment-$app
  if ! id "$account" >/dev/null 2>&1; then
    useradd --system --no-create-home --home-dir /nonexistent --shell "$(command -v nologin)" "$account"
  fi
  [[ $(id -u "$account") != 0 ]]
  runuser -u "$account" -- "$SERVICE_NODE" --version >/dev/null
done
for name in "${units[@]}"; do install -m 0644 "$tmp/out/$name" "/etc/systemd/system/$name"; done
systemctl daemon-reload
echo "Installed isolated $environment units. Review and enable the approved services and timers after validation."
