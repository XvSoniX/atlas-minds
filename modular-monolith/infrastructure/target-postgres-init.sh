#!/bin/sh
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v auth_password="$PHASE9_AUTH_PASSWORD" -v user_password="$PHASE9_USER_PASSWORD" \
  -v admin_password="$PHASE9_ADMIN_PASSWORD" -v consulting_password="$PHASE9_CONSULTING_PASSWORD" \
  -v assessment_password="$PHASE9_ASSESSMENT_PASSWORD" <<'SQL'
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L', 'phase9_auth', :'auth_password') \gexec
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L', 'phase9_user', :'user_password') \gexec
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L', 'phase9_admin', :'admin_password') \gexec
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L', 'phase9_consulting', :'consulting_password') \gexec
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L', 'phase9_assessment', :'assessment_password') \gexec
SELECT format('CREATE DATABASE %I OWNER %I', name, owner) FROM (VALUES
  ('atlasminds_auth','phase9_auth'), ('atlasminds_user','phase9_user'),
  ('atlasminds_admin','phase9_admin'), ('atlasminds_consulting','phase9_consulting'),
  ('zango_assessment','phase9_assessment')) AS databases(name, owner) \gexec
SELECT format('REVOKE CONNECT ON DATABASE %I FROM PUBLIC', name) FROM (VALUES
  ('atlasminds_auth'), ('atlasminds_user'), ('atlasminds_admin'),
  ('atlasminds_consulting'), ('zango_assessment')) AS databases(name) \gexec
SQL
