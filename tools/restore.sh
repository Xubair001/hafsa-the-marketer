#!/usr/bin/env bash
# Restores a database backup made by backup.sh into the database named in TARGET_DATABASE_URL.
#
#   TARGET_DATABASE_URL=postgres://user:pass@host:5432/scratch_db ./tools/restore.sh backups/db-2026....dump
#
# Practise this on a scratch database now and then. A backup you have never restored is only a hope.
set -euo pipefail

dump="${1:?Usage: restore.sh path/to/db-....dump}"
: "${TARGET_DATABASE_URL:?Set TARGET_DATABASE_URL to the (empty) database to restore into}"

pg_restore --no-owner --clean --if-exists --dbname="$TARGET_DATABASE_URL" "$dump"
echo "Restored $dump"
