#!/bin/sh
# Daily Postgres backup. Run on the server, outside the containers.
# Example cron: 15 2 * * * /opt/atlasminds/scripts/deploy/backup-postgres.sh
set -eu

ROOT="$(CDPATH= cd -- "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DEST="${BACKUP_DIR:?Set BACKUP_DIR to a directory outside the containers}"
mkdir -p "$DEST"

backup_one() {
  service="$1"
  file="$DEST/${service}-${STAMP}.sql"
  docker compose exec -T "$service" pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" > "$file"
  echo "wrote $file"
}

POSTGRES_USER="${AUTH_DB_USERNAME:-atlasminds}"
POSTGRES_DB="${AUTH_DB_NAME:-atlasminds_auth}"
backup_one auth-db

POSTGRES_USER="${USER_DB_USERNAME:-atlasminds}"
POSTGRES_DB="${USER_DB_NAME:-atlasminds_user}"
backup_one user-db

POSTGRES_USER="${ADMIN_DB_USERNAME:-atlasminds}"
POSTGRES_DB="${ADMIN_DB_NAME:-atlasminds_admin}"
backup_one admin-db

POSTGRES_USER="${CONSULTING_DB_USERNAME:-atlasminds}"
POSTGRES_DB="${CONSULTING_DB_NAME:-atlasminds_consulting}"
backup_one consulting-db

POSTGRES_USER="${ASSESSMENT_DB_USERNAME:-atlasminds}"
POSTGRES_DB="${ASSESSMENT_DB_NAME:-atlasminds_assessment}"
backup_one assessment-db
