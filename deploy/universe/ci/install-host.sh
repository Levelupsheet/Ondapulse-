#!/usr/bin/env bash
set -euo pipefail

[[ $EUID == 0 && $# == 4 ]] || {
  echo 'Usage: sudo install-host.sh DEPLOY_USER CHECKOUT ABSOLUTE_NODE NEXUS_PORT:QUANTUM_PORT' >&2
  exit 2
}
deploy_user=$1
checkout=$(realpath -- "$2")
node=$(realpath -- "$3")
[[ $deploy_user =~ ^[a-z_][a-z_0-9-]*$ && $deploy_user != root ]]
id "$deploy_user" >/dev/null
[[ $checkout =~ ^/[a-zA-Z0-9_./-]+$ && $node =~ ^/[a-zA-Z0-9_./-]+$ && -x $node ]]
[[ $4 =~ ^([1-9][0-9]{3,4}):([1-9][0-9]{3,4})$ ]]
ports=("${BASH_REMATCH[1]}" "${BASH_REMATCH[2]}")
[[ ${ports[0]} != "${ports[1]}" ]]
for port in "${ports[@]}"; do
  [[ $port -le 65535 ]]
done
root=/opt/sheety-universe/production
test -f "$root/config/deployment.json"
for game in nexus quantum; do
  test -f "$root/config/$game.env" || { echo "Create $root/config/$game.env first" >&2; exit 1; }
  [[ $(stat -c '%u:%a' "$root/config/$game.env") == 0:600 ]]
done
source_dir=$(cd "$(dirname "$0")" && pwd)
install -o root -g root -m 0755 "$source_dir/run-release.sh" /usr/local/sbin/sheety-ci-release
config=$(mktemp)
trap 'rm -f -- "$config"' EXIT
printf 'DEPLOY_USER=%s\nDEPLOY_CHECKOUT=%s\nDEPLOY_NODE_DIR=%s\n' "$deploy_user" "$checkout" "$(dirname "$node")" > "$config"
install -o root -g root -m 0600 "$config" /etc/sheety-ci.conf
systemctl_path=$(command -v systemctl)
permissions=()
for i in 0 1; do
  games=(nexus quantum)
  game=${games[i]}
  account=sheety-production-$game
  unit=$account.service
  if ! id "$account" >/dev/null 2>&1; then
    useradd --system --no-create-home --shell /sbin/nologin "$account"
  fi
  (cd / && runuser -u "$account" -- "$node" --version)
  cat > "/etc/systemd/system/$unit" <<UNIT
[Unit]
Description=SheeTy Universe $game multiplayer
After=network.target
ConditionPathExists=$root/current/$game/service.mjs

[Service]
User=$account
WorkingDirectory=$root/current/$game
EnvironmentFile=$root/config/$game.env
Environment=PORT=${ports[i]} NODE_ENV=production
ExecStart=$node service.mjs
Restart=on-failure
RestartSec=3
NoNewPrivileges=true
PrivateTmp=yes
ProtectSystem=strict
ProtectHome=yes
MemoryMax=256M
TasksMax=32

[Install]
WantedBy=multi-user.target
UNIT
  for action in restart stop; do
    permissions+=("$systemctl_path $action $unit")
  done
done
printf '%s ALL=(root) NOPASSWD: %s, %s, %s, %s\n' "$deploy_user" "${permissions[@]}" > "$config"
visudo -cf "$config"
install -o root -g root -m 0440 "$config" /etc/sudoers.d/91-sheety-multiplayer
systemctl daemon-reload
systemctl enable sheety-production-nexus.service sheety-production-quantum.service
