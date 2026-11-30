#!/usr/bin/env bash
set -u
printf 'Identity and capacity\n'
uname -smr
test ! -f /etc/os-release || grep -E '^(ID|VERSION_ID)=' /etc/os-release
nproc
free -h
df -hPT / /opt /var
for tool in node npm git psql pg_dump nginx certbot systemctl; do
  command -v "$tool" || continue
  case "$tool" in nginx) nginx -v;; *) "$tool" --version | head -1;; esac
done
if command -v systemctl >/dev/null; then
  systemctl list-unit-files --no-pager | grep -Ei 'nginx|postgres|ondapulse|levelup|sheet|certbot' || true
  systemctl list-timers --all --no-pager
fi
command -v ss >/dev/null && ss -lnt
for directory in /var/www /opt /etc/nginx/sites-enabled /etc/letsencrypt/live /var/backups /var/www/backups; do
  if [[ -r "$directory" && -d "$directory" ]]; then ls -1d "$directory"/* 2>/dev/null || true; fi
done
