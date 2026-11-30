#!/usr/bin/env bash
set -euo pipefail
umask 077
[[ $# = 4 && $1 =~ ^(onda|cheat)$ && $2 = /* && $3 =~ ^[A-Za-z0-9_-]+$ && $4 = /* ]] || {
  echo 'Usage: migrate.sh onda|cheat ABSOLUTE_BUILT_APP PG_SERVICE ABSOLUTE_NEW_DUMP'; exit 2; }
app=$1
release=$2
service=$3
dump=$4
: "${APPROVED_MIGRATION_COMMIT:?Review the release SQL, then set the exact approved commit}"
python3 - "$release" "$app" "$APPROVED_MIGRATION_COMMIT" <<'PY'
import hashlib,json,sys
from pathlib import Path
root=Path(sys.argv[1])
d=json.loads((root/'release.json').read_text())
if d['app']!=sys.argv[2] or d['commit']!=sys.argv[3] or not d.get('migrations'):
    sys.exit('Approval or SQL inventory mismatch')
for name,sha in d['migrations'].items():
    if hashlib.sha256((root/name).read_bytes()).hexdigest()!=sha:
        sys.exit('Migration hash mismatch')
PY
target="service=$service"
identity=$(psql "$target" -XAt -w -v ON_ERROR_STOP=1 -c 'select current_database()')
: "${APPROVED_DATABASE_NAME:?Set the verified isolated database name}"
[[ $identity == "$APPROVED_DATABASE_NAME" && $identity != postgres && $identity != template* ]]
"$(dirname "$0")/backup.sh" "$service" "$dump"
if [[ $app == onda ]]; then
  psql "$target" -X -w -v ON_ERROR_STOP=1 -1 -f "$release/server/schema.sql" >/dev/null
else
  : "${DATABASE_URL:?Load the isolated education database URL in a trusted shell}"
  # Use libpq environment values, never credentials in a process argument.
  actual=$(PGDATABASE="$DATABASE_URL" psql -XAtw -v ON_ERROR_STOP=1 -c "select concat(current_database(),':',inet_server_addr(),':',inet_server_port(),':',current_user)")
  expected=$(psql "$target" -XAtw -v ON_ERROR_STOP=1 -c "select concat(current_database(),':',inet_server_addr(),':',inet_server_port(),':',current_user)")
  [[ $actual == "$expected" ]] || { echo 'Backup target differs from migration target'; exit 1; }
  (cd "$release" && node node_modules/prisma/build/index.js migrate deploy --schema=prisma/schema.prisma)
fi
