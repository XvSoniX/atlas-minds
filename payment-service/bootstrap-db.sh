#!/bin/sh
set -eu
export PGPASSWORD="$POSTGRES_OWNER_PASSWORD"
psql -v ON_ERROR_STOP=1 -h postgres -U phase9_owner -d phase9_control \
  -v payment_password="$PAYMENT_DB_PASSWORD" <<'SQL'
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L', 'phase9_payment', :'payment_password')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'phase9_payment') \gexec
ALTER ROLE phase9_payment PASSWORD :'payment_password';
SELECT format('CREATE DATABASE %I OWNER %I', 'atlasminds_payment', 'phase9_payment')
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'atlasminds_payment') \gexec
REVOKE CONNECT ON DATABASE atlasminds_payment FROM PUBLIC;
SQL
