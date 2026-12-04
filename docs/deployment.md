# Server deployment (current modular-monolith stack)

The repository-root `docker-compose.yml` is **local development only**. It contains fixed database passwords, a development OTP, and a self-signed certificate. Do not run it on an Internet-facing server. Use `deploy/compose.server.yml` and `deploy/.env.server` instead.

The server Compose runs PostgreSQL (five databases), the Java modular monolith (port `8410`), FastAPI Assessment (port `8411`), and the built React frontend (port `8412`). External TLS and reverse-proxying for `atlas.nextminds.ir` are handled by the `next-minds` Nginx container; keep ports `8410`–`8412` blocked from the public internet in your server firewall. It starts Java schema migrations and Assessment Alembic migrations/seed automatically. It uses a separate `atlasminds-server` Docker project and volume; it does **not** import data from the development or older microservice deployments.

## 1. Prepare the host

Install Docker Engine with the Compose plugin and Git on a Linux server. Point your domain's DNS A/AAAA record to the server, allow inbound TCP 80/443, and obtain a valid TLS certificate for that domain. Ensure no other service already owns those ports. Allow outbound access to the base-image registries for the first build. Size disk/RAM for PostgreSQL, Java, Python, images, logs, and backups.

Clone or copy the repository to a directory such as `/opt/atlasminds`, then run the remaining commands from the repository root. Keep this server checkout private because it contains the deployment configuration.

## 2. Configure secrets and certificates

```bash
cd /opt/atlasminds
cp deploy/env.server.example deploy/.env.server
chmod 600 deploy/.env.server
mkdir -p deploy/keys
```

Edit `deploy/.env.server`: replace **every** `CHANGE_ME` value with a distinct random value. Set `JWT_ISSUER` to your public HTTPS origin, for example `https://app.example.com`. Keep `JWT_AUDIENCE` identical for both backends. Use only letters and digits in `ASSESSMENT_DB_PASSWORD` because it is embedded in a database URL. `ASSESSMENT_SYNC_TOKEN` should be a long random token. These are server-side values; do not place secrets in `VITE_` variables.

Create the signing keypair. The Java container runs as UID 10001 and must be able to read its private key; the Assessment container needs only the public key:

```bash
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:3072 -out deploy/keys/private.pem
openssl pkey -in deploy/keys/private.pem -pubout -out deploy/keys/public.pem
sudo chown 10001:10001 deploy/keys/private.pem
chmod 600 deploy/keys/private.pem
chmod 644 deploy/keys/public.pem
```

TLS termination and `https://atlas.nextminds.ir` routing are handled by the external `next-minds` Nginx reverse proxy (configured via `ATLAS_MONOLITH_UPSTREAM=http://host.docker.internal:8410`, `ATLAS_ASSESSMENT_UPSTREAM=http://host.docker.internal:8411`, and `ATLAS_FRONTEND_UPSTREAM=http://host.docker.internal:8412`).

## 3. Validate and start

```bash
docker compose --env-file deploy/.env.server -f deploy/compose.server.yml config --quiet
docker compose --env-file deploy/.env.server -f deploy/compose.server.yml up -d --build
docker compose --env-file deploy/.env.server -f deploy/compose.server.yml ps -a
```

The first start creates a new PostgreSQL volume, five database roles/databases, four Java schemas, and the Assessment schema. The Java bootstrap checks `cluster_name=atlasminds_server`; it refuses a different or partially initialized database. Do not rename the database volume or use `down -v` on real data. PostgreSQL initialization reads passwords only when the data volume is first created; editing `.env.server` later does not rotate existing database users' passwords.

Inspect logs if any container is unhealthy:

```bash
docker compose --env-file deploy/.env.server -f deploy/compose.server.yml logs --tail=100 schema-bootstrap modular-monolith assessment frontend
curl -I https://YOUR_DOMAIN/
```

The frontend should return HTTP 200. An unauthenticated protected API should return 401/403, not 502. The external `next-minds` Nginx routes `/api/v1/auth|users|admin|consulting` to Java, `/api/v1/assessments` and the authorized selection-trace endpoint to FastAPI, and other paths to the frontend.

## 4. Create the first admin

There is no production admin seed. Register a new dedicated username/password account through the site, then grant `ROLE_ADMIN` **once** from the server's auth database. Replace `ADMIN_USERNAME` below with the exact username just registered:

```bash
docker compose --env-file deploy/.env.server -f deploy/compose.server.yml exec -T postgres \
  psql -U phase9_owner -d atlasminds_auth -v admin_username='ADMIN_USERNAME' <<'SQL'
INSERT INTO user_roles (user_id, role_id, assigned_at)
SELECT c.user_id, r.id, now() FROM credentials c CROSS JOIN roles r
WHERE c.identifier_type = 'USERNAME' AND c.identifier = :'admin_username'
  AND r.name = 'ROLE_ADMIN'
ON CONFLICT DO NOTHING;
SQL
```

Check that the command reports one inserted row. Sign out and sign in again so the new JWT contains `ADMIN`.

## 5. Operate and back up

Before upgrades, back up all five databases and the signing keys/certificates. Store backups outside the server and test a restore. Example database backup:

```bash
docker compose --env-file deploy/.env.server -f deploy/compose.server.yml exec -T postgres \
  pg_dumpall -U phase9_owner > atlasminds-$(date +%F).sql
```

To deploy a reviewed code update, back up first, pull the intended revision, then rerun `up -d --build` with the same Compose file and env. Inspect migration logs and health. Do not use the root development Compose file or delete volumes during an upgrade.

## Current launch blockers for a public production rollout

- The Java backend has only a development OTP sender. With `SPRING_PROFILES_ACTIVE=prod` and development OTP disabled, phone-verification requests return **503** until a real SMS provider is implemented and configured. Parent, manager, and counselor onboarding cannot complete before that.
- Assessment has only a development mock payment endpoint. It is disabled by the server Compose; a real payment gateway is not implemented, so paid assessment checkout cannot complete.
- Seeded questions are pending review and ineligible for student assessments until clinicians approve enough age-appropriate questions.
- This stack has been exercised locally, but no production data migration from the older microservice architecture has been implemented. Do not point this Compose at an existing database or cut over existing users without a separate migration/restore plan.

The server stack can be started for restricted infrastructure review with these limitations. Complete the SMS, payment, approved-question, and data-migration work before announcing a full public launch.
