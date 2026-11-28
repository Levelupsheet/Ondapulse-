#!/usr/bin/env bash
set -Eeuo pipefail

app_root=/var/www/ondapulse
[[ "$EUID" == 0 && $# == 1 && "$1" =~ ^[a-f0-9]{40}$ ]] || {
  printf '%s\n' 'Usage: sudo bash deploy/ec2/rollback.sh <release commit SHA>' >&2
  exit 1
}
target="$app_root/releases/$1"
[[ -d "$target" && ! -L "$target" && -f "$target/server/service.js" && -f "$target/dist/index.html" ]]
exec 9>"$app_root/.deploy.lock"
flock -n 9
previous=$(readlink "$app_root/current")
[[ "$previous" == "$app_root/releases/"* && -d "$previous" ]]
pending=$(mktemp -d "$app_root/.rollback.XXXXXX")
trap 'rm -rf -- "$pending"' EXIT

switch_release() {
  ln -s -- "$1" "$pending/current" &&
    mv -Tf -- "$pending/current" "$app_root/current"
}

healthy() {
  for _ in {1..20}; do
    if systemctl is-active --quiet ondapulse.service &&
       curl -fsS --max-time 2 http://127.0.0.1:3197/api/health | grep -Fq '"database":true'; then
      return 0
    fi
    sleep 1
  done
  return 1
}

switch_release "$target"
if systemctl restart ondapulse.service && healthy; then
  printf 'Restored OndaPulse release %s\n' "$1"
else
  switch_release "$previous"
  systemctl restart ondapulse.service
  healthy
  printf '%s\n' 'Requested rollback failed its health check. Restored the starting release.' >&2
  exit 1
fi
