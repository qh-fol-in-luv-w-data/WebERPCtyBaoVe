#!/bin/sh
set -eu

if [ "$#" -lt 1 ]; then
  echo "Cach dung: $0 /duong/dan/file-backup.sql.gz"
  exit 1
fi

BACKUP_FILE="$1"
HOST="${POSTGRES_HOST:-postgres}"
DB_NAME="${POSTGRES_DB:-weberp}"
DB_USER="${POSTGRES_USER:-weberp}"

gunzip -c "$BACKUP_FILE" | psql -h "$HOST" -U "$DB_USER" -d "$DB_NAME"
echo "Restore completed from: $BACKUP_FILE"
