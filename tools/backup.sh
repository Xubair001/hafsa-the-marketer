#!/usr/bin/env bash
# Backs up the database and the uploaded photos, and removes backups older than KEEP_DAYS.
#
#   DATABASE_URL=postgres://user:pass@host:5432/dbname MEDIA_DIR=/path/to/media \
#   BACKUP_DIR=/var/backups/hafsa KEEP_DAYS=14 ./tools/backup.sh
#
# Run it from cron (for example every night at 02:00) and copy BACKUP_DIR somewhere else too:
# a backup on the same machine does not survive losing the machine.
set -euo pipefail

: "${DATABASE_URL:?Set DATABASE_URL to the database to back up}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
MEDIA_DIR="${MEDIA_DIR:-}"
KEEP_DAYS="${KEEP_DAYS:-14}"
stamp="$(date +%Y%m%d-%H%M%S)"

mkdir -p "$BACKUP_DIR"
umask 077  # backups hold customer data: readable by the owner only

pg_dump --format=custom --no-owner --file="$BACKUP_DIR/db-$stamp.dump" "$DATABASE_URL"
echo "Database saved: $BACKUP_DIR/db-$stamp.dump"

if [ -n "$MEDIA_DIR" ] && [ -d "$MEDIA_DIR" ]; then
  tar -czf "$BACKUP_DIR/media-$stamp.tar.gz" -C "$(dirname "$MEDIA_DIR")" "$(basename "$MEDIA_DIR")"
  echo "Photos saved: $BACKUP_DIR/media-$stamp.tar.gz"
fi

find "$BACKUP_DIR" -maxdepth 1 -type f \( -name 'db-*.dump' -o -name 'media-*.tar.gz' \) -mtime +"$KEEP_DAYS" -print -delete \
  | sed 's/^/Removed old backup: /'
