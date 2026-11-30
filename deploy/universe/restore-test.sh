#!/usr/bin/env bash
set -euo pipefail
[[ $# = 2 && $1 =~ ^[a-zA-Z0-9_-]+$ && -r $2 ]] || { echo 'Usage: restore-test.sh EMPTY_RESTORE_TEST_PG_SERVICE DUMP';exit 2; }
target="service=$1"
name=$(psql "$target" -XAt -w -v ON_ERROR_STOP=1 -c 'select current_database()')
[[ $name == sheety_restore_test_* ]] || { echo 'Expected a separate sheety_restore_test_* database';exit 1; }
objects=$(psql "$target" -XAt -w -v ON_ERROR_STOP=1 -c "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname not like 'pg_%' and n.nspname <> 'information_schema'")
[[ $objects == 0 ]] || { echo 'Restore test database must be empty'; exit 1; }
pg_restore --no-password --single-transaction --exit-on-error --no-owner --no-privileges -d "$target" "$2"
