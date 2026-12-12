#!/usr/bin/env bash
set -euo pipefail
repo=$(cd "$(dirname "$0")" && pwd)
# Unreal is independent of the four web products, including browser Abyss.
for arg in "$@"; do
  case "$arg" in
    --unreal|--matchmaker)
      exec python3 -I -B "$repo/deploy/unreal/release.py" "$@"
      ;;
  esac
done
install=false
update=false
skip=false
for arg in "$@"; do
  case "$arg" in
    --install) install=true ;;
    --production) update=true ;;
    --build-only|--dry-run|--status|--rollback|--help|-h) skip=true ;;
  esac
done
if $install; then
  exec python3 "$repo/deploy/universe/install.py" "$@"
fi
# Regular production updates use the reviewed main manifest from the authorized
# repository. No implicit branch switch, force reset, or update on status/rollback.
if $update && ! $skip && [[ ${SHEETY_SKIP_SELF_UPDATE:-0} != 1 && $(id -u) != 0 ]]; then
  approved=false
  for arg in "$@"; do [[ $arg != --approve-production ]] || approved=true; done
  if $approved; then
    origin=$(git -C "$repo" config --get remote.origin.url || true)
    case "${origin,,}" in
      https://github.com/levelupsheet/ondapulse-|https://github.com/levelupsheet/ondapulse-.git|https://*@github.com/levelupsheet/ondapulse-.git|git@github.com:levelupsheet/ondapulse-.git)
        [[ $(git -C "$repo" branch --show-current) == main ]] || { echo 'Switch the deployment checkout to main first.'; exit 1; }
        [[ -z $(git -C "$repo" status --porcelain --untracked-files=no) ]] || { echo 'Deployment checkout contains tracked edits.'; exit 1; }
        git -C "$repo" fetch origin main
        git -C "$repo" merge --ff-only FETCH_HEAD
        exec env SHEETY_SKIP_SELF_UPDATE=1 "$repo/deploy-all.sh" "$@"
        ;;
    esac
  fi
fi
exec python3 "$repo/deploy/universe/release.py" "$@"
