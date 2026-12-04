# Zango

The Java backend is a modular monolith with Auth, User, Admin and Consulting modules. Assessment remains a separate Python service; the frontend and Nginx run alongside it. PostgreSQL contains five separate development databases.

## Start the development stack

```sh
docker compose up -d
```

Open `https://localhost:18443`. The browser will warn that the development certificate is self-signed. HTTP on `http://localhost:18080` redirects to HTTPS. Check startup with `docker compose ps -a` and `docker compose logs -f`. On the first run, Compose builds missing images, creates a new project-scoped database volume and test RSA keys, initializes the four Java schemas, and migrates/seeds Assessment. Repeated startup validates the existing Java migration history. If a first bootstrap is interrupted, inspect its logs; do not point this development setup at an existing database.

The Java API documentation is available at `https://localhost:18443/swagger-ui/index.html`; Assessment's Swagger UI is at `https://localhost:18443/assessment-docs`. Assessment endpoints require a bearer token where indicated in its documentation. The development proxy exposes the selection-trace endpoint for authorized users; other internal simulation endpoints are not exposed through it.

This Compose setup is **local development only**: it uses fixed test passwords and generated keys, publishes only loopback ports, and does not import the previous services' databases. It does not establish production migration, data compatibility, or Gateway behavior parity. Existing production containers and volumes are not managed by the new `zango-monolith-dev` project. Preserve and separately assess existing data before any cutover. Images need access to their base-image registries on a fresh machine; `docker compose up -d --build` rebuilds the images when registry access is available.

For a separate server Compose, required environment values, and current public-launch blockers, see [docs/deployment.md](docs/deployment.md). Do not use this development Compose on a public server.

## Tests

With Java 24 installed, run `./mvnw test`. For Assessment use `cd assessment-service && python -m pytest -q` after installing its requirements. For the frontend use Node 22, `cd frontend && npm ci && npm test && npm run build`.

`AGENT-README.md` records migration evidence and remaining compatibility limitations. The module-specific code is under `modular-monolith/src/main/java/ir/atlasminds/monolith/modules`.
