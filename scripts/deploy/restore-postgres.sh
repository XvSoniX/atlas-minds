#!/bin/sh
# Restore one dump. Example:
#   sh scripts/deploy/restore-postgres.sh auth-db /var/backups/atlasminds/auth-db-STAMP.sql
set -eu

if [ "$#" -ne 2 ]; then
  echo "usage: restore-postgres.sh <db-service> <dump.sql>" >&2
  exit 1
fi

SERVICE="$1"
DUMP="$2"
ROOT="$(CDPATH= cd -- "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
docker compose exec -T "$SERVICE" psql -U "${POSTGRES_USER:-atlasminds}" -d "${POSTGRES_DB:-postgres}" < "$DUMP"
echo "restored $DUMP into $SERVICE"
