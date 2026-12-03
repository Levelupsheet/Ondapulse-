#!/usr/bin/env bash
set -euo pipefail
[[ $# -ge 2 && $1 =~ ^(staging|production)$ ]] || { echo 'Usage: verify-host.sh staging|production portal [onda cheat abyss]'; exit 2; }
env=$1
shift
df -hP "${UNIVERSE_ROOT:?}"
free -h
nginx -t
for app in "$@"; do
  [[ $app =~ ^(portal|onda|cheat|abyss)$ ]]
  service=sheety-$env-$app
  systemctl is-active --quiet "$service.service"
  name=$app
  [[ $app != portal ]] || name=www
  [[ $env != staging ]] || name+=-staging
  host=$name.sheethole.net
  path=/
  [[ $app != onda ]] || path=/api/health
  [[ $app != abyss ]] || path=/healthz
  # Use a restricted netrc for staging Basic auth, with TLS validation enabled.
  curl --fail --silent --show-error --max-time 12 --netrc-optional "https://$host$path" -o /dev/null
  openssl s_client -connect "$host:443" -servername "$host" </dev/null 2>/dev/null | openssl x509 -checkend 604800 -noout
  journalctl -u "$service" -p err --since '1 hour ago' --no-pager -n 5 --output=short-unix | wc -l
  if [[ $app == abyss ]]; then
    [[ $(curl --silent --show-error --max-time 12 --netrc-optional -o /dev/null -w '%{http_code}' "https://$host/api/claim-ship") == 410 ]]
    [[ $(curl --fail --silent --show-error --max-time 12 --netrc-optional "https://$host/healthz") == ok ]]
    curl --fail --silent --show-error --head --max-time 12 --netrc-optional "https://$host/Levels/background3.gif" -o /dev/null
  fi
  if [[ $app == onda ]]; then
    for job in full intraday crypto; do systemctl is-active --quiet "sheety-$env-scan-$job.timer"; done
  fi
done
