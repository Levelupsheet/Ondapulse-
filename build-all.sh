#!/usr/bin/env bash
set -euo pipefail
exec "$(dirname "$0")/deploy-all.sh" --build-only "$@"
