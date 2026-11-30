#!/usr/bin/env bash
set -euo pipefail
: "${UNIVERSE_ROOT:?Set a new dedicated release root such as /opt/sheety-universe}"
[[ $UNIVERSE_ROOT = /* && $UNIVERSE_ROOT != / && ! -e "$UNIVERSE_ROOT" ]] || { echo 'A fresh absolute directory is required'; exit 1; }
: "${DEPLOY_USER:?Set the existing non-root deployment account}"
[[ $(id -u "$DEPLOY_USER") != 0 ]]
install -d -m 0750 -o "$DEPLOY_USER" -g "$(id -gn "$DEPLOY_USER")" "$UNIVERSE_ROOT"
for env in staging production; do
  for folder in config releases backups logs data; do
    install -d -m 0700 -o "$DEPLOY_USER" -g "$(id -gn "$DEPLOY_USER")" "$UNIVERSE_ROOT/$env/$folder"
  done
  chown "$DEPLOY_USER:$(id -gn "$DEPLOY_USER")" "$UNIVERSE_ROOT/$env"
done
