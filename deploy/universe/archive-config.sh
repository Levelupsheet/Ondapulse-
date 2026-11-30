#!/usr/bin/env bash
set -euo pipefail
umask 077
[[ $# = 1 && -d $1 && ! -e $1/deployment.tar.gz ]] || { echo 'Usage: archive-config.sh NEW_RELEASE_DIRECTORY'; exit 2; }
destination=$(realpath -- "$1")
repo=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
git -C "$repo" archive --format=tar.gz --output="$destination/deployment.tar.gz" HEAD -- deploy-all.sh build-all.sh deploy DEPLOYMENT.md LAUNCH_CHECKLIST.md
(cd "$destination" && sha256sum deployment.tar.gz >deployment.sha256)
