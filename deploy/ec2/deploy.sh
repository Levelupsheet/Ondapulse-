#!/usr/bin/env bash
set -Eeuo pipefail

fail() {
  printf '%s\n' "$*" >&2
  exit 1
}

[[ "$EUID" == 0 ]] || fail 'Run this installer from the release directory with sudo.'
[[ "$#" == 0 ]] || fail 'Usage: sudo bash deploy/ec2/deploy.sh'

source_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)
deploy_dir="$source_dir/deploy/ec2"
app_root=/var/www/ondapulse
env_file=/etc/ondapulse/ondapulse.env
node_bin=${ONDAPULSE_NODE_BIN:-/usr/bin/node}
npm_bin=${ONDAPULSE_NPM_BIN:-/usr/bin/npm}

for executable in "$node_bin" "$npm_bin"; do
  [[ "$executable" =~ ^/[a-zA-Z0-9/_.-]+$ && -x "$executable" ]] ||
    fail 'Install system-wide Node.js 24 and npm or set absolute ONDAPULSE_NODE_BIN and ONDAPULSE_NPM_BIN paths.'
done
[[ $("$node_bin" -p 'process.versions.node.split(".")[0]') == 24 ]] || fail 'OndaPulse requires Node.js 24.'
export PATH="$(dirname -- "$node_bin"):$(dirname -- "$npm_bin"):$PATH"

if [[ ! -e "$env_file" ]]; then
  install -d -m 0700 /etc/ondapulse
  (umask 077; set -o noclobber; cat "$deploy_dir/ondapulse.env.example" > "$env_file")
  fail "Created $env_file. Set the OndaPulse database and provider settings, then rerun this installer."
fi
[[ -f "$env_file" && ! -L "$env_file" && $(stat -c '%u:%a' "$env_file") == 0:600 ]] ||
  fail "Set $env_file ownership to root and permissions to 0600."

if [[ -f "$source_dir/RELEASE" ]]; then
  read -r release_id < "$source_dir/RELEASE"
else
  release_id=$(git -C "$source_dir" rev-parse HEAD)
  [[ -z $(git -C "$source_dir" status --porcelain) ]] || fail 'Deploy from a clean Git checkout or the packaged release.'
fi
[[ "$release_id" =~ ^[[:xdigit:]]{40}$ ]] || fail 'Invalid release commit.'

install -d -m 0755 "$app_root" "$app_root/releases"
exec 9>"$app_root/.deploy.lock"
flock -n 9 || fail 'Another OndaPulse deployment is active.'

getent passwd ondapulse >/dev/null || useradd --system --user-group --home-dir "$app_root" --shell /usr/sbin/nologin ondapulse
getent group ondapulse >/dev/null || fail 'The ondapulse service group is missing.'

release="$app_root/releases/$release_id"
previous=$(readlink "$app_root/current" || true)
stage=
pending_link=
activated=0
cleanup() {
  local status=$?
  trap - EXIT
  [[ -z "$stage" ]] || rm -rf -- "$stage"
  [[ -z "$pending_link" ]] || rm -rf -- "$pending_link"
  if ((status != 0 && activated)); then
    if [[ -n "$previous" ]]; then
      switch_release "$previous" && systemctl restart ondapulse.service ||
        printf '%s\n' 'OndaPulse rollback needs operator attention.' >&2
    else
      rm -f -- "$app_root/current"
      systemctl stop ondapulse.service || true
    fi
  fi
  exit "$status"
}
switch_release() {
  pending_link=$(mktemp -d "$app_root/.link.XXXXXX")
  ln -s -- "$1" "$pending_link/current" || return 1
  mv -Tf -- "$pending_link/current" "$app_root/current" || return 1
  rmdir -- "$pending_link"
  pending_link=
}
trap cleanup EXIT

if [[ ! -d "$release" ]]; then
  stage=$(mktemp -d "$app_root/releases/.staging.XXXXXX")
  if [[ ! -f "$source_dir/RELEASE" ]]; then
    "$node_bin" "$source_dir/scripts/build.mjs"
  fi
  cp -R -- "$source_dir/dist" "$source_dir/server" "$source_dir/deploy" "$source_dir/package.json" "$source_dir/package-lock.json" "$stage/"
  chown -R ondapulse:ondapulse "$stage"
  (
    cd "$stage"
    runuser -u ondapulse -- env npm_config_cache="$stage/.npm-cache" "$npm_bin" ci --omit=dev --ignore-scripts --no-audit --no-fund
  )
  rm -rf -- "$stage/.npm-cache"
  chown -R root:root "$stage"
  chmod 0755 "$stage"
  mv -T -- "$stage" "$release"
  stage=
fi

for unit in ondapulse.service ondapulse-job@.service; do
  sed "s|@NODE@|$node_bin|g" "$deploy_dir/$unit" > "/etc/systemd/system/$unit"
  chmod 0644 "/etc/systemd/system/$unit"
done
for timer in ondapulse-full.timer ondapulse-intraday.timer ondapulse-crypto.timer; do
  install -m 0644 "$deploy_dir/$timer" "/etc/systemd/system/$timer"
done
systemctl daemon-reload

switch_release "$release"
activated=1
systemctl start ondapulse-job@migrate.service
systemctl restart ondapulse.service

ready=0
for attempt in {1..20}; do
  if systemctl is-active --quiet ondapulse.service && curl -fsS --max-time 2 http://127.0.0.1:3197/api/health | grep -Fq '"database":true'; then
    ready=1
    break
  fi
  sleep 1
done
((ready)) || fail 'OndaPulse did not pass its database health check. Inspect journalctl -u ondapulse.service.'
systemctl enable ondapulse.service
activated=0
printf 'OndaPulse release %s is listening at http://127.0.0.1:3197\n' "$release_id"
