# Zango architectural assessment

Assessment date: 2026-12-02. Scope: static inspection of the repository and its checked-in deployment configuration; no application changes, deployment, database access, load test, or runtime measurements. Defaults below are configuration, not proof of deployed values. Secrets and local `.env` values are intentionally omitted. `docker-compose.yml`, application source and migrations are the primary evidence; existing prose is secondary. Routes are source mappings, not proof that a route is reachable in every deployment.

## 1. Executive Summary

The repository contains **six Java applications total**: four business services (auth, user, admin, consulting), a gateway, and Eureka discovery—not six business services in addition to gateway and discovery. The seventh backend is the independent Python assessment engine. There are five PostgreSQL 16 containers, an Nginx edge, a frontend, and optional Prometheus/Grafana. See `pom.xml` and `docker-compose.yml`.

The strongest consolidation candidate is one Spring Boot process with four business modules and explicit interfaces; keep assessment independently deployed and independently owned. Admin currently makes synchronous authenticated HTTP calls to auth; most other cross-domain relationships are identifiers and security claims rather than demonstrated direct calls. Gateway and discovery may be removable only after preserving their routing, security, resilience, observability and FastAPI discovery behavior. A shared PostgreSQL instance hosting separate databases is plausible, but does not by itself provide cross-database atomic transactions or eliminate separate connection pools.

The stated ~2.5 GB host RAM is a constraint supplied by the request, not a measurement. Configured maximum container limits total 3,544 MiB without optional monitoring, or 4,056 MiB with it; these are ceilings, not actual usage or guaranteed allocations. Host overhead and build-time memory are additional and unmeasured. Establish a measured baseline before sizing or claiming savings.

## 2. Current Architecture Overview

```mermaid
flowchart LR
  Client --> Nginx
  Nginx --> Frontend
  Nginx --> Gateway
  Gateway --> Auth & User & Admin & Consulting & Assessment
  Admin -->|HTTP, forwarded bearer| Auth
  Gateway -. discovery .-> Eureka
  Auth & User & Admin & Consulting & Assessment -. registration .-> Eureka
  Auth --> AuthDB[(auth DB)]
  User --> UserDB[(user DB)]
  Admin --> AdminDB[(admin DB)]
  Consulting --> ConsultingDB[(consulting DB)]
  Assessment --> AssessmentDB[(assessment DB)]
  Prometheus -. scrape configured targets .-> Gateway & Auth & Admin & Eureka
  Grafana -. queries .-> Prometheus
```

Solid arrows represent configured HTTP or database interactions; dashed arrows represent discovery or monitoring. This diagram is logical and does not assert production topology or all possible consumers. Gateway routes `/api/v1/auth/**`, `/users/**`, `/admin/**`, `/consulting/**`, and `/assessments/**` with the `/api/v1` prefix retained. Nginx sends API and selected operational paths to gateway, and other traffic to the frontend (`infrastructure/nginx/conf.d/default.conf`). Gateway has no route for `/api/v1/internal/**`.

## 3. Complete Service Inventory

Java applications use Java 24, Spring Boot 4.1.0 and Spring Cloud 2025.1.2 from the root POM. Paths and permissions are detailed in section 5.

| Application | Technology / responsibility and capabilities | Data, dependencies and significant configuration |
|---|---|---|
| auth-service | Spring Boot; registration, login, passwords, refresh/logout, roles and assignments. Public `/api/v1/auth/**`; privileged `/api/v1/auth/admin/**` also serves admin. | Auth DB; Eureka; RSA signing key; `JWT_ISSUER`, `JWT_AUDIENCE`, `JWT_ACCESS_TOKEN_TTL` (Compose default 15m), `REFRESH_TOKEN_TTL` (24h), `PASSWORD_RESET_TTL` (30m), DB and rate-limit variables. |
| user-service | Spring Boot; create, read, list, update and delete user profiles under `/api/v1/users`. | User DB, Eureka, shared JWT public key; `USER_DB_*`, schema, issuer/audience. Auth ID links profiles logically to auth. |
| admin-service | Spring Boot; role and user-role administration proxy, audit log queries. `/api/v1/admin/**`. | Admin DB for audit; synchronous load-balanced auth REST calls, forwarding caller token; Eureka, JWT public key; `ADMIN_DB_*`, `atlasminds.auth-client.base-url`. |
| consulting-service | Spring Boot; organizations, invitations, memberships, examinees, consents, session context/quality, item review and clinical reports. `/api/v1/consulting/**`. | Consulting DB, Eureka, JWT public key; `CONSULTING_DB_*`, schema, issuer/audience. Session and user IDs connect domains logically; no cross-service HTTP client established by this inspection. |
| assessment-service | Python 3.12, FastAPI, async SQLAlchemy/asyncpg; adaptive assessments, questions, reports and simulation. | Assessment DB, JWT public key, Eureka registration. `DATABASE_URL`, `DB_POOL_*`, `JWT_*`, `EUREKA_*`, algorithm and batch settings. Separate process and database. |
| gateway-service | Spring Cloud Gateway/WebFlux; route, authenticate/authorize, CORS, retries, circuit breakers and fallback. | Eureka and all five backend services; JWT public key, `FRONTEND_URL`, timeouts and `atlasminds.gateway.security.rules`. No application database found. |
| discovery-service | Spring Cloud Netflix Eureka registry for service registration and lookup. | HTTP Basic credentials and Eureka server settings; no application database found. |
| frontend | Vite-based browser application, served by its own container; consumes backend APIs. | Nginx edge; `VITE_API_BASE_URL` build argument (default `/api`). Browser storage and all external consumers require further verification. |
| nginx | Nginx reverse proxy serving as entry point to frontend/gateway; TLS configuration and forwarding. | Upstream host/port, timeouts, TLS certificate mount. |
| prometheus / grafana | Optional monitoring profile; scrape Java actuator metrics and display dashboards. | Prometheus static target configuration; Grafana provisioned datasource/dashboard, admin credentials. |

All Spring services expose actuator routes according to each service's management/security configuration; do not assume all are anonymous or externally routed. Inventory evidence: each service's `src/main/resources/application*.yml`, controllers and `docker-compose.yml`.

## 4. Service Dependency Matrix

Rows are callers and columns are targets. `H` = synchronous HTTP; `R` = Eureka registration/lookup over HTTP; `D` = database connection; `K` = shared verification key/trust, not a network call; `—` = no direct dependency established in inspected source, not proof none exists. Database columns refer to the caller's own database.

| Source | Auth | User | Admin | Consulting | Assessment | Eureka | Own DB | Other |
|---|---|---|---|---|---|---|---|
| Browser/frontend | H via edge | H via edge | H via edge | H via edge | H via edge | — | — | Nginx/gateway |
| Nginx | — | — | — | — | — | — | — | H to gateway and frontend |
| Gateway | H, K | H | H | H | H | R | — | JWT public key |
| Auth | — | — | — | — | — | R | D | signing key |
| User | K | — | — | — | — | R | D | JWT public key |
| Admin | H, K | — | — | — | — | R | D | JWT public key |
| Consulting | K | — | — | — | — | R | D | JWT public key |
| Assessment | K | — | — | — | — | R | D | JWT public key |
| Prometheus | H | — | H | — | — | H | — | H to gateway |
| Grafana | — | — | — | — | — | — | — | H to Prometheus |

Details: gateway-to-backend calls are HTTP via Eureka `lb://` and propagate incoming request authentication; access rules vary by route. Admin's `integration/auth/AuthRoleClient.java` calls auth `/api/v1/auth/admin/roles[/{roleId}]` and `/api/v1/auth/admin/users/{userId}/roles[/{roleId}]` using GET/POST/PUT/DELETE as applicable, forwarding `Authorization`, language and correlation ID; auth requires ADMIN. Eureka uses configured HTTP Basic credentials for registry access; FastAPI registration is enabled in Compose. Database connections use PostgreSQL credentials; metrics scrapes are configured HTTP with no bearer in `monitoring/prometheus.yml` (whether each target permits a scrape must be verified). No broker or asynchronous service messaging was identified; the admin audit pending monitor is scheduled locally, not evidence of asynchronous inter-service delivery. Consumer inventory beyond checked-in frontend and admin client is unknown.

## 5. API Inventory

The routes below are controller/router mappings. `Public` means permitted without a bearer at the relevant gateway and service; `Bearer` means authenticated, with domain ownership/organization checks also possible; `ADMIN` means a bearer with admin authority. Path variables, request/response DTO fields, status codes, pagination, validation, error bodies and headers are part of the contract; controller/DTO source remains authoritative. Frontend is an observed consumer where indicated; other external consumers are unknown. A routed path can have stricter backend authorization than gateway. All existing externally reachable paths should be considered compatibility-sensitive until usage is proven otherwise.

### Authentication and user APIs

Base `/api/v1/auth`. Source: `auth-service/src/main/java/ir/atlasminds/auth/controller/` and `config/SecurityConfig.java`.

| Method and suffix | Responsibility (request → response) | Access / consumers |
|---|---|---|
| POST `/register` | Registration data → account result | Public; frontend |
| POST `/login` | Credentials → access/refresh tokens | Public; frontend |
| POST `/refresh` | Refresh token → rotated pair | Public; frontend |
| POST `/logout` | Refresh token → revocation result | Public; frontend |
| POST `/logout-all` | Caller → revoke all refresh tokens | Bearer; frontend/other unknown |
| POST `/password/change` | Current/new password → result | Bearer |
| POST `/password/forgot` | Account identifier → reset request result | Public |
| POST `/password/reset` | Reset token/new password → result | Public |
| GET `/roles/me` | Caller → roles | Bearer |
| GET, POST `/admin/roles` | List / create role | ADMIN; admin-service and potentially external clients |
| PUT, DELETE `/admin/roles/{roleId}` | Update / delete role | ADMIN; admin-service |
| GET, POST `/admin/users/{userId}/roles` | List / assign user role | ADMIN; admin-service |
| DELETE `/admin/users/{userId}/roles/{roleId}` | Revoke user role | ADMIN; admin-service |

Base `/api/v1/users`: POST base creates profile; GET base lists profiles (ADMIN); GET `/{id}` and GET `/by-auth-id/{authUserId}` read profiles; PUT `/{id}` updates; DELETE `/{id}` deletes. Except list, these require a bearer and additional service-level authorization applies; frontend profile API is an observed consumer. Requests/responses are defined in `user-service/src/main/java/ir/atlasminds/user/dto/`; do not infer unrestricted access from a valid token.

### Administration APIs

Base `/api/v1/admin`; all require ADMIN. Frontend admin API is an observed consumer. Source `admin-service/src/main/java/ir/atlasminds/admin/`.

| Method and suffix | Request → response responsibility |
|---|---|
| GET, POST `/roles` | List roles / submit role → role result |
| PUT, DELETE `/roles/{roleId}` | Update / delete role |
| GET, POST `/users/{userId}/roles` | List / assign roles |
| DELETE `/users/{userId}/roles/{roleId}` | Revoke role |
| GET `/audit-logs` | Filter/page audit records → audit results |
| GET `/audit-logs/{auditId}` | Audit ID → record |

Role operations invoke the corresponding auth endpoints and maintain admin audit behavior; changing that to an in-process interface must preserve authorization, failure and audit semantics.

### Consulting APIs

Base `/api/v1/consulting`; bearer required by gateway and service. The domain applies membership/role/ownership checks; specific checks are defined by the controller and service methods and must be verified for every operation. Frontend clinician and parent code are observed consumers. Source `consulting-service/src/main/java/ir/atlasminds/consulting/controller/`.

| Method and suffix | Request → response responsibility |
|---|---|
| POST `/orgs`; GET `/orgs/{orgId}` | Create / read organization |
| POST `/orgs/{orgId}/invites`; POST `/invites/{token}/accept` | Create / accept membership invitation |
| GET `/orgs/{orgId}/members`; GET `/me/memberships` | List organization members / caller memberships |
| GET `/me/examinee` | Retrieve caller's examinee profile |
| POST, GET `/orgs/{orgId}/examinees`; GET `/examinees/{id}` | Create/list/read examinees |
| POST `/examinees/{id}/consents` | Record parental consent |
| PUT `/sessions/{sessionId}/family-context`; POST `/sessions/{sessionId}/quality` | Store family context / session quality |
| PUT, GET `/reviews/{kind}/{targetId}`; GET `/reviews/queue` | Write/read review / list queue |
| POST `/resolutions` | Record review resolution |
| POST `/reports`; GET `/orgs/{orgId}/reports/pending`; POST `/reports/{reportId}/sign` | Create, list pending and sign clinical reports |
| GET `/parent/reports`; GET `/parent/reports/{reportId}` | List/read parent-visible reports |
| GET `/export` | Export consulting data as JSON or CSV |

### Assessment APIs

Base `/api/v1/assessments`; bearer required by gateway and FastAPI, with session ownership checks where implemented. Frontend assessment and clinician APIs are observed consumers. Source `assessment-service/app/api/v1/endpoints/`.

| Method and suffix | Request → response responsibility | Additional access |
|---|---|---|
| POST `/start` | Start parameters → session | Authenticated student identity |
| GET `/ability-history` | Optional session and pagination → snapshots | Caller-owned history |
| GET `/{assessment_id}` | ID → session/progress summary | Ownership enforced by workflow |
| GET `/{assessment_id}/next-question` | ID → adaptive question or completion | Ownership enforced by workflow |
| POST `/{assessment_id}/answers` | Answer/version → evaluation and updated ability | Ownership enforced by workflow |
| GET `/{assessment_id}/report` | ID → assessment report | Ownership enforced by workflow |
| GET `/{assessment_id}/clinical-report` | ID → clinical report | Allowed clinical roles in `CLINICAL_REPORT_ROLES` |
| GET, POST `/admin/questions` | List / create question | ADMIN |
| POST `/admin/questions/{question_id}/activate` | Activate question | ADMIN |

FastAPI also mounts `/api/v1/internal/simulations`: POST and GET base (execute/list), GET `/{run_id}`, GET `/{run_id}/results`, GET `/{run_id}/participants/{participant_id}` (ADMIN), and POST `/selection-trace` (ADMIN, CLINICIAN, PSYCHOMETRICIAN, SUPER_ADMIN or CLINIC_ADMIN). These are internal-intended routes, reachable directly on the assessment service if network access permits; the gateway has no matching route. `assessment-service/app/evaluation/api/router.py` defines evaluation endpoints, but the inspected root router does **not** include that router: do not count them as active endpoints without another mounting path. Direct GET `/health` and `/ready` are anonymous process/readiness endpoints; `/ready` returns 503 for DB failure and reports Eureka status without failing solely on registration. FastAPI also configures `/docs`, `/redoc`, `/openapi.json`; exposure through the edge is not established. Simulation consumers are unknown.

### Operational and compatibility concerns

Gateway has public GET health/Prometheus and documentation security rules, plus `/fallback`; individual services have their own actuator/security rules. Nginx forwards operational prefixes to gateway, not automatically to each backend. Preserve existing method/path behavior, bodies, field names, status codes, language and correlation headers, CORS, auth and ownership checks, public versus internal exposure, retry/fallback behavior and client-visible errors. Snapshot actual OpenAPI and frontend traffic before migration; the tables summarize intent, not every DTO field or response variant. Unknown consumers and effective production ingress rules remain open.

## 6. Security Architecture

Auth issues RS256 JWT access tokens using a private key; gateway, Java resource servers and FastAPI validate using a mounted public key and configured issuer/audience. FastAPI explicitly requires `sub`, `exp`, `iss`, `aud`; check exact validator behavior in each Java `JwtConfig` and gateway when comparing parity. JWT roles and subject drive resource authorization; Java role converters and FastAPI's `has_role` normalize role prefixes differently. Auth stores Argon2 password hashes, refresh token hashes and reset tokens; refresh rotates tokens and reuse revokes the family. Password changes/reset revoke refresh tokens. Default Compose lifetimes are 15 minutes access, 24 hours refresh and 30 minutes reset; actual values are environment-dependent. Registration assigns `ROLE_USER`; ADMIN protects role/admin endpoints. Consulting enforces additional domain access and FastAPI exposes clinical roles; role names and relationships should be verified against production data.

Gateway uses stateless reactive security, public auth exceptions, ADMIN checks and a default authenticated rule. Java services separately enforce stateless Spring Security and their own rules, including user method security. Assessment independently checks bearer JWT and roles. Admin forwards the user's bearer to auth, rather than establishing a separate service identity. Eureka uses configured Basic credentials. No mTLS or dedicated service-to-service identity was established in inspected code; production network controls are unknown.

Consolidation risks include duplicate security beans/filter chains, reactive gateway versus servlet security, rule precedence, public endpoint widening, `ROLE_` conversion, method and domain checks, error shape/CORS changes, private-key access, stale JWT roles, refresh token continuity and audit propagation. Replace gateway checks only with demonstrably equivalent policies. Preserve independent FastAPI validation and verify key rotation and issuer/audience across both processes. The in-memory password reset rate limiter and its behavior across restart/replicas need examination before changing deployment topology.

## 7. Database Architecture

Compose declares five separate PostgreSQL `postgres:16` containers with individual named volumes. Names shown are defaults, overridable by environment; `public` is the default Java schema, configurable via service-specific schema properties. Actual server patch versions, data sizes, deployed schemas, grants and backups are unverified.

| Default database | Owner | Main tables / relationships | Migration and pool |
|---|---|---|---|
| `atlasminds_auth` | auth | `users`, `credentials`, `roles`, `user_roles`, `refresh_tokens`, `password_reset_tokens`; credentials and tokens reference auth users; user_roles joins users/roles. | Liquibase; Hibernate `validate`; no explicit Hikari size found in checked-in service configuration. |
| `atlasminds_user` | user | `users`; auth-user identifier is a logical link to auth, not a cross-database FK. Distinct from auth's `users`. | Liquibase; Hibernate `validate`; no explicit Hikari size found. |
| `atlasminds_admin` | admin | `admin_audit_logs`; records administrative actions and downstream outcomes. | Liquibase; Hibernate `validate`; no explicit Hikari size found. |
| `atlasminds_consulting` | consulting | `organizations`, `organization_members`, `member_invites`, `examinee_profiles`, `parental_consents`, `family_contexts`, `session_quality_records`, `item_reviews`, `item_review_history`, `review_resolutions`, `clinical_reports`; domain links among organizations, members, examinees and reports are represented in migrations/entities; do not infer physical FKs without checking each migration. | Liquibase; Hibernate `validate`; no explicit Hikari size found. |
| `atlasminds_assessment` | assessment | `questions`, `question_versions`, `assessment_profiles`, `profile_questions`, `assessment_sessions`, `assessment_responses`, `ability_snapshots`, `assessment_reports`, simulation and evaluation run/result tables. Profile-question joins profiles/questions; sessions reference profiles; responses reference sessions/questions/versions; snapshots reference sessions; reports reference sessions/snapshots; simulation/evaluation result tables reference runs. | Alembic; entrypoint runs migration and seed script. SQLAlchemy pool default 10 + max overflow 20, timeout 30s, recycle 1800s, pre-ping enabled per process. |

Evidence: service `src/main/resources/db/changelog/changes/`, `assessment-service/migrations/versions/`, and persistence models. Liquibase metadata tables and Alembic version metadata are migration-owned. Cross-domain IDs (e.g. auth user ID and assessment session ID in consulting) imply semantic coupling; no cross-database foreign key or distributed transaction was established. Do not equate matching ID names with verified data integrity.

**Recommendation, not current state:** one PostgreSQL 16 instance with five distinct databases, roles and ownership could reduce duplicated server overhead while preserving boundaries. Confirm restore, backup isolation, connection limits, migration credentials, service availability and fault-domain tradeoffs first. PostgreSQL databases within one instance still use separate connections; ordinary foreign keys and local ACID transactions do not span databases. Multiple Java data sources and transaction managers may therefore be required. Decide workflow-level consistency, audit failure semantics and rollback explicitly before considering any database/schema merge. Preserve FastAPI's independently managed Alembic database. Rehearse migration with consistent backups and restore tests; migration and seed on FastAPI startup must be accounted for.

## 8. FastAPI Analysis

`assessment-service` implements adaptive question selection, ability estimation, answer submission, immutable snapshots and rule-based reporting, plus administrator question management and engineering simulations. Workflow and algorithms live under `app/application/`, `app/domain/`, `app/engine/` (where present), `app/simulation/` and persistence. It owns assessment data and uses JWT subject as user identity; it does not require a demonstrated Java HTTP call for normal assessment requests. Browser → gateway → assessment and shared auth-issued JWT are verified integration points; a direct Java-to-FastAPI client was not established.

The Docker image is Python 3.12; entrypoint runs Alembic/seed then `uvicorn app.main:app --host 0.0.0.0 --port 8000`, without an explicit worker count. Compose sets 512 MiB container limit, not actual memory use; SQLAlchemy connection limits are per process. Default batch sizes are 25 simulations and 50 evaluations, payload limit is 1,048,576 bytes and assessment route gateway timeout is 30s. CPU use, peak memory, event-loop blocking and throughput cannot be determined from configuration. Profile realistic sessions and simulations separately. `SESSION_TIMEOUT_SECONDS` is declared twice in `app/config.py`; the later 1200-second value overrides the earlier 2700-second declaration in that class.

Independent deployment is architecturally feasible in principle: retain its API, DB, key and direct network route. It currently registers with Eureka in Compose; set an appropriate alternative routing/discovery mechanism and verify `/ready` behavior before removing discovery. Its migrations, startup seeding and workload resource isolation remain independent. Do not merge it into Java.

## 9. Infrastructure Analysis

| Component | Current checked-in behavior | Assessment |
|---|---|---|
| Gateway | Five static discovery-based routes; global CORS/security headers, one retry on selected GET failures, per-route circuit breakers, fallback, 3s connect/5s default response timeout and 30s assessment response timeout. | Potentially removable for a single Java app plus FastAPI only after replacing and testing equivalent edge routing, auth, CORS, timeouts, errors, correlation and resilience. |
| Eureka | Gateway and services use registry; Compose health-gates backend startup on discovery. | Potentially removable if all remaining backend addresses and FastAPI registration/readiness are reconfigured; do not remove merely because Java is consolidated. |
| Nginx | HTTP edge proxies selected paths to gateway and others to frontend; TLS certificates are mounted and TLS startup script exists. | Likely useful as static frontend/edge and routing to both runtimes. Verify actual TLS mode, certificate provisioning and forwarded headers. |
| Compose | One `atlasminds` network; service ports bind to loopback except Nginx 80/443. Five named database volumes, key/cert read-only bind mounts. | Retain a simple deployment topology, but review port exposure, secret handling and startup ordering. |
| Health/startup | DBs use `pg_isready`; Java uses actuator health; FastAPI `/health`; frontend HTTP; Nginx waits for healthy gateway/frontend; Java services wait for Eureka and own DB; assessment waits for Eureka and DB. | Health is not necessarily readiness; Compose assessment probe is liveness, not `/ready`. Verify startup and dependency failures. |
| Prometheus/Grafana | Optional `observability` profile, each 256 MiB limit; Prometheus 15s scrape, static targets only discovery, gateway, auth, admin. Grafana provisioned datasource/dashboard; no named metrics or Grafana data volume declared. | Reconfigure targets when consolidating. User, consulting and assessment scraping are not configured in the inspected file. Retention/durability and actual usage require verification. |

Named DB volumes preserve data across ordinary container replacement; backup/restore scripts exist under `scripts/deploy/`, but their operational success and recovery objectives are unverified. Compose does not provide production availability guarantees; check actual overrides and TLS deployment.

## 10. Resource Management Analysis

The shared Java Dockerfile sets `-XX:MaxRAMPercentage=75.0`; no fixed `-Xmx` was found there. It is a heap sizing setting, not a total JVM/container usage measurement; non-heap memory, native libraries, threads and runtime behavior matter. Compose limits are: discovery 280 MiB; gateway and each of four business Java containers 320 MiB; five DBs 192 MiB each except assessment DB 256 MiB; assessment 512 MiB; frontend and Nginx 64 MiB each; optional Prometheus and Grafana 256 MiB each. Limit sum: 3,544 MiB base and 4,056 MiB including monitoring, exceeding the stated approximate host RAM if all ceilings are reached. Limits are not reservations or observed simultaneous consumption; no measured values are available.

No explicit Java Hikari pool maximum/minimum, application server thread-pool setting or Python worker count was identified in the inspected production configuration; effective framework/runtime defaults and overrides are unverified. Python pool permits up to 30 connections per process under its configured pool plus overflow; Java effective pool sizes must be measured/configured deliberately if separate data sources are retained. Connection counts, database buffers, heap/native peaks, garbage collection, FastAPI CPU/peak RSS, monitoring retention and concurrent simulations need measurement. Establish idle and representative peak container RSS, JVM heap/non-heap, CPU, GC, request latency, DB connection counts, and host memory with/without monitoring before and after consolidation; reserve headroom for the OS and deployment/restart peaks. No runtime resource figures are asserted here.

## 11. Proposed Modular Monolith Architecture

The following is a recommendation, not an implemented architecture. Deploy a single Java application containing the four business modules, with explicit application interfaces, alongside independent assessment, a PostgreSQL instance hosting separate owned databases, Nginx/frontend and appropriately sized monitoring. Keep direct HTTP from edge to assessment and preserve existing JWT verification there. Select whether Nginx or another small edge handles split routing after verifying current gateway behavior.

```mermaid
flowchart LR
  Client --> Edge[Nginx / edge]
  Edge --> UI[Frontend]
  Edge --> Java[Single Java application]
  Edge --> Python[Independent FastAPI assessment]
  Java --> PG[(PostgreSQL instance: separate owned databases)]
  Python --> PG
  subgraph JavaModules[Java module boundaries]
    Auth[Identity and access] --> AuthDB[Auth data interface]
    Admin[Administration and audit] --> Auth
    User[User profiles]
    Consulting[Consulting]
  end
```

The module box is logical; it does not imply a new interprocess hop. Separate data sources preserve ownership but require explicit transaction managers and consistency decisions. Choose compile-time/module boundary enforcement and expose narrow application services/DTOs instead of repositories or entities. Do not introduce cross-module direct table access by default. Provide an adapter for external assessment APIs only if a demonstrated use case needs it; no Java-to-Python dependency should be invented.

## 12. Proposed Module Boundaries

| Proposed module | Source and responsibilities | Data ownership | Public interface and dependencies |
|---|---|---|---|
| Identity and access | auth-service: accounts, credentials, roles, JWT and token lifecycle | Auth database | Existing `/api/v1/auth/**`; narrow role administration and identity interfaces for admin. |
| User profiles | user-service: profiles and user access rules | User database | Existing `/api/v1/users/**`; consumes authenticated principal/identity contract, not auth repositories. |
| Administration and audit | admin-service: administrative facade, role actions and audit | Admin database | Existing `/api/v1/admin/**`; calls identity interface with explicit caller context and retains audit/failure semantics. |
| Consulting | consulting-service: organizations, examinees, consent, review and clinical reports | Consulting database | Existing `/api/v1/consulting/**`; consumes security/principal contracts; assessment/session references remain explicit IDs unless a verified integration is designed. |
| Cross-cutting platform | Gateway/service security, correlation, error handling, configuration and health behavior | No business tables | Small, stable policy/infrastructure interfaces; avoid a shared business-domain dependency sink. |
| Assessment engine | Existing FastAPI service, independently deployed | Assessment database and Alembic migrations | Existing HTTP APIs and JWT contract; independently owns algorithms, schemas and releases. |

Keep identity, profile, admin/audit and consulting isolated by package/build boundaries and ownership; keep FastAPI process-isolated. Avoid assuming that all existing REST calls can become atomic in-process calls: admin audit and auth role writes currently span separate systems and must have an agreed failure model. Module ownership, interfaces and transaction decisions require confirmation with domain owners.

## 13. Migration Risk Assessment

Severity is an architectural prioritization, not a measured incident probability.

| Severity | Risk and impact | Mitigation / verification |
|---|---|---|
| Critical | Security chain consolidation widens access or loses domain/role/ownership checks. | Compare gateway and every backend rule, token validators, role mapping, 401/403 and negative authorization tests; keep independent FastAPI verification. |
| Critical | Data loss or corruption during DB relocation; duplicate `users` tables and differing migration histories. | Preserve separate DB ownership, rehearse consistent backups/restores, verify counts/checksums and migration histories; define rollback and write freeze/cutover. |
| High | Public API, DTO, statuses, headers or frontend paths change. | Inventory actual consumers; capture OpenAPI and representative requests/responses including error cases; run contract regression tests. |
| High | Admin/auth role mutation and audit lose consistency or failure behavior. | Explicitly design transaction boundaries and audit/retry behavior; test downstream failures and ambiguous outcomes. |
| High | Removing gateway/Eureka breaks FastAPI routing, timeout, CORS or registration. | Migrate routing and readiness deliberately; exercise direct and edge access and failures. |
| High | Host memory limit exceeded by simultaneous JVM/DB/Python/monitoring peaks. | Measure under representative load and startup, set budget with headroom, validate OOM/restart behavior. |
| High | Single JVM or DB instance increases blast radius and makes deployments coupled. | Define recovery objectives, backups, rollout/rollback and isolation, and test failure recovery. |
| High | Token key/issuer/roles or refresh continuity breaks sessions or grants inappropriate access. | Preserve keys, issuer/audience, token family records and role semantics; test old tokens and rotation through cutover. |
| Medium | In-process coupling creates a big ball of mud or cross-domain transaction assumptions. | Enforce module APIs, ownership and architecture tests; explicitly model eventual consistency. |
| Medium | Monitoring coverage/retention regresses, hiding failures. | Retarget and validate scrapes, alerting, dashboards and persistence; measure observability overhead. |
| Medium | FastAPI migrations/seeding race or alter data at startup. | Rehearse startup ordering and migration/seed idempotency with production-shaped data. |

## 14. Open Questions and Unknowns

- What is actually deployed, including Compose overrides, environment values, TLS, external clients and public ingress? Are any direct loopback/internal APIs consumed by jobs or other systems?
  - What are measured memory/CPU/connection peaks, workload mix, data volumes, SLOs and recovery objectives on the ~2.5 GB host? What monitoring is required continuously?
  - What are the exact current database versions, schemas, grants, migration states, backup validity and data integrity across semantic IDs? Which workflows require atomicity across current databases?
  - Which role names, organization policies, service identities, key rotation procedures and token lifetimes are in production? How are password-reset tokens delivered? Verify deployed secrets without recording them here.
  - Which gateway behaviors and response/error contracts do clients rely on? Is there an undocumented route or network-level consumer for internal simulations or evaluation? Evaluation router is defined but not mounted in inspected root router.
  - What monitoring retention and persistence are required? Are configured metrics endpoints reachable anonymously from Prometheus? Why are several backends absent from the scrape list?
  - What migration downtime, rollback window, expected independent assessment availability, and acceptable single-instance failure domain have stakeholders approved?

## 15. Recommended Migration Strategy

The following is a future proposal only; no migration phase has been started.

1. Agree ownership, success criteria, supported clients, security policies, recovery objectives and a memory budget. Record the actual deployed configuration without exposing secrets.
   2. Capture baseline behavior: endpoint/OpenAPI and frontend contract fixtures, authorization/ownership negative cases, token rotation, gateway errors, data integrity, runtime resource measurements and restore tests.
   3. Design module interfaces and dependency rules, preserve four Java data owners and separate FastAPI, and decide how multi-database transactions and audit failure handling work. Resolve duplicate security/configuration beans and cross-cutting policies in the design.
   4. Prototype consolidation in a separate migration effort; replace admin-to-auth HTTP only after equivalent caller authorization, audit and error semantics are demonstrable. Maintain compatibility at the edge and preserve FastAPI's existing contract.
   5. Separately rehearse moving the five databases to one PostgreSQL instance with separate databases if operationally approved; validate backups, data, credentials, connection budgets, migrations and rollback. Do not conflate application packaging with schema merging.
   6. Replace gateway/discovery functions only after route, FastAPI discovery, CORS, security, resilience, operational and monitoring parity tests pass. Exercise deployment, startup, failure and recovery on representative data and load.
   7. Plan a reversible cutover with a defined write-consistency approach, explicit go/no-go criteria, monitoring and tested rollback; measure actual memory and performance against the baseline before retiring old infrastructure.

---

# Phase 1 — Modular Monolith Architecture Design

**Status: proposed, unvalidated, design only.** This section preserves Phase 0 above. It specifies a target and acceptance gates; no application, infrastructure, environment or database changes are authorized by this document. Source evidence and Phase 0 describe checked-in code, not necessarily the live deployment. References to target behavior are proposals unless explicitly called current facts.

## 1. Phase 0 review and further findings

| Finding | Evidence and implication |
|---|---|
| Six Java applications are four business services plus gateway and discovery. | Root `pom.xml`; design four business modules, not six. |
| Phase 0 service inventory's phrase “Public `/api/v1/auth/**`” is overbroad. | Only specific POST auth routes are anonymous; `/roles/me`, `/logout-all`, `/password/change`, and `/admin/**` require authentication/authorization. The detailed Phase 0 API/security tables give the more precise rule. |
| Admin → Auth HTTP and bearer forwarding are verified; Java → FastAPI HTTP is not established. | `admin-service/.../integration/auth/AuthRoleClient.java` and Phase 0 source search. Absence in inspected code does not prove no external consumer or indirect integration. |
| Token format can be specified more precisely. | `auth-service/.../security/JwtAccessTokenGenerator.java`: RS256 header with `kid` and `typ=JWT`; claims `sub`, `iss`, `aud`, `iat`, `exp`, `jti`, `roles`. Preserve exact encoding/claim and validation behavior through contract tests. |
| Admin mutations have a concrete multi-step audit contract. | `RoleAdministrationService` records PENDING first, calls Auth, then attempts success/failure finalization; finalization errors are logged/metricized and a successful Auth result is still returned. `AuditPendingMonitor` reports stale pending records. This is not an atomic cross-database transaction. |
| FastAPI `/ready` does not fail solely because Eureka registration fails. | `assessment-service/app/api/v1/endpoints/health.py`; DB failure returns 503, while registration appears in details. Preserve deliberate readiness semantics and verify changes. |
| Evaluation routes exist in source but are not mounted in the inspected root router. | `assessment-service/app/api/v1/router.py`. Simulation routes are mounted, but gateway has no route for their `/api/v1/internal/**` path. Treat actual exposure as a deployment question, not an assumed public contract. |
| Phase 0's clinical role shorthand is incomplete for design purposes. | FastAPI `CLINICAL_REPORT_ROLES` contains CLINICIAN, SCHOOL_COUNSELOR, PSYCHOMETRICIAN, CLINIC_ADMIN. Simulation selection-trace has a different explicit list; preserve both. |
| The deployment and resource findings are configuration based. | No production environment, traffic, database state, external API consumers, RSS or CPU was inspected; all remain unverified. |

## 2. Target architecture

Four Java business modules run in one deployable Spring Boot JVM; FastAPI remains its own independently deployable service with its own database and Alembic lifecycle. Nginx remains the edge and frontend host routing point. A gateway-compatible edge security/resilience function must be retained until its replacement is proven; the precise component is an **unresolved design choice**, especially for requests routed directly to FastAPI. The drawing shows a logical policy point, not a claim that stock Nginx provides JWT validation, circuit breakers or compatible fallback responses.

```mermaid
flowchart LR
  Browser --> Edge[Edge routing and gateway-compatible policy]
  Edge --> UI[Frontend]
  Edge --> Auth
  Edge --> User
  Edge --> Admin
  Edge --> Consulting
  Edge --> FastAPI[Independent FastAPI]
  subgraph JVMBox[Java modular monolith]
    direction LR
    Auth[Auth] --- User[User]
    Admin[Admin] -->|public application contract| Auth
    Consulting[Consulting]
  end
  Auth --> AuthDB[(Auth DB)]
  User --> UserDB[(User DB)]
  Admin --> AdminDB[(Admin DB)]
  Consulting --> ConsultDB[(Consulting DB)]
  FastAPI --> AssessDB[(Assessment DB)]
```

The unlabeled Auth—User association denotes shared authentication/principal policy, not a proposed direct business-module dependency. The five databases can remain on five instances initially; a single instance with five logical databases is a separately gated option. External routes and JWTs retain their existing contracts.

### Proposed project layout

Retain the existing root namespace `ir.atlasminds` unless an explicit separate decision changes it. A single deployable with package-level boundaries is the minimum; separate build artifacts per module may improve enforcement, subject to feasibility and build cost. This is a design sketch, not existing files.

```text
ir/atlasminds/monolith/
  MonolithApplication.java
  platform/                 # narrowly scoped runtime integration
    security/              # authentication adapter and policy wiring
    web/                   # correlation, errors and compatibility
    persistence/           # datasource and transaction-manager wiring
  modules/
    auth/{api,application,domain,persistence,web}/
    user/{api,application,domain,persistence,web}/
    admin/{api,application,domain,persistence,web}/
    consulting/{api,application,domain,persistence,web}/
```

`api` contains only intentionally exported application contracts and immutable values, not REST controllers or JPA entities. `web` owns HTTP mapping and module-specific validation/error adaptation; `application` orchestrates use cases and transactional boundaries; `domain` holds private invariants; `persistence` implements module-owned repositories. `platform` is limited to cross-cutting mechanics, never business entities, arbitrary utilities or a shared repository. Existing package moves, bean naming, component scanning, and persistence wiring require a later implementation plan.

## 3. Module ownership and dependency rules

| Module | Domain and application ownership | Controller/API and persistence responsibilities | Proposed cross-module interface; private internals |
|---|---|---|---|
| Auth | Accounts, credentials, registration/login, tokens, passwords, role catalog and assignments; enforce role invariants and authorization. | Own existing auth HTTP routes, validation and response mapping; own Auth DB repositories and Liquibase history. | Export a narrow `RoleAdministration` application contract with immutable command/result values and typed errors; its implementation, entities, repositories, key handling and token internals are private. |
| User | User-profile lifecycle and profile access rules; orchestrate caller ownership checks. | Own `/api/v1/users/**`, DTOs and User DB mappings/migrations. | No business-facing cross-module API required by verified integrations; publish a narrow profile lookup only if a future use case establishes need. Profile entities/repositories stay private. |
| Admin | Admin role-management facade, query and administrative audit; orchestrate attempt/result logging. | Own `/api/v1/admin/**`, admin response/error mapping, Admin DB audit persistence and migrations. | Consumes Auth's role contract; audit internals stay private. No other export is justified by current evidence. |
| Consulting | Organizations, members/invites, examinees, consent, family context, quality, reviews and clinical reports. | Own `/api/v1/consulting/**`, request/response validation, consulting authorization and Consulting DB repositories/migrations. | No verified cross-module business call; use authenticated principal and explicit external IDs. Entities, repositories and membership policies remain private. |

```mermaid
flowchart LR
  Admin -->|compile-time contract and runtime call| AuthAPI[Auth public application API]
  AuthAPI --> Auth[Auth implementation]
  User[User] -. principal .-> Platform[Security platform]
  Admin -. principal .-> Platform
  Auth -. principal .-> Platform
  Consulting[Consulting] -. principal .-> Platform
```

Only the verified Admin → Auth direction is required. No module imports another module's `domain`, `application` implementation, `persistence` or `web` packages; no shared entities, JPA associations, repositories, JDBC access to foreign-owned tables, or in-JVM HTTP between these modules. No cycles; Auth must not depend on Admin. Platform may define transport-neutral identity/correlation context but must not depend on a business implementation. Enforce via build dependencies and automated architecture tests, including package access checks and cycle detection. Do not create speculative User/Consulting APIs or cross-domain calls.

### Admin → Auth contract and audit flow

Auth's exported interface provides list/create/update/delete role and list/assign/revoke user roles. Calls take immutable command/query values and a trusted caller context derived from the authenticated request, including subject, authorities, correlation ID and language where required; no caller-supplied identity is trusted. Auth rechecks ADMIN and domain invariants at the application boundary so callers cannot bypass auth by invoking the interface directly. Map Auth's typed validation, not-found, conflict and authorization outcomes into the same Admin API error codes, statuses and localized response shapes observed today. Direct `/api/v1/auth/admin/**` routes also remain compatible and protected.

For mutations, Admin first commits its PENDING audit record using the Admin transaction manager; it then calls Auth's interface, which uses an independent Auth transaction; Admin attempts a separate success/failure finalization. Preserve correlation, action, target, reason and outcome metadata, returned role data, and current handling of finalization failure and stale pending alerts. A database error or process crash between commits can still produce PENDING/unknown outcomes. Preserve existing `NOT_SENT`/`UNKNOWN`/`REJECTED` distinctions where meaningful, explicitly design mapping for local failures, and test observable error/audit behavior. Do not claim atomicity, retry a mutation blindly, or silently alter the success response because audit finalization failed. Improved reconciliation or idempotency needs a separately approved behavioral design.

## 4. Security design

1. The Auth module retains the current signer, RS256 key and `kid`, issuer, audience, token claims (`sub`, `iss`, `aud`, `iat`, `exp`, `jti`, `roles`), token response shapes, Argon2 passwords, refresh-token rotation/family reuse handling, logout and password-reset behavior. Preserve configured TTLs and keys, including validity of tokens issued before cutover; do not embed or print private keys.
   2. A single well-ordered Spring Security integration authenticates requests using the existing public key and equivalent issuer, audience, signature, time and subject validation. Preserve each endpoint's current effective combination of gateway and service rules, `ROLE_` conversion, stateless behavior, CORS and `WWW-Authenticate`/problem responses. Capture exact validation behavior rather than assuming validators are identical.
   3. Each module owns fine-grained authorization: Auth protects role administration; User retains method and ownership checks; Admin requires ADMIN and propagates a trusted caller to Auth; Consulting retains membership, role and record access. Application-level checks must still apply to in-process entry points. Do not trust headers as identity without token validation.
   4. FastAPI remains a resource server: retain its mounted public key, configured RS256, issuer/audience, required `sub`/`exp`/`iss`/`aud`, roles and its own ownership rules. Gateway presently imposes authentication on `/api/v1/assessments/**` before FastAPI; the replacement edge must retain effective checks, preflight handling and error behavior. Direct internal endpoints should not become publicly reachable inadvertently.
   5. Compare access matrices for anonymous, expired/invalid, valid non-owner, ordinary user, ADMIN and all relevant clinical roles across old and new paths. Test prefix normalization, cross-module calls, key rollover, already-issued access/refresh tokens, language, correlation and 401/403 responses. Domain ownership and key rotation policy remain open questions.

## 5. Database design and alternatives

| Dimension | A: five PostgreSQL instances | B: one instance, five logical databases |
|---|---|---|
| RAM / CPU | Five server processes/background workers and buffer sets; greater duplicated overhead is plausible but unmeasured. | Fewer server processes and potentially lower duplicated overhead; actual savings and shared cache behavior require measurement. |
| Connections / pools | Five independent server connection budgets; each module still has a pool. | Separate database connections and pool per Java owner plus FastAPI pool; common server `max_connections` and process memory must accommodate their combined peaks. |
| Data isolation | Separate instance, role, resource and failure domains. | Distinct databases/roles and grants maintain logical ownership, but share server resources, administrator and host failure domain. |
| Backup / recovery | Individual restores and maintenance; five operational targets. | Fewer server processes, but separate database-level backups/restore exercises and coordinated point-in-time recovery remain necessary; shared failure can affect all. |
| Migrations | Each Java service's Liquibase and FastAPI's Alembic run against its own DB. | Same independent histories and owners, executed against separate logical DBs; startup order and credentials remain explicit. |
| Transactions | Local transactions per database; no ordinary atomic transaction across instances. | Still no ordinary local transaction across PostgreSQL databases; one server does not make four DataSources a single ACID transaction. |
| Operations / scalability | Higher service count; per-instance tuning/independent scaling. | Simpler server administration; shared bottleneck, coupled maintenance and less independent scaling. |

**Proposed option B, conditional:** first retain existing databases and migration histories during Java consolidation; only later, after backup/restore rehearsal, connection sizing, performance validation and approval, consolidate PostgreSQL servers while keeping all five logical databases. FastAPI keeps an independently configured connection, least-privilege role, Alembic history and deployment. Per Java module, configure a named DataSource, bounded connection pool, entity/repository scope, entity manager as appropriate, and explicit transaction manager. Select the appropriate manager on each transaction; do not assume a default manager enlists other databases. The Admin→Auth flow uses distinct commits as described above. Cross-database reads/writes require public application contracts and explicit failure handling, not foreign repositories. Do not introduce XA/2PC or schema merging without a separate decision.

Each Java module retains its existing Liquibase master changelog and per-database `DATABASECHANGELOG`/lock history; run each against the matching database exactly once, with distinct configuration and credentials, preserving changeset IDs, authors and logical paths. Validate existing checksums, contexts, locks and migration order on restored copies. Avoid one default Liquibase instance accidentally targeting only one DB or rewriting historical changesets. Coordinate startup failures and rollback/backup before further migrations; FastAPI independently runs Alembic and seed as today until separately changed.

```mermaid
flowchart LR
  A[Auth module] --> AD[(auth database)]
  U[User module] --> UD[(user database)]
  M[Admin module] --> MD[(admin database)]
  C[Consulting module] --> CD[(consulting database)]
  F[FastAPI] --> FD[(assessment database)]
  subgraph PostgreSQL[Proposed single PostgreSQL server]
    AD
    UD
    MD
    CD
    FD
  end
```

Separate databases share an instance in this proposed diagram, not a schema, connection pool or transaction. PostgreSQL version, actual data, grant model and restore time are unverified.

## 6. Gateway and Eureka responsibilities

Current evidence: `gateway-service/src/main/resources/application.yml`, gateway filters/security/error handlers, and Nginx configuration. Replacement assignments below are proposals and removal gates, not claims that the present Nginx configuration already implements them.

| Gateway capability | Current evidence / behavior | Proposed owner and parity gate |
|---|---|---|
| Routing | Five `lb://` routes retain paths; discovery locator disabled. | Nginx routes four Java prefixes to monolith and assessment prefix to FastAPI; preserve exact path, methods, docs/actuator and unknown-path behavior, and keep internal simulation paths off the public route unless explicitly approved. |
| Authentication and authorization | JWT resource server with ordered public/authenticated/ROLE rules and authenticated default. | Java Spring Security for Java routes; FastAPI validates independently. For FastAPI edge parity, retain gateway or use a separately evaluated edge authorization component; stock Nginx routing alone is not an equivalent replacement. Test role, invalid-token and error parity before any removal. |
| CORS | Configured origin, methods, headers, no credentials and max-age 3600; security integrates CORS. | One consistent edge policy or equivalent per backend, including OPTIONS and security error responses; verify no duplicate/conflicting headers. |
| Timeouts | 3s connect, default 5s response, assessment 30s response. | Nginx upstream timeouts where semantically equivalent; test elapsed-time semantics, downstream streaming and fallback responses. |
| Retry | One retry for GET on selected 502/503/504 and IO/timeout conditions with backoff. | Edge proxy or dedicated resilience component only if it can reproduce statuses, exceptions and backoff; test, do not retry writes. Nginx alone is not presumed equivalent. |
| Circuit breaker | Per-route Resilience4j breaker, count window 10, minimum 5 calls, 50% threshold, half-open 3, 10s open wait. | Retain gateway or evaluate another stateful edge component, especially FastAPI; in-process Java routes no longer have that HTTP hop, so agree client-visible behavior during Java failures. |
| Fallback / errors | Circuit breakers forward to `/fallback`; custom localized problem/error writers and security errors. | Compatibility adapter or retained gateway/component capable of matching response status, body, locale and correlation for outages. Define and test Java and FastAPI upstream failures separately. |
| Correlation / logging | Gateway validates or generates UUID `X-Correlation-ID`, forwards and reasserts response ID; logs request/response duration. | Edge-capable filter/component must canonicalize once and propagate; Java and FastAPI preserve it. Nginx alone must not be assumed to match UUID validation and precedence. Test invalid IDs and error paths. |
| Headers / forwarding | Adds `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`; CORS, bearer, language and correlation; Nginx sets forwarded headers. | Edge/Java/FastAPI collectively preserve exact results without duplicate headers; assess trusted proxies and avoid trusting untrusted `X-Forwarded-*`. |
| Security filters | Stateless authentication, CSRF/basic/form disabled, exceptions and `WWW-Authenticate: Bearer`. | Spring Security and equivalent FastAPI edge policy preserve effective rules, filter order and problem responses. |
| Operational endpoints | Gateway health, Prometheus and docs security/routes; access may differ per service. | Explicitly specify which operational endpoints remain externally available and how monitoring reaches targets; contract-test effective access. |

Eureka currently supports gateway lookup and registrations from Java services and FastAPI; admin's load-balanced HTTP client also uses it. After all Java calls are local and edge routes use stable service names, Eureka may be unnecessary. FastAPI supports `EUREKA_ENABLED=false` but the current Compose configuration enables it. Before retirement verify DNS/upstream re-resolution, startup and restart behavior, `/ready` semantics, all consumers and monitoring, and remove registration dependencies in a later approved implementation. Until then retain both gateway and Eureka; do not remove either based on the diagram.

## 7. FastAPI integration and independence

FastAPI owns adaptive assessment selection/estimation, sessions, answers, reports, question administration and simulation with its assessment PostgreSQL database. Frontend requests traverse Nginx → gateway → FastAPI today. No direct Java → FastAPI HTTP call was established; do not introduce one as a prerequisite. FastAPI validates the Auth-issued bearer independently using the public key, issuer, audience and role checks. Existing public assessment paths and direct internal simulation routes must keep their current exposure policy; evaluation router mounting is unverified outside the inspected root router.

Target: a stable internal network address/port, its own deployment lifecycle, secret mount and DB credentials; edge sends only appropriate paths to it. It can start and serve independently of the Java process when its DB and public key are available, although issuing new tokens needs Auth and signed tokens remain subject to their TTL. Eureka dependency must be removed or disabled only after replacement routing is ready. Preserve `/health` liveness and `/ready` DB/registration detail; decide whether readiness semantics should change separately. One Uvicorn process is launched without an explicit worker count; worker count, async CPU-bound work, event-loop latency and concurrent simulations require load testing. Each added worker can multiply pool and memory cost; preserve batch controls and budget connections per process. No CPU or memory usage has been measured.

## 8. Proposed Docker deployment

```mermaid
flowchart TB
  Internet -->|80/443| Edge[Nginx and validated edge policy]
  Edge -->|static| Frontend[Frontend container]
  Edge -->|auth, user, admin, consulting| Mono[Java monolith]
  Edge -->|assessment| Fast[FastAPI]
  Mono -->|four pools / distinct DBs| PG[(PostgreSQL instance)]
  Fast -->|independent pool / DB| PG
  PG --> Vol[(Persistent PostgreSQL volume)]
  Prom[Optional Prometheus] -. scrape .-> Mono
  Prom -. scrape if instrumented .-> Fast
  Graf[Optional Grafana] -. query .-> Prom
```

| Component | Proposed responsibility and operational design |
|---|---|
| Nginx plus edge policy | Only host-facing component on 80/443; TLS secret mounted read-only; route frontend, monolith and FastAPI. The policy box may require retaining gateway or a different component until section 6 parity is satisfied. |
| Java monolith | One container; four separately owned Java DB connections, signing key and verification key mounted read-only, configuration supplied by environment/secrets. Expose internally only. Separate liveness and readiness covering appropriate DBs; define partial-failure policy. |
| FastAPI | Independent container and lifecycle; separate assessment DB credentials/public key, no public direct port required. Liveness `/health`, readiness `/ready`; preserve startup Alembic/seed behavior until reviewed. |
| PostgreSQL | Option B after approval: one server, five databases, separate roles/credentials, one persistent data volume plus tested off-host backups. Option A remains viable during migration. Never use a container volume as the only backup. |
| Frontend | Static frontend container on internal network; existing browser-facing API base paths retained. |
| Prometheus/Grafana | Optional profile; provision stable scrape targets and persistent storage/retention if required. FastAPI metrics endpoint is not established: instrument separately only after approval. |

Use an edge network and a backend network with least necessary membership; FastAPI and Java need DB access, Nginx needs application/frontend access, and monitoring should have only intended targets. Compose networks alone do not enforce directional traffic; verify host firewall and published ports. Only edge publishes public ports; administrative/metrics access needs an explicit restricted policy. Specify environment values for DB endpoints, issuer/audience, URLs, key/certificate paths and logging without placing secret material in the document. Health checks should distinguish process liveness from dependency readiness; Compose startup ordering does not provide ongoing availability, so clients must recover from restarts. Java should wait for required DB readiness; FastAPI waits for its DB, not Java; edge startup behavior must not prevent healthy independent routes if one application is down. Preserve structured/correlated logs to stdout/stderr, redaction and rotation, and define how to capture metrics and alerts when optional monitoring is off.

## 9. Resource budget and optimization

**No VPS benchmark or resource measurement is available.** The following is an illustrative planning envelope, not a sizing result, reservation or recommended setting to apply. “2.5 GB” is ambiguous, so use a conservative provisional 2,300 MiB usable total, pending actual host `MemTotal`, disk/swap and other processes. Numbers are rough concurrent budgeting allowances, not evidence of achievable performance; validate under representative traffic and startup/backup peaks.

| Item | Illustrative allowance (MiB) | Accounting / qualification |
|---|---:|---|
| Linux, Docker daemon and essential host processes | 260 | Includes host runtime overhead; verify actual host services and page cache. |
| JVM heap | 384 | Hypothetical heap ceiling; not total JVM RSS. |
| JVM non-heap, native memory and thread stacks | 256 | Includes metaspace, JIT, direct buffers, stacks and native overhead; verify under load. |
| FastAPI process and one worker | 256 | Includes Python runtime and workload; simulations may exceed this; no measured worker RSS. |
| PostgreSQL total server/process memory | 320 | Includes example 64 MiB shared buffers plus backend processes, connection-related memory and working memory; not a measured bound, especially with concurrent queries. |
| Nginx | 32 | Illustrative resident allocation. |
| Frontend static server | 32 | Illustrative resident allocation. |
| Prometheus / Grafana | 0 | Disabled in baseline; external monitoring or a separately measured profile is required. |
| Operational headroom | 760 | Covers page cache, spikes, backup, rollout and estimation error; not free capacity guaranteed to exist. |
| **Total** | **2,300** | Values are a planning envelope only. |

Java connection pools' objects are included in JVM heap/native allowances; PostgreSQL connection processes are included in its allowance; Python pool objects are included in FastAPI's allowance. Do not add these as separate totals. SQLAlchemy defaults are 10 + 20 overflow **per process** and may be too large for this envelope; effective Java pool defaults are unverified. Size all four Java pools and FastAPI against observed concurrency and PostgreSQL capacity, including migrations/admin connections and worker count. No claim is made that 320 MiB PostgreSQL, 384 MiB heap, or 256 MiB FastAPI can support this workload. Five PostgreSQL servers and six JVMs in the current architecture plausibly have higher duplicated runtime overhead than the proposed one JVM/one server, but the difference and feasibility are unknown. Current Compose limits sum to 3,544 MiB base or 4,056 MiB with monitoring; they are ceilings, not current usage or a predicted working set.

Before choosing limits, measure host available memory and swap, per-container peak RSS/cgroup usage, CPU, JVM heap and native memory, GC, threads, database shared and per-backend usage, active/idle connections, FastAPI per-worker memory, simulation peaks, latency and OOM/restart events. Include rolling replacement, seeding/migrations, backups and log rotation. Keep local Grafana/Prometheus disabled or off-host until critical services and headroom fit; if enabled, measure them and subtract their actual budget from the same 2,300 MiB envelope. A low-overhead external alerting/logging alternative is an open requirement, not an existing capability.

## 10. Migration overview and detailed gates

This is a future plan only; sequencing and release decisions require approval. Each stage must preserve externally visible behavior and have a tested cutover and rollback. Do not use simultaneous writers against old/new database copies without an explicitly designed replication and reconciliation strategy.

```mermaid
flowchart LR
  Baseline[Baseline and contracts] --> Foundation[Foundation and DB wiring]
  Foundation --> Auth[Auth]
  Auth --> User[User]
  User --> Admin[Admin]
  Admin --> Consult[Consulting]
  Consult --> Edge[Edge parity and discovery retirement]
  Edge --> DB[Optional PostgreSQL consolidation]
  DB --> Release[Measured rollout and recovery verification]
```

| Stage | Prerequisites / dependencies | Expected change and principal risks | Acceptance criteria | Rollback considerations |
|---|---|---|---|---|
| 0. Baseline | Access to actual deployment, stakeholder and operations approval. | Inventory consumers, effective config, DB state, security rules, logs, monitoring, restore and performance baselines; risk of missing direct consumers. | Captured contracts/negative authorization cases, verified restore and measured resource headroom; deployment and data inventory approved. | Read-only capture; no production changes. |
| 1. Foundation | Baseline; agreed namespaces, boundaries and transaction model. | New deployable skeleton, security integration, four isolated DataSources/migration wiring in a future implementation; risk of duplicate beans/incorrect DB target. | Module boundary checks, isolated startup and migration validation on restored test databases, no public traffic shift. | Discard candidate; old services remain authoritative. |
| 2. Auth | Foundation, key access and Auth DB plan. | Move existing Auth implementation and routes; risk of changed token, password, roles or session behavior. | Old/new signed token interoperability, refresh rotation/reuse, negative RBAC, API and audit tests pass; existing Auth data preserved. | Route back to old Auth with same authoritative DB and compatible migrations; verify keys, tokens and any writes since cutover. |
| 3. User | Auth/security foundation and User DB plan. | Move profile functionality and identity/ownership checks; risk of ID or access drift. | Profile contract and owner/admin/denied tests pass with migrated runtime against controlled data. | Return routing to old User; keep one writer and ensure schema backward compatibility. |
| 4. Admin | Auth contract available; separate transaction and audit design approved. | Replace in-process-boundary HTTP dependency with Auth interface; risk of lost authorization, error mapping or pending audit records. | Role CRUD/assign/revoke, auth denial, conflict, downstream-equivalent failures and audit failure/finalization tests match agreed behavior. | Route to old Admin/Auth combination or compatible staged topology; preserve Admin/Auth data, reconcile pending outcomes and avoid duplicate writes. |
| 5. Consulting | Foundation/security and Consulting DB plan; domain owner review. | Move consulting routes and data access; risk of changed clinical/consent and membership authorization. | Contract, membership, parental access, consent and export cases pass; existing data and external IDs preserved. | Restore old routing and binary with compatible DB; verify writes made after cutover. |
| 6. Deployment/edge | All relevant module tests; verified FastAPI path, security, timeout and resilience replacement. | Update deployment and route traffic to monolith/FastAPI; retire gateway/Eureka only after parity and consumer discovery. | Contract tests, edge negative security, fault injection, FastAPI independent startup, monitoring and restart/recovery all pass. | Keep previous deployment and configs available; revert edge routing and discovery registration with no concurrent writers. |
| 7. Optional DB consolidation | Separate approval, compatible PostgreSQL version, tested backups and recovery window. | Move five databases to one server; shared failure and data-loss risk. | Restore rehearsal, counts/checksums, migration histories, grants, load and recovery time meet agreed thresholds. | Restore prior databases or reverse replication only with explicit write-freeze and reconciliation plan; restoring an old snapshot alone loses subsequent writes. |
| 8. Release verification | All prior gates; measured host headroom and observability. | Controlled rollout, data/behavior verification and resource monitoring; risk of overload or hidden client breakage. | Approved error/latency/CPU/memory and recovery objectives met, business workflows verified, rollback exercise completed. | Abort on agreed thresholds; revert routing and binaries, preserve writes and audit evidence, reconcile state. |

Module order is a proposal, not proof a per-module production cutover is trivial: mixed deployments require an explicit adapter for Admin→Auth and routing, and must not introduce HTTP between modules after both are inside the monolith. Rolling back code does not roll back data. Until a verified compatibility/expand-contract strategy exists, stop writes during any reversal that would otherwise lose or duplicate them.

## 11. Architecture Decision Records

All decisions below are **proposed; not validated or approved**. Context is the checked-in architecture and the stated constrained host, not measured production performance.

### ADR 01 — Consolidate Java business services

- **Context/problem:** Four Java business JVMs plus gateway/discovery add deployment and operational overhead on a small host.
  - **Options:** retain services; one modular monolith; merge everything including Python.
  - **Proposed decision and reasons:** one Java modular monolith with four modules; preserve independently deployed Python. Fewer Java runtimes may reduce overhead while retaining ownership.
  - **Advantages:** simpler local calls and releases, potentially less duplicated JVM memory. **Disadvantages:** coupled releases and shared failure/scale domain.
  - **Consequences/trade-offs:** enforce boundaries and independently verify memory; no unmeasured savings claim. **Open:** actual load, availability and deployment cadence requirements.

### ADR 02 — Four business boundaries

- **Context/problem:** Existing Auth, User, Admin and Consulting have distinct business/data ownership.
  - **Options:** retain four; split further; shared domain model.
  - **Proposed decision and reasons:** four owned modules with public application APIs and private persistence; avoid speculative new business boundaries.
  - **Advantages:** traceable ownership and migration. **Disadvantages:** inherited overlap, including auth/user identities.
  - **Consequences/trade-offs:** changes across domains require explicit contracts and review. **Open:** domain ownership, shared ID lifecycle and transaction requirements.

### ADR 03 — In-process communication

- **Context/problem:** Admin currently invokes Auth over HTTP and forwards the caller bearer.
  - **Options:** retain internal HTTP; direct repositories/entities; typed application interfaces.
  - **Proposed decision and reasons:** synchronous typed interfaces, initially Admin → Auth only; reauthorize trusted caller at Auth boundary.
  - **Advantages:** fewer network hops and explicit dependencies. **Disadvantages:** tighter deployment coupling and altered failure modes.
  - **Consequences/trade-offs:** preserve audit/error semantics and forbid cycles; no shared entity access. **Open:** exact local failure classification and audit reconciliation.

### ADR 04 — PostgreSQL consolidation

- **Context/problem:** Five servers consume operational resources, but five data owners and independent migrations exist.
  - **Options:** keep five instances; one instance/five databases; merge schemas/databases.
  - **Proposed decision and reasons:** retain five owners and logical databases; consider one server only after measured validation and recovery rehearsal.
  - **Advantages:** potential reduced overhead, fewer server processes. **Disadvantages:** shared failure and resource contention.
  - **Consequences/trade-offs:** separate pools/transactions, grants, migrations and backups remain; no cross-database local ACID. **Open:** actual data sizes, RTO/RPO, server capacity and restoration approach.

### ADR 05 — Preserve security contracts

- **Context/problem:** Gateway and services independently validate tokens and enforce different rules; FastAPI is independent.
  - **Options:** retain existing JWT scheme; new identity provider/model; trust edge headers alone.
  - **Proposed decision and reasons:** preserve RS256 signing/validation, claims, keys, issuer/audience, refresh lifecycle, authorization and FastAPI validation.
  - **Advantages:** client/session compatibility and defense at module/engine boundaries. **Disadvantages:** consolidation of policy and duplicated verifier behavior require careful parity work.
  - **Consequences/trade-offs:** protect signer, test old tokens and role conversion; cannot replace gateway for FastAPI with unauthenticated routing. **Open:** production keys, exact role inventory and rotation procedures.

### ADR 06 — Gateway responsibility replacement

- **Context/problem:** Gateway currently provides more than routing: security, CORS, resilience, correlation and error semantics.
  - **Options:** retain gateway; use Nginx plus application policy; use a dedicated capable edge component.
  - **Proposed decision and reasons:** retain gateway until a tested responsibility-by-responsibility replacement exists; then route through Nginx plus verified policy/resilience components if feasible.
  - **Advantages:** avoids premature contract/security regressions; can later reduce infrastructure. **Disadvantages:** transitional overhead; full parity may justify retaining a gateway.
  - **Consequences/trade-offs:** Nginx alone is not assumed to provide JWT/circuit-breaker parity; agree Java versus FastAPI failure behavior. **Open:** edge component, fallback equivalence and performance.

### ADR 07 — Eureka retirement

- **Context/problem:** Existing gateway, Java services, FastAPI and admin client use discovery.
  - **Options:** retain Eureka; use stable service DNS; other service discovery.
  - **Proposed decision and reasons:** conditionally retire after local Java calls and stable edge-to-FastAPI resolution remove every verified dependency.
  - **Advantages:** fewer services and startup dependencies. **Disadvantages:** simpler DNS routing may not replicate dynamic discovery or load balancing.
  - **Consequences/trade-offs:** configure FastAPI registration/readiness and verify restart/DNS behavior before removal. **Open:** replica count, production consumers and failover needs.

### ADR 08 — Independent FastAPI

- **Context/problem:** Python implements the assessment engine and owns data and algorithms.
  - **Options:** retain independent service; embed/rewrite in Java; invent a Java integration layer.
  - **Proposed decision and reasons:** retain independent deployable, API, verification key and Alembic database; no unverified Java call.
  - **Advantages:** separate runtime and release boundary, preserved implementation. **Disadvantages:** network/security and resource overhead remain.
  - **Consequences/trade-offs:** maintain edge routing and contract compatibility; independently profile worker and DB costs. **Open:** availability, direct consumers and simulation workloads.

### ADR 09 — Docker deployment

- **Context/problem:** Existing Compose starts separate containers and named DB volumes.
  - **Options:** revised Compose; retain current topology; more complex orchestrator.
  - **Proposed decision and reasons:** propose Docker-based edge, frontend, monolith, FastAPI and database with optional monitoring, subject to gateway parity and DB decision.
  - **Advantages:** fewer app processes and simple operations. **Disadvantages:** one Java/DB failure domain and Compose limitations.
  - **Consequences/trade-offs:** isolated networks, persistent volumes, verified backups, health/readiness and secret management are required. **Open:** deployment topology, TLS, monitoring and recovery policy.

### ADR 10 — Resource management

- **Context/problem:** Host is reported to have ~2.5 GB RAM and no runtime profile is provided.
  - **Options:** continue unchanged; size using estimates alone; measure then budget and tune.
  - **Proposed decision and reasons:** use section 9 as an unvalidated envelope; measure and tune JVM, DB pools, Python worker counts and monitoring after approval.
  - **Advantages:** prioritizes core availability and headroom. **Disadvantages:** measurement and tuning take time; optional local dashboards may be unavailable.
  - **Consequences/trade-offs:** no configuration is applied in this phase; limits must include non-heap, DB processes and restart peaks. **Open:** actual memory, required load, swap, peak simulations and monitoring budget.

## 12. Unresolved questions and pre-implementation risks

- Confirm actual production topology, direct clients, effective endpoint exposure, API error/DTO details, keys, roles, monitoring and all Compose overrides. Phase 0 reflects checked-in sources only.
  - Decide how the edge will reproduce gateway JWT authorization, correlation UUID handling, retry/backoff, circuit breaker and localized fallback for FastAPI without expanding public access; retain the gateway until verified.
  - Determine exact Admin/Auth error and audit semantics for local DB failure, interrupted calls, process crash and pending reconciliation; approve the cross-database consistency model.
  - Establish database backup/restore validity, migration histories, data ownership, consistency and transaction requirements; approve whether one shared PostgreSQL failure domain is acceptable.
  - Measure actual host capacity and load including FastAPI simulation, pool sizes, monitoring, startup and backup peaks; section 9 is not a tested configuration.
  - Agree deployment cutover, write ownership, rollout/rollback and recovery objectives; verify old binaries and database changes remain compatible before traffic moves.

**Phase 1 ends here. No Phase 2 implementation is authorized without explicit approval.**

---

# Phase 2 — Modular Monolith Foundation

## Status and scope

Phase 2 implements a standalone foundation under `modular-monolith/`, alongside the current platform. No business logic, entities, repositories, controllers, existing APIs, database data or migrations have been moved. This application is not connected to the existing gateway or production Compose deployment and is not ready for production traffic. The existing `v1.0.0-snapshot` tag remains untouched; an exact `v1.0.0` tag was not found in the local repository and its availability elsewhere is unverified.

## Implemented

- Standalone Maven application `modular-monolith/pom.xml`, using Spring Boot 4.1.0 and Java 24, with entry point `ir.atlasminds.monolith.MonolithApplication`; the root Maven reactor and existing service POMs are unchanged.
  - Four package boundaries under `ir.atlasminds.monolith.modules`: `auth`, `user`, `admin`, `consulting`, each with `api`, `application`, `domain`, `persistence`, and `web`. Cross-cutting code is in `platform/security`, `platform/web` and a reserved `platform/persistence` package.
  - A stateless, fail-closed security filter permits `/actuator/health` and subpaths and denies all other requests; the default generated user is disabled. This is a protective placeholder, not the existing platform's authentication policy.
  - Actuator liveness/readiness endpoints and health; readiness currently represents application availability only, not database, FastAPI or business readiness. Correlation filter accepts canonical UUIDs or generates one, sets `X-Correlation-ID` on the response and log MDC; log output goes to stdout. Existing gateway remains responsible for edge correlation and logging.
  - Non-root Java 24 multi-stage Docker build at `modular-monolith/Dockerfile`; build context is the repository root. No existing Dockerfile, Compose configuration or memory limit is changed. No new Compose file or deployment is introduced.
  - `FoundationIntegrationTest` exercises context startup without database settings, health, denied requests and correlation handling using in-process MVC; `ModuleBoundaryTest` uses JDK `jdeps` to check compiled business-module dependencies.

```text
modular-monolith/
  pom.xml  Dockerfile  README.md
  src/main/java/ir/atlasminds/monolith/
    MonolithApplication.java
    platform/{security,web,persistence}/
    modules/{auth,user,admin,consulting}/{api,application,domain,persistence,web}/
  src/main/resources/application.yml
  src/test/java/ir/atlasminds/monolith/
    FoundationIntegrationTest.java  ModuleBoundaryTest.java
```

## Prepared, not activated

`auth.api.RoleAdministration` is an empty interface reserved for the future Admin → Auth application contract. It has no methods, implementation, injection, authorization, behavior or compatibility guarantees. The intended dependency is Admin → Auth API only, with no cross-module repository or domain-entity use, no cycles and no internal HTTP. The `jdeps` test rejects other compiled cross-module dependencies, including internal packages; reflective access, runtime SQL, HTTP and other indirect coupling are not covered and require further enforcement/review as functionality is added.

`platform.persistence` and module persistence packages reserve places for configuration and implementations. No actual DataSource properties, pools, transaction managers, JDBC drivers, Hibernate, Liquibase runner, changelogs, connection attempts or schema initialization are configured. For a later phase, define separately named and externally configured URLs, users, secret references, pools and transaction managers for each of Auth, User, Admin and Consulting; preserve their independent database ownership and existing Liquibase histories. Choose exact property names, credentials delivery, startup/migration sequencing and failure semantics before activation. Assessment remains entirely independent with its own DB and Alembic. Startup requires no production database or secrets.

## Security and observability deferred

JWT signing/verification, RS256 keys, issuer/audience and claim validation, role conversion, refresh tokens, authorization, Admin/Auth integration and public API compatibility are **not implemented**. Integrate them only during the appropriate migration, preserving the Phase 1 contracts and FastAPI validation. No private keys, passwords or production credentials have been added. The deny-all foundation must not be treated as a replacement for the gateway or existing services. Structured JSON logs, business request logging, dependency readiness checks, a Prometheus registry/exporter and monitoring configuration are not implemented; the correlation ID appears in the existing console log pattern when a log occurs within a request.

## Configuration and operation

Only `MONOLITH_PORT` (default `8090`) and `MONOLITH_LOG_LEVEL` (default `INFO`) are application-specific environment settings. Health details are hidden. Build/run commands and deferred security/database configuration are documented in `modular-monolith/README.md`. No production secrets, database configuration, changesets, monitoring components, ingress routes, resource tuning or VPS deployment are present. Docker image runtime settings remain external; the port can be overridden through `MONOLITH_PORT` when deployment is later designed.

## Deferred decisions and preservation

The existing Auth, User, Admin and Consulting services, gateway, Eureka, FastAPI, frontend, databases and production deployment configuration remain unchanged. Database server consolidation, exact pool sizes, multi-database transactions and Liquibase wiring, module API signatures, edge replacement, security parity and operational resource budgets remain for later approved work. Validate the Docker image in an environment with an accessible Docker daemon before considering it deployable. Do not begin Phase 3 without explicit approval.

---

# Phase 3 — Auth Module Migration

This section records the implementation after Phase 2 and supersedes Phase 2 statements about Auth being absent, security being wholly deny-all, and database wiring being inactive. The earlier sections remain historical. **Status: implemented and tested in isolation; production compatibility and deployment remain unverified.**

## Implementation and scope

The existing standalone `auth-service` was used as the source for the Auth controllers, DTO validation, services, entities, repositories, configuration, role/token security, errors and messages. They now reside under `modular-monolith/src/main/java/ir/atlasminds/monolith/modules/auth/`: REST controllers in `web`, application services/DTOs/security/configuration in `application`, JPA entities and repositories in `persistence`, and domain enums in `domain`. The Auth exception advice is scoped to Auth controllers to avoid affecting future modules. No User, Admin, Consulting or FastAPI code was migrated. `auth.api.RoleAdministration` remains an empty, unused placeholder; a typed, authorized Admin-facing contract is future work.

Implemented capabilities include registration, login and Argon2 password verification, RS256 access-token issuance and validation, refresh rotation/reuse handling, logout/logout-all, password change/forgot/reset with the existing rate limiter and notifier behavior, and role/user-role management. The migrated `/api/v1/auth/**` controllers retain their source mappings, DTOs and error handlers. A scoped Auth security chain permits the same public Auth POSTs and enforces the source ADMIN rule and token authentication on remaining Auth routes; the second chain still denies non-health routes outside Auth. OpenAPI/Swagger endpoints are not exposed through this second chain; gateway behavior and edge-level filters remain outside this migration. No production traffic or gateway routing was changed.

## Database and configuration

Spring Boot's Auth-only DataSource and transaction manager use `AUTH_DB_HOST`, `AUTH_DB_PORT`, `AUTH_DB_NAME`, `AUTH_DB_USERNAME`, `AUTH_DB_PASSWORD` and `AUTH_DB_SCHEMA`; only the Auth database is configured. Hibernate uses `validate`, not schema creation. `spring.liquibase.enabled` is false by default, so application startup does not execute a migration. The original Auth changelog and i18n resources were copied byte-for-byte to the same classpath locations; `diff -qr` verified equality with the source files. No production database or Liquibase history was accessed or changed. Whether an actual existing PostgreSQL database validates successfully and its stored Liquibase checksums/history match remains **unverified**; rehearse using a restored isolated copy before any activation.

`JWT_PRIVATE_KEY_PATH` is required externally; issuer, audience, key ID and TTLs use the same environment variables/defaults as Auth: `JWT_ISSUER`, `JWT_AUDIENCE`, `JWT_KEY_ID`, `JWT_ACCESS_TOKEN_TTL`, `REFRESH_TOKEN_TTL` and `PASSWORD_RESET_TTL`. The existing source derives its verification public key from the configured RSA private key; it does not use a separate public-key path. Mail and reset settings are described in `modular-monolith/README.md`. No key or credential was copied. Port remains `MONOLITH_PORT` (default 8090), independent of the standalone service. A configured compatible database and key are now required to start this application; Phase 2's database-free startup statement no longer applies.

## JWT and security compatibility

The copied issuer generates RS256 JWTs with `kid`, `typ`, `sub`, `iss`, `aud`, `iat`, `exp`, `jti` and `roles`; it retains issuer/audience/subject checks, token TTL configuration, role conversion and refresh-token hashing/rotation behavior. No new token format or production key was generated. Tests validate tokens using the configured decoder and an independently constructed public-key decoder; actual standalone-issued tokens, production key material, and FastAPI's verifier have not been exercised. Matching source is not by itself proof of full live interoperability.

## Verification

- `JAVA_HOME=/usr/lib/jvm/jdk-24.0.1-oracle-x64 ./mvnw -o -B -ntp -f modular-monolith/pom.xml clean package`: **25 tests passed**. The tests use an H2 in-memory database with test-only create/drop schema and a freshly generated temporary RSA key; no existing database, production secrets, server socket or production service is used.
  - Integration tests cover registration, unsuccessful/successful login, persisted role assignment, RS256 claims and public-key verification, valid role access, ADMIN access, denial of non-admin access, missing/malformed/expired/incorrect-issuer/incorrect-signature tokens, refresh rotation and old-token reuse. Migrated unit tests cover registration, password operations, role rules, Argon2 and role conversion. Foundation and compiled module-boundary tests also pass.
  - Full Auth endpoint contract/error parity, PostgreSQL-specific constraints/locking and schema validation, existing refresh-token data, Liquibase history, independent FastAPI validation, SMTP delivery, real HTTP networking and Docker build/runtime are **not verified**. The environment denied access to the Docker daemon; no production readiness claim is made.

## Files and remaining work

New/modified work is confined to `modular-monolith/pom.xml`, `modular-monolith/README.md`, its `src/main` Auth packages, platform security/correlation integration and configuration, copied `src/main/resources/db/changelog` and `i18n`, and Auth/foundation tests under `src/test`. The prior standalone Auth service and its deployment files remain unchanged. `AGENT-README.md` is updated for this report. Runtime behavior of the other existing services and databases was not changed or verified in this environment.

Before controlled deployment, obtain isolated PostgreSQL and production-shaped test data, check source-versus-monolith response/error contracts and existing JWT/refresh compatibility, verify FastAPI against test-signed tokens, confirm Auth role/audit integration design, and exercise health/SMTP behavior. Overall health may report DOWN when the mail health indicator attempts an unconfigured SMTP connection; tests disable that indicator only in test configuration. Protect keys and ensure a deliberate single-writer/cutover and rollback plan. Gateway, Eureka and production routing remain intact. **Do not start Phase 4 without explicit approval.**
# Phase 4 — User module

## Final status and scope

**Implemented; partially verified.** The Phase 4 source migration and audit are complete; PostgreSQL and production compatibility remain **unverified**, so this is not a deployment or cutover approval. The standalone service is the reference, not the earlier report. Comparison covered every Java source in `user-service/src/main/java/ir/atlasminds/user`, all User configuration and changelogs, and the corresponding monolith code. Controller, request/response records, entity, `CurrentUser`, clock, business rules, repository methods and error handlers match after package relocation. Intentional differences are the scoped `GlobalExceptionHandler`, unique User repository bean name, explicit User transaction manager, shared JWT decoder/converter and module-specific security chain; see the corresponding files under `modular-monolith/src/main/java/ir/atlasminds/monolith/modules/user`. No extra User operations, filters or Auth business API were found in the standalone source.

The monolith replaces the standalone User process's public-key-path setting with the shared Auth verifier derived from the monolith's private key. It verifies the same RS256/issuer/audience/subject claims, but compatibility requires that the deployed Auth signing key corresponds to the public key previously configured in User; this has not been checked against production. Standalone Eureka registration, separate port, profile-specific logging and request-completion logs are not reproduced as User module features. The monolith platform filter now restores standalone UUID normalization for User request correlation IDs while leaving other routes' handling as before (`platform/web/CorrelationIdFilter.java`). Standalone User authenticated all non-health paths at its own process boundary; the monolith authenticates `/api/v1/users/**` and denies unrelated non-health paths, whose behavior is outside the migrated User API.

## Endpoint comparison

**Implemented; partially verified.** The same mappings, method-level restriction, DTO definitions and service checks are present in both `user-service/src/main/java/ir/atlasminds/user/controller/UserController.java` and `modular-monolith/src/main/java/ir/atlasminds/monolith/modules/user/web/controller/UserController.java`, with service and DTO sources in the adjacent `application` packages. Each endpoint requires a valid bearer JWT; `sub` is the authenticated UUID, never the request ID alone. Successful response `UserResponse` contains `id`, `authUserId`, `firstName`, `lastName`, `dateOfBirth`, `createdAt`, `updatedAt`.

| Method and path | Request and authorization | Success and relevant outcomes |
| --- | --- | --- |
| `POST /api/v1/users` | `CreateUserRequest` (`authUserId`, `firstName`, `lastName`, `dateOfBirth`); subject must equal `authUserId` | 201 `UserResponse` and `Location`; 403 owner mismatch, 409 duplicate, 422 age outside range |
| `GET /api/v1/users/{id}` | No body; profile owner or `ROLE_ADMIN`; lookup occurs before authorization | 200 `UserResponse`; 404 missing, 403 non-owner |
| `GET /api/v1/users/by-auth-id/{authUserId}` | No body; owner or `ROLE_ADMIN`; authorization occurs before lookup | 200 `UserResponse`; 403 non-owner, 404 missing |
| `GET /api/v1/users` | No body; `@PreAuthorize("hasRole('ADMIN')")` and service admin check | 200 page of `UserResponse`; 403 for non-admin. Defaults: size 20, sort `lastName`; maximum size 100; no custom filtering exists |
| `PUT /api/v1/users/{id}` | `UpdateUserRequest` (`firstName`, `lastName`, `dateOfBirth`); only owner, including for an admin caller | 200 `UserResponse`; 404 missing, 403 non-owner, 422 age outside range |
| `DELETE /api/v1/users/{id}` | No body; only owner, including for an admin caller | 204 empty; 404 missing, 403 non-owner |

Create/update require nonblank names of at most 100 characters, a non-null past birth date, and create requires a non-null UUID. Names are stripped and age defaults to 8–18 inclusive, calculated using the UTC clock. Validation returns 400 `VALIDATION_FAILED` with field errors; malformed JSON returns 400 `MALFORMED_JSON`, invalid UUID path returns 400 `INVALID_ARGUMENT`, missing/invalid authentication returns 401 `UNAUTHORIZED` and `WWW-Authenticate: Bearer`, and access failures return 403 `PROFILE_ACCESS_DENIED` or `FORBIDDEN`. Duplicate, missing and age failures use `USER_ALREADY_EXISTS`, `USER_NOT_FOUND`, `AGE_OUT_OF_RANGE`; unexpected exceptions use 500 `INTERNAL_SERVER_ERROR`. Errors are problem details with type, title, status, detail, instance, `isSuccess`, `errorCode` and correlation ID; see `application/exception/GlobalExceptionHandler.java` and `UserSecurityErrorHandler.java`. `UserMigrationIntegrationTest` exercises representative create/read/update/delete, duplicate, ownership, admin, input errors, pagination and correlation cases; `UserServiceTest` covers 17 isolated business cases. Complete byte-for-byte HTTP contract comparison against a running standalone instance is **unverified**.

## Security and boundaries

**Implemented; partially verified.** `modules/auth/application/config/JwtConfig.java` supplies the shared RS256 decoder, issuer, audience, timestamps and nonblank subject checks. `modules/user/application/config/UserSecurityConfig.java` reuses it and adds the standalone UUID subject check; the shared `JwtAuthenticationConverter` retains the existing `roles` claim without adding a prefix. Auth chain order 1, User order 2 and platform deny-all order 3 prevent route overlap. The method-level `@PreAuthorize` check and `CurrentUser` ownership checks remain in force. `UserMigrationIntegrationTest` exercises missing, malformed, expired, wrong-issuer, wrong-audience, invalid-signature and non-UUID tokens, unprefixed role rejection, owner/non-owner/admin checks and admin-only listing. `AuthMigrationIntegrationTest` exercises Auth registration/login, refresh, Auth authorization and an Auth-issued JWT on User. Tests use temporary RSA keys, so external issuer/key compatibility is **unverified**.

**Verified, with static-analysis limits.** `ModuleBoundaryTest` runs JDK `jdeps` against compiled classes, rejecting all User-to-Auth module dependencies and all unapproved cross-module dependencies. Inspection of User sources found no Auth repository/entity imports, HTTP clients or Auth implementation calls. The User module only consumes injected Spring Security infrastructure. `jdeps` cannot rule out reflective, dynamic, SQL or network coupling in general; no unnecessary Auth business API was introduced.

## Persistence and Liquibase

**Implemented; verified on H2 only.** `platform/persistence/AuthPersistenceConfig.java` and `UserPersistenceConfig.java` define distinct DataSources, entity-manager factories, repository scans and transaction managers. Auth retains the primary/default `transactionManager`; `UserService` explicitly selects `userTransactionManager`. Both default to Hibernate `validate`; User uses its independent schema and UTC JDBC setting. `application.yml` disables Liquibase and provides independent `AUTH_DB_*` and `USER_DB_*` settings. `IsolatedAuthTest` overrides both connections with separate in-memory H2 databases and uses `create-drop` only in tests. `PersistenceIsolationTest` verifies factory/DataSource and manager bindings, repository writes and rollback against both isolated databases. `UserMigrationIntegrationTest.serviceOperationsJoinTheirOwnTransactionsAndRollBack` verifies User creation and Auth registration join their respective transactions and do not write across databases.

**Verified locally; actual history unverified.** Original `user-service/src/main/resources/db/changelog/db.changelog-master.yaml` includes `changes/001-create-users.yaml` relative to the master. Both files are byte-identical under `modular-monolith/src/main/resources/user-db/changelog`. `UserChangelogIntegrityTest` parses both with Liquibase 5.0.3: one changeset, ID `001-create-users`, author `atlasminds`; no master `logicalFilePath`; matching V8 and V9 calculated checksums. The parsed original changeset path is `db/changelog/changes/001-create-users.yaml`, while the relocated path is `user-db/changelog/changes/001-create-users.yaml`. Since Liquibase identifies a changeset using its path as well as ID and author, the relocated copy has a different identity even when content/checksums match. No historical changeset was edited and automatic Liquibase execution is disabled. Existing PostgreSQL `DATABASECHANGELOG` filenames and stored checksum versions have not been inspected; do not enable the relocated changelog until an isolated restored database establishes the actual history and an explicit, reviewed logical-path or equivalent compatibility plan has been tested. The original path can depend on how the standalone migration was invoked, so local parser output alone does not prove the stored production filename.

## Tests and remaining verification

**Verified:** `JAVA_HOME=/usr/lib/jvm/jdk-24.0.1-oracle-x64 ./mvnw -o -B -ntp -f modular-monolith/pom.xml clean package` completed successfully on 2026-12-02: 49 tests, 0 failures, 0 errors, 0 skipped. This includes context startup, Auth and User MockMvc tests, User unit tests, H2 persistence/rollback isolation, module boundaries and Liquibase parsing/checksum comparison. The first audit test run passed 48 tests; the final run includes the additional service rollback test. No tests failed in these audit runs.

**Not implemented / unverified:** PostgreSQL integration and migration-history verification were not run: Docker daemon access was denied and no isolated PostgreSQL server was provisioned. H2 does not prove PostgreSQL column types, schema validation, constraints/indexes, transactions, migration behavior or existing data compatibility. No production database was accessed during this audit. Before any controlled deployment, restore representative Auth and User databases into isolated PostgreSQL instances; inspect schema and `DATABASECHANGELOG`, run `validate` and a separately reviewed nonproduction migration rehearsal, compare existing records and run end-to-end client/token contract tests using test keys. Verify correlation, pagination/sorting and error payloads through the real gateway and clients; coordinate a safe single-writer/cutover and rollback procedure separately. Live traffic, real key interoperability, concurrent production use and production readiness remain **unverified**.

## Files and preservation

**Verified within Git's tracked-file visibility.** This audit added `modular-monolith/src/test/java/ir/atlasminds/monolith/PersistenceIsolationTest.java` and `UserChangelogIntegrityTest.java`; modified `UserMigrationIntegrationTest.java`, `platform/web/CorrelationIdFilter.java`, and this Phase 4 section of `AGENT-README.md`; removed no files. The earlier Phase 4 work added the User module packages, `user-db/changelog`, persistence configurations, User tests and configuration within `modular-monolith`; the monolith also contains the preceding Phase 2/3 work. `git diff --name-only` and `git diff --cached --name-only` are empty; `git status --short` reports only untracked `AGENT-README.md` and `modular-monolith/` (153 nonignored files under the latter). Consequently Git does not provide a before/after diff for those untracked files. Tracked standalone User/Auth, Compose, Gateway, Eureka and FastAPI files show no staged or unstaged changes. No production routing or traffic switch was performed; actual external production state was not inspected.

## Complete implementation review

### Source-to-module map

The original Java package root is `user-service/src/main/java/ir/atlasminds/user/`. The destination root is `modular-monolith/src/main/java/ir/atlasminds/monolith/modules/user/`:

| Standalone package or component | Monolith destination | Evidence and responsibility |
| --- | --- | --- |
| `controller/UserController` | `web/controller/UserController` | The sole User controller and six endpoint mappings listed in Endpoint comparison. |
| `dto` | `application/dto` | `CreateUserRequest`, `UpdateUserRequest`, `UserResponse`; validation annotations and response fields. |
| `service/UserService` | `application/service/UserService` | Create, lookup, admin listing, update, delete, age and ownership rules. |
| `security/CurrentUser` | `application/security/CurrentUser` | Reads Spring Security authentication and checks the subject and admin authority. |
| `exception` | `application/exception` | Business exceptions, scoped REST advice, problem details and security error handler. |
| `entity/User` and `repository/UserRepository` | `persistence/entity/User` and `persistence/repository/UserRepository` | Profile mapping, timestamps and database access. |
| `config/DateTimeConfig` | `application/config/DateTimeConfig` | UTC clock for age calculation. |
| `config/JwtConfig`, `JwtProperties`, `SecurityConfig`, `security/JwtRoleAuthoritiesConverter` | `application/config/UserSecurityConfig`, shared Auth and platform security | User-specific filter chain and UUID check reuse the existing shared verifier and role converter; no second User token generator or decoder implementation. |
| `filter/CorrelationIdFilter` | `platform/web/CorrelationIdFilter` | Shared filter implements User-route correlation-ID normalization; standalone request-completion logging is not reproduced. |

`api` and `domain` each contain only `package-info.java`: they reserve locations for public typed contracts and domain rules respectively, but no User API or separate domain classes are currently implemented. `application` holds use cases, DTOs, principal access and exceptions; business rules currently reside in `UserService`. `persistence` owns the JPA entity and repository, and `web` contains the thin REST controller. No public User contract exposes entities. `ModuleBoundaryTest.compiledModuleDependenciesFollowTheApprovedDirection` rejects User bytecode dependencies on Auth internals or any other Auth package. User makes no Auth business API call; it receives the shared `JwtDecoder` and `JwtAuthenticationConverter` as Spring Security infrastructure. Inspection found no User cross-module repository/entity imports or internal HTTP calls; the boundary test cannot detect all dynamic coupling.

### Database settings and changelog configuration

`modular-monolith/src/main/resources/application.yml` defines `USER_DB_HOST` (default `localhost`), `USER_DB_PORT` (`5432`), `USER_DB_NAME` (`atlasminds_user`), `USER_DB_SCHEMA` (`public`), and `USER_DB_USERNAME` and `USER_DB_PASSWORD` (no defaults). It also requires separate `AUTH_DB_USERNAME`, `AUTH_DB_PASSWORD` and `JWT_PRIVATE_KEY_PATH` for the running monolith; `AUTH_DB_HOST`, `AUTH_DB_PORT`, `AUTH_DB_NAME`, and `AUTH_DB_SCHEMA` default to `localhost`, `5432`, `atlasminds_auth`, and `public`. `JWT_ISSUER` and `JWT_AUDIENCE` have defaults shown in that file. `platform/persistence/UserPersistenceConfig.java` binds `app.datasource.user` to a dedicated DataSource, scans only User repositories and entities, and supplies `userEntityManagerFactory` and `userTransactionManager`; Auth has separate counterparts in `AuthPersistenceConfig.java`. User service methods name their manager explicitly. `spring.jpa.hibernate.ddl-auto` defaults to `validate`, while the test-only `IsolatedAuthTest` changes it to `create-drop` for two distinct H2 in-memory databases.

The copied User master is `modular-monolith/src/main/resources/user-db/changelog/db.changelog-master.yaml`, corresponding to classpath resource `classpath:user-db/changelog/db.changelog-master.yaml`; its relative include is `changes/001-create-users.yaml`. **This is its resource location, not a configured User Liquibase change-log property:** the configured `spring.liquibase.change-log` points instead to Auth's `classpath:db/changelog/db.changelog-master.yaml`, and `spring.liquibase.enabled` is `false`. No User Liquibase runner is configured. See Persistence and Liquibase for parsed changeset paths, equal local V8/V9 checksums, and the unknown existing database history. No production or existing User database compatibility follows from the H2 test results.

### Security implementation

`modules/auth/application/config/JwtConfig.java` builds the shared `NimbusJwtDecoder` with RS256, a public key derived from the configured RSA private key, issuer, audience, default timestamp and nonblank subject validators. `modules/user/application/config/UserSecurityConfig.java` wraps that decoder for User requests and rejects a subject that `UUID.fromString` cannot parse; it does not issue tokens. The Auth `SecurityConfig` supplies the shared converter and `JwtRoleAuthoritiesConverter` maps `roles` without a prefix. `application/security/CurrentUser.java` obtains `Authentication.getName()` from `SecurityContextHolder` and compares it with the profile's `authUserId`; it does not treat the request's UUID as proof of identity. The Endpoint comparison above specifies each route's owner/admin rule. `AuthMigrationIntegrationTest.registrationLoginJwtRolesAndRefreshUseIsolatedPersistence` checks a monolith-issued Auth token on User; tokens from the independent standalone Auth service and its actual configured signing keys are not tested.

### Exact test evidence

The recorded 2026-12-02 command and 49/49 result are in Tests and remaining verification above; `/tmp/zango-phase4-audit-final.log` recorded each class, with zero failures, errors or skipped tests. The following methods are the exact tests in that successful run; paths are relative to `modular-monolith/src/test/java/ir/atlasminds/monolith/`:

- `UserMigrationIntegrationTest.java`: `profileAccessAndDatabasesRemainIsolated`, `userRoutesRejectMissingInvalidAndNonUuidSubjects`, `requestValidationAndAgeErrorsKeepTheirContract`, `paginationAndCorrelationIdsFollowUserServiceBehavior`, `serviceOperationsJoinTheirOwnTransactionsAndRollBack`.
  - `modules/user/application/service/UserServiceTest.java`: `createSavesTrimmedProfile`, `createRejectsDuplicateAuthUserId`, `createRejectsAnotherUsersAuthId`, `createRejectsTooYoung`, `createRejectsTooOld`, `createAcceptsBoundaryAges`, `getByIdThrowsWhenMissing`, `getByAuthUserIdReturnsProfile`, `getByAuthUserIdHidesAnotherProfile`, `getByIdHidesAnotherProfile`, `adminCanReadAnotherProfileButCannotChangeIt`, `listIsRestrictedToAdministrators`, `getByAuthUserIdThrowsWhenMissing`, `updateChangesProfileButNotAuthUserId`, `updateRejectsAgeOutOfRange`, `deleteRemovesExistingUser`, `deleteThrowsWhenMissing`.
  - `PersistenceIsolationTest.java`: `repositoriesAndRollbackUseTheirOwnPersistenceUnits`. `UserChangelogIntegrityTest.java`: `relocationPreservesContentButChangesLiquibaseIdentity`. `ModuleBoundaryTest.java`: `compiledModuleDependenciesFollowTheApprovedDirection`.
  - `AuthMigrationIntegrationTest.java`: `registrationLoginJwtRolesAndRefreshUseIsolatedPersistence`, `protectedRoutesRejectMissingAndMalformedTokens`. `FoundationIntegrationTest.java`: `healthAndReadinessAreAvailableWithIsolatedDatabase`, `unimplementedRoutesAreDeniedAndCorrelationIsMaintained`, `invalidCorrelationIdIsReplaced`.
  - `modules/auth/application/service/RegistrationServiceTest.java`: `registersUserCredentialAndDefaultRole`, `rejectsAnExistingIdentifierBeforePersistence`, `failsBeforePersistenceWhenDefaultRoleIsMissing`, `translatesConcurrentUniqueViolationToDuplicateIdentifier`.
  - `modules/auth/application/service/PasswordServiceTest.java`: `changesTheAuthenticatedUsersPasswordAndRevokesRefreshTokens`, `rejectsAPasswordChangeWhenTheCurrentPasswordDoesNotMatch`, `requestsResetWithoutRevealingAMissingEmail`, `storesOnlyTheResetTokenHashAndKeepsTheRawTokenOutOfTheResponse`, `limitsResetRequestsBeforeLookingUpTheAccount`, `rejectsAConsumedResetToken`.
  - `modules/auth/application/service/RoleServiceTest.java`: `rejectsADuplicateRoleAssignment`, `assignsARoleOnceInsideThePersistenceCall`, `refusesToDeleteARoleThatIsStillAssigned`, `refusesToRevokeTheLastActiveAdministrator`, `allowsRevocationWhenAnotherActiveAdministratorExists`, `refusesRenamingTheAdminRoleWhenActiveAdministratorsExist`, `storesANewRoleByItsDatabaseName`.
  - `modules/auth/application/security/JwtRoleAuthoritiesConverterTest.java`: `mapsRoleClaimsWithoutAddingAnotherPrefix`. `modules/auth/application/config/PasswordEncoderTests.java`: `encodesWithArgon2idAndVerifiesThroughMatches`.

Integration tests use separate `jdbc:h2:mem:auth_test` and `jdbc:h2:mem:user_test` URLs in PostgreSQL compatibility mode, H2 `PUBLIC` schema, test-only schema creation and a temporary RSA key (`IsolatedAuthTest.java`). Unit tests use mocks. Security coverage includes missing/malformed tokens, wrong issuer/audience, expiry, altered signature, invalid subject and role prefix, admin/owner/non-owner access; the API tests cover CRUD outcomes, duplicate profile, missing profile, invalid input and pagination limits. They do not compare every response against a running standalone service, test actual production tokens, or exercise PostgreSQL. The earlier audit attempted `docker info` and received permission denied; no PostgreSQL integration, Docker build/runtime, live gateway or production test was executed. No tests were rerun during this documentation-only review.

### Important Phase 4 files

- **User implementation:** `modules/user/web/controller/UserController.java`; `modules/user/application/{config/DateTimeConfig.java,service/UserService.java,security/CurrentUser.java,dto/,exception/}`; `modules/user/persistence/{entity/User.java,repository/UserRepository.java}`. These paths are under `modular-monolith/src/main/java/ir/atlasminds/monolith/` and include copied/adapted standalone sources.
  - **Database and Liquibase resources:** `modular-monolith/src/main/java/ir/atlasminds/monolith/platform/persistence/{AuthPersistenceConfig.java,UserPersistenceConfig.java}`; copied `modular-monolith/src/main/resources/user-db/changelog/db.changelog-master.yaml` and `changes/001-create-users.yaml`.
  - **Security integration:** `modular-monolith/src/main/java/ir/atlasminds/monolith/modules/user/application/config/UserSecurityConfig.java`, `platform/security/SecurityConfig.java`, `platform/web/CorrelationIdFilter.java`; existing shared Auth `application/config/{JwtConfig,SecurityConfig}.java` and `application/security/JwtRoleAuthoritiesConverter.java` are consumed.
  - **Configuration:** `modular-monolith/src/main/resources/application.yml`; the separate Maven application and dependency configuration is `modular-monolith/pom.xml`.
  - **Tests:** `UserMigrationIntegrationTest.java`, `PersistenceIsolationTest.java`, `UserChangelogIntegrityTest.java`, `ModuleBoundaryTest.java`, `AuthMigrationIntegrationTest.java`, `FoundationIntegrationTest.java`, `IsolatedAuthTest.java`, and `modules/user/application/service/UserServiceTest.java` under the test root identified above.
  - **Documentation:** `modular-monolith/README.md` and the Phase 4 section of `AGENT-README.md`. Git sees the entire monolith and this report as untracked, so individual added/modified classifications within those paths cannot be verified using Git history.

### Preserved components and evidence limits

`git status --short` reports only untracked `AGENT-README.md` and `modular-monolith/`; both staged and unstaged tracked-file name diffs are empty. Thus the tracked standalone User service, standalone Auth service, Admin and Consulting services, Gateway and Eureka, FastAPI assessment service, frontend, production Compose and deployment configuration have no local tracked changes. The Phase 4 work did not intentionally change the monolith Auth business implementation; because the whole monolith is untracked, Git cannot independently prove a before/after diff for that module. Shared persistence/security wiring and Auth integration tests were changed at monolith platform/test level. No production database or traffic was accessed or modified in the recorded work; Git cannot verify external production state.

### Verification checklist and completion

| Item | Classification | Evidence or remaining work |
| --- | --- | --- |
| PostgreSQL compatibility | **Not verified** | Only H2 executed; Docker daemon unavailable. |
| Existing database schema compatibility | **Not verified** | Hibernate `validate` was not run against an isolated restored PostgreSQL schema. |
| Liquibase history and checksum compatibility | **Not verified** | Local source-copy V8/V9 calculated checksums match; existing `DATABASECHANGELOG` rows and stored checksum versions were not inspected. |
| Changelog path and `logicalFilePath` compatibility | **Not verified** | Local parser demonstrates differing paths and no master logical path; actual stored filename and any migration strategy require isolated history verification. |
| Existing production data compatibility | **Not verified** | No production or restored production-shaped data was read. |
| JWT compatibility with standalone Auth | **Not verified** | Monolith-generated test-key JWTs passed; independent standalone issuer and deployed key pair were not exercised. |
| API behavior parity | **Not verified** | Source comparison and representative MockMvc tests support partial parity; no full running-service/client contract comparison was performed. |
| Docker build and runtime | **Not verified** | The Maven package passed, but Docker build and container startup were not executed. |
| Production deployment | **Not verified** | No cutover, live traffic or production readiness validation occurred. |

The User module migration is **complete at the implementation and isolated-audit level**: source capabilities, authorization, independent persistence configuration and representative behavior are implemented and tested. Production readiness is **not established**; PostgreSQL/schema/history, independently issued JWTs, full external API parity and deployment remain open verification gates. This report stops at Phase 4.

# Phase 5 — Admin module

## Status and scope

**Implemented; partially verified.** The standalone Admin source under `admin-service/src/main` was compared with the migrated `modular-monolith/src/main/java/ir/atlasminds/monolith/modules/admin`. Admin routes, role orchestration, audit model and query functionality are implemented in the monolith. Admin-to-Auth HTTP communication is eliminated inside the monolith: Admin calls the typed `auth.api.RoleAdministration` contract. Standalone services and deployment routing were not changed. Phase 5 is complete at the implementation and isolated-test level, not production-ready; PostgreSQL, production keys, complete external API parity, Docker and deployment remain **not verified**.

## Source mapping and endpoints

Original `admin/role` controllers map to `modules/admin/web/controller/{RoleController,UserRoleController}` and their service/DTOs to `application/service/RoleAdministrationService` and `application/dto/role`. Original `admin/audit` maps to `web/controller/AuditLogController`, `application/{dto/audit,query,service,exception}`, `domain` enums/rules, and `persistence/{entity,repository}`. Original error handlers and caller context are under `application/{exception,integration}`. The standalone REST Auth client is replaced by a typed in-process adapter; the platform provides shared JWT/correlation infrastructure. Admin `api` remains a package marker because no other module needs a public Admin business contract. Standalone Eureka registration, separate listener, HTTP transport failures and independent Swagger/actuator exposure are not module-level operations.

All nine routes below require a valid bearer token with a UUID subject and `ROLE_ADMIN`; they use the existing DTOs and error handlers. Evidence: the three migrated controllers and `AdminSecurityConfig`.

| Method and path | Request / behavior | Success |
| --- | --- | --- |
| `GET /api/v1/admin/roles` | List Auth-owned role definitions; no audit record | 200 list of `{id,name,description}` |
| `POST /api/v1/admin/roles` | `CreateRoleRequest`: name, optional description/reason; audited | 201 role |
| `PUT /api/v1/admin/roles/{roleId}` | `UpdateRoleRequest`: name, optional description/reason; audited | 200 role |
| `DELETE /api/v1/admin/roles/{roleId}` | `ReasonRequest`; audited | 204 |
| `GET /api/v1/admin/users/{userId}/roles` | Read user role names; no audit record | 200 `{userId,roles}` |
| `POST /api/v1/admin/users/{userId}/roles` | `AssignRoleRequest`: roleId and reason; audited | 204 |
| `DELETE /api/v1/admin/users/{userId}/roles/{roleId}` | `ReasonRequest`; audited | 204 |
| `GET /api/v1/admin/audit-logs` | Optional administratorId/action/targetType/targetId/result/from/to, page and size; descending creation time and ID | 200 paged audit response |
| `GET /api/v1/admin/audit-logs/{auditId}` | Read one audit record | 200 audit response |

Role names must match `ROLE_[A-Z0-9_]+` and be at most 100 characters, descriptions at most 255, reasons at most 500; assign/revoke/delete require a nonblank reason. Audit page defaults to 0, size 20, maximum 100; targetId requires targetType and an inverted time range is rejected. Bad inputs return 400; missing/invalid token 401, non-admin 403, missing resources 404, and duplicate role/assignment, role in use and last-admin rejection 409. `AdminExceptionHandler`, `AdminSecurityErrorHandler` and the copied message resources preserve problem-detail structure, correlation ID and localized error mapping. Representative responses and errors were checked with MockMvc; complete external wire-level parity is **not verified**.

## Auth API, security and boundaries

**Implemented.** `modules/auth/api/RoleAdministration.java` defines typed `Role`, `UserRoles`, failure codes and `listRoles`, `findUserRoles`, `createRole`, `updateRole`, `deleteRole`, `assignRole`, `revokeRole`. `modules/auth/application/service/RoleAdministrationAdapter.java` invokes the existing transactional `RoleService` and translates known Auth exceptions into contract failures. Admin's `application/integration/AuthRoleClient` is an in-process typed adapter, not an HTTP client; it converts contract data into existing Admin DTOs and localizes known rejected outcomes to the former Auth problem codes. Auth retains role/user persistence and last-admin rules. `RoleAdministrationService` records failures using its existing audit metadata semantics. Removing transport means connection-not-sent and lost-HTTP-response scenarios no longer arise as network events; an unexpected in-process Auth failure is reported as the existing unknown-outcome 504 and audited as UNKNOWN. This is an architectural difference, not proof that an operation cannot have committed before an unexpected failure.

`AdminSecurityConfig` reuses Auth's RS256 `JwtDecoder` and role converter, adds the standalone UUID subject requirement, and enforces `ROLE_ADMIN`. Filter order is Auth 1, User 2, Admin 3, platform deny-all 4. `platform/web/CorrelationIdFilter` canonicalizes Admin request UUIDs consistently with standalone Admin while preserving existing User and other-route handling. `ModuleBoundaryTest.compiledModuleDependenciesFollowTheApprovedDirection` permits Admin-to-Auth only in `auth.api`, disallows other cross-module compiled dependencies and checks Admin bytecode for common HTTP client types. Reflection, arbitrary dynamic coupling and external behavior cannot be proven absent by `jdeps` alone.

## Database, changelog and audit

**Implemented; isolated H2 verification only.** `platform/persistence/AdminPersistenceConfig.java` defines a separate Admin DataSource, entity-manager factory, repository scan and `adminTransactionManager`; custom `AuditLogSearchImpl` explicitly injects the Admin persistence unit. Audit services explicitly select that manager. Set `ADMIN_DB_HOST` (default `localhost`), `ADMIN_DB_PORT` (`5432`), `ADMIN_DB_NAME` (`atlasminds_admin`), `ADMIN_DB_SCHEMA` (`public`), `ADMIN_DB_USERNAME` and `ADMIN_DB_PASSWORD` (no defaults). Auth and User retain separate persistence units. Hibernate defaults to `validate`; `IsolatedAuthTest` overrides all three with distinct H2 databases and test-only `create-drop`.

The original `admin-service/src/main/resources/db/changelog/db.changelog-master.yaml` and `changes/001-create-admin-audit-logs.yaml` are byte-identical copies at `modular-monolith/src/main/resources/admin-db/changelog/`. The master includes the change file relative to itself; its single changeset is `001-create-admin-audit-logs` by `atlasminds`, with no master `logicalFilePath`. `AdminChangelogIntegrityTest.relocationPreservesContentButChangesLiquibaseIdentity` parses both using Liquibase 5.0.3 and verifies matching V8 and V9 calculated checksums but different paths: `db/changelog/changes/001-create-admin-audit-logs.yaml` versus `admin-db/changelog/changes/001-create-admin-audit-logs.yaml`. The changeset assumes PostgreSQL features including `jsonb`, timestamp with time zone, check constraints and indexes. Automatic Liquibase remains disabled and no Admin runner is configured. Matching checksums do not establish matching identity or history; actual PostgreSQL `DATABASECHANGELOG` filenames/checksums and schema compatibility remain **not verified**. Do not activate the relocated changelog on an existing database without an independently reviewed history and logical-path strategy.

**Audit implemented; partially verified.** `AdminAuditLog` retains administrator, action, target type/ID, reason, result, source IP, correlation ID, metadata and timestamps. The five actions are `ROLE_CREATED`, `ROLE_UPDATED`, `ROLE_DELETED`, `ROLE_ASSIGNED`, `ROLE_REVOKED`. For a mutation, `recordAttempt` commits `PENDING` before Auth is called; success/failure is finalized in a separate Admin transaction with target and outcome metadata. Reads are not audited. Auth is not called if recording the attempt fails; finalization failure is logged/metered, does not undo an Auth outcome and can leave PENDING for `AuditPendingMonitor` and manual review. Known Auth rejections record FAILURE/REJECTED; unexpected Auth failure records FAILURE/UNKNOWN. The behavior deliberately does not make Auth and Admin databases one distributed transaction. H2 tests exercise success, rejection, pending transitions, actor/target/correlation, search/detail and rollback; PostgreSQL JSON, constraints, indexes and concurrent-failure behavior remain **not verified**.

## Test results

**Verified on 2026-12-02:** `JAVA_HOME=/usr/lib/jvm/jdk-24.0.1-oracle-x64 ./mvnw -o -B -ntp -f modular-monolith/pom.xml clean package` completed with 77 tests, 0 failures, 0 errors, 0 skipped. The expected ERROR log in `RoleAdministrationServiceTest.authSuccessIsReturnedWhenAuditFinalizationFails` is from its deliberate mocked finalization failure. The exact Admin-specific tests run were:

- `AdminMigrationIntegrationTest`: `rolesAssignmentsAndAuditUseSeparateDatabases`, `adminRoutesEnforceTokenValidationAndInputErrors`, `lastAdministratorProtectionIsEnforcedAndAudited`, `adminAuditServiceJoinsAdminTransactionAndRollsBack`, `auditAttemptsPersistPendingThenFinalize`.
- `modules/admin/application/service/RoleAdministrationServiceTest`: `createPersistsTheAttemptBeforeCallingAuth`, `authIsNotCalledWhenTheAttemptCannotBeStored`, `confirmedRejectionIsStoredAsFailure`, `connectionFailureBeforeSendIsNotSent`, `unknownOutcomeIsNotDescribedAsRejection`, `authSuccessIsReturnedWhenAuditFinalizationFails`, `readsDoNotWriteAuditRecords`. The transport-failure cases exercise retained orchestration classifications with mocks, not an actual internal network call.
- `modules/admin/application/service/AuditLogQueryServiceTest`: `listUsesDatabasePaginationSortedByTheRepository`, `emptyPageReportsZeroTotalPages`, `targetIdRequiresTargetType`, `equalBoundsAreAnEmptyRange`, `reversedBoundsAreRejected`, `pageAndSizeBoundsAreRejectedBeforeQuerying`, `missingRecordIsNotFound`, `getReturnsTheStoredRecord`.
- `modules/admin/domain/AdminAuditLogTest`: `roleCreationStartsPendingWithoutATarget`, `assignRequiresANonBlankReason`, `successfulRoleCreationStoresTheReturnedRoleId`, `successfulRoleCreationWithoutARoleIdIsRejected`, `failureCanRemainWithoutATargetAndCannotBeFinalizedTwice`, `otherActionsRequireATargetAndDoNotReplaceIt`.
- `AuditPendingMonitorTest.reportsStaleAttemptsWithoutChangingThem`, `AdminChangelogIntegrityTest.relocationPreservesContentButChangesLiquibaseIdentity`, and `ModuleBoundaryTest.compiledModuleDependenciesFollowTheApprovedDirection`.

The build also ran the existing Auth, User, foundation, persistence-isolation and User changelog tests. Admin integration tests cover every migrated route, token signature/expiry/issuer/audience/subject/roles, validation, missing resources, conflicts, last-admin protection and audit persistence across three H2 databases. Role/assignment failures and database counts are checked; exhaustive client parity and real PostgreSQL behavior are not. PostgreSQL integration and Docker build/runtime were not executed; the earlier Docker daemon access attempt was denied. No production credentials or databases were used.

## Files and preservation

**Added/copied:** `modules/admin/{web,application,domain,persistence}` implementation, `platform/persistence/AdminPersistenceConfig.java`, `modules/auth/application/service/RoleAdministrationAdapter.java`, `src/main/resources/admin-db/changelog/`, and Admin-specific integration, service/domain and changelog tests under `modular-monolith/src/test`. **Modified:** `modules/auth/api/RoleAdministration.java`, platform security/correlation wiring, `src/main/resources/application.yml` and i18n bundles, `IsolatedAuthTest`, `FoundationIntegrationTest`, `ModuleBoundaryTest`, `modular-monolith/README.md`, and this appended Phase 5 section. No standalone service or production deployment file was intentionally modified; no files were removed. `git status --short` shows only untracked `AGENT-README.md` and `modular-monolith/`; tracked staged/unstaged diffs are empty. Since both work products are untracked, Git does not supply a per-file before/after history within them. Standalone Admin/Auth/User, Admin/Consulting deployment, Gateway, Eureka, FastAPI, frontend, Compose and production traffic were not changed in this work; external production state was not inspected.

Remaining gates: verify restored isolated PostgreSQL schemas and Liquibase history/logical paths; exercise existing data, actual standalone Auth-signed tokens and full API/error contracts; test Docker/runtime and operational cutover separately. **Production readiness: not verified.** No Phase 6 work was started.

# Phase 6 — Consulting module

## Status and source mapping

**Implemented, partially verified:** the standalone `consulting-service/src/main/java/ir/atlasminds/consulting` controllers, services, DTOs, domain enums, entities, repositories, tenant guard and exception handling are copied to `modular-monolith/src/main/java/ir/atlasminds/monolith/modules/consulting`. The original `controller` maps to `web/controller`; `service`, `dto`, `security/TenantAccessGuard` and `exception` map to `application`; `domain/enums` maps to `domain/enums`; `domain/entity` and `repository` map to `persistence/entity` and `persistence/repository`. The advice is scoped to Consulting controllers and service transaction annotations explicitly select `consultingTransactionManager`. `api` contains no new business contract because no other module is shown to need one. Source inspection does not prove full runtime API parity.

## HTTP contract

All paths start with `/api/v1/consulting`; request and response records and field validation remain in `application/dto`, and controllers remain in `web/controller`. All routes require an authenticated UUID-subject token. Unless noted, successful calls return 200; `@Valid` applies to the request bodies except report signing, matching the source. No pageable argument occurs in these controllers.

| Method and path | Request / response and additional behavior |
|---|---|
| POST `/orgs` | `CreateOrganizationRequest` → `OrganizationResponse`, 201; creates creator membership. |
| GET `/orgs/{orgId}` | `OrganizationResponse`. |
| POST `/orgs/{orgId}/invites` | `CreateInviteRequest` → `InviteResponse`, 201; clinic-admin membership required. |
| POST `/invites/{token}/accept` | `OrganizationMemberResponse`; checks invite and membership. |
| GET `/orgs/{orgId}/members` | List of `OrganizationMemberResponse`; active membership required. |
| GET `/me/memberships` | Current subject's membership list. |
| GET `/me/examinee` | `StudentExamineeResponse`. |
| POST `/orgs/{orgId}/examinees` | `CreateExamineeRequest` → `ExamineeResponse`, 201; active membership required. |
| GET `/orgs/{orgId}/examinees` | List of `ExamineeResponse`; active membership required. |
| GET `/examinees/{id}` | `ExamineeResponse`; checks relevant identity or membership. |
| POST `/examinees/{id}/consents` | `ConsentRequest` → `ConsentResponse`, 201. |
| PUT `/sessions/{sessionId}/family-context` | `FamilyContextRequest` → `FamilyContextResponse`. |
| POST `/sessions/{sessionId}/quality` | `SessionQualityRequest` → `SessionQualityResponse`, 201. |
| PUT `/reviews/{kind}/{targetId}` | `SaveReviewRequest` → `ItemReviewResponse`; revision conflicts return 409. |
| GET `/reviews/{kind}/{targetId}` | `ItemReviewResponse`; `targetVersion` defaults to `1.0`. |
| GET `/reviews/queue` | List of `QueueItemResponse`. |
| POST `/resolutions` | `SaveResolutionRequest` → `ResolutionResponse`, 201. |
| POST `/reports` | `CreateReportRequest` → `ClinicalReportResponse`, 201; active membership and related-record checks. |
| GET `/orgs/{orgId}/reports/pending` | List of `ClinicalReportResponse`; active membership required. |
| POST `/reports/{reportId}/sign` | `SignReportRequest` → `ClinicalReportResponse`; membership and active consent required. |
| GET `/parent/reports` | List of `ParentReportSummaryResponse`. |
| GET `/parent/reports/{reportId}` | `ParentReportResponse`; parent ownership, active consent and signature required. |
| GET `/export` | String output; `format` defaults to `json`; controller declares JSON and CSV media types. |

`ConsultingExceptionHandler` produces ProblemDetail responses including `isSuccess`, `errorCode` and correlation ID: validation/type/JSON errors 400, authentication 401, access 403, missing records 404, duplicates/revision/unsigned reports 409, business rules 422 and unexpected errors 500. The precise per-flow checks are in the four application services; their presence should not be read as stronger authorization than the standalone implementation provides.

## Security, dependencies and observability

`ConsultingSecurityConfig` is chain order 4 after Auth 1, User 2 and Admin 3, before platform deny-all 5. It uses the shared Auth `JwtDecoder` and `JwtAuthenticationConverter`; the decoder verifies RS256, issuer, audience and timestamp and the Consulting chain additionally checks that `sub` parses as UUID. Tenant roles are checked against Consulting membership records, not another module. The standalone Consulting converter also adds a `ROLE_`-prefixed authority for unprefixed JWT roles; the shared Auth converter does not. No Consulting `@PreAuthorize` role use was found, but this authority-level difference and real standalone-issued tokens remain unverified compatibility concerns. There is no second token generator or decoder configuration.

The copied code has no Auth, User or Admin business API, repository or entity dependency and no identified outbound business HTTP client; IDs of external users and assessment sessions are stored as identifiers. Eureka registration from the standalone application's configuration is not migrated. Accordingly no external business integration, timeout, retry or network failure policy was found to reproduce; real-world integration remains unverified. `ModuleBoundaryTest` uses compiled `jdeps` output to reject cross-module implementation dependencies and HTTP client classes in Admin and Consulting; static analysis does not prove the absence of reflective, dynamic, SQL or network coupling. The platform correlation filter sets the response header and MDC and logs Consulting request completion; it preserves canonical UUID input behavior for Consulting.

## Persistence and Liquibase

`platform/persistence/ConsultingPersistenceConfig.java` defines `consultingDataSource`, a Consulting-only repository scan, `consultingEntityManagerFactory` with persistence unit `consulting`, and `consultingTransactionManager`. The independent `app.datasource.consulting` properties use `CONSULTING_DB_HOST` (default `localhost`), `CONSULTING_DB_PORT` (5432), `CONSULTING_DB_NAME` (`atlasminds_consulting`), `CONSULTING_DB_USERNAME` and `CONSULTING_DB_PASSWORD` (required), and `CONSULTING_DB_SCHEMA` (default `public`). Hibernate defaults to `validate`, UTC JDBC time, and open-in-view is disabled. These properties do not make cross-database transactions atomic.

Service write and read-only annotations retain their source boundaries while explicitly choosing the Consulting manager. Organizations and their creator membership are saved together; invite tokens are hashed before storage and acceptance checks expiry, use and duplicate membership. Examinee, consent, quality, review/history, resolution and report rules are copied, including duplicate checks, review revision conflicts, parent ownership and consent. No concurrency guarantee beyond the original code and database constraints is claimed.

The original `consulting-service/src/main/resources/db/changelog/db.changelog-master.yaml` and its eight relative `changes/001` through `008` files are copied byte-for-byte to `modular-monolith/src/main/resources/consulting-db/changelog/`; the corresponding classpath master is `classpath:consulting-db/changelog/db.changelog-master.yaml`. Both masters declare PostgreSQL and H2 text type properties. The eight changesets have author `atlasminds` and IDs matching their respective filenames. No `logicalFilePath` is declared in these files. `ConsultingChangelogIntegrityTest` compares the files, parsed IDs/authors and Liquibase V8/V9 checksums, and shows changed parsed file identities after relocation. Automatic Liquibase execution is disabled; this classpath location is documentation, not a configured automatic runner. Existing `DATABASECHANGELOG` entries, checksums under the deployed Liquibase version, PostgreSQL schema and production data are unavailable and compatibility is not established. Do not run relocated migrations against existing databases without an independently validated history and path strategy.

## Files and preserved systems

Added/copied Consulting module implementation, `platform/persistence/ConsultingPersistenceConfig.java`, `consulting-db/changelog/`, the copied Consulting service and controller unit tests, `ConsultingMigrationIntegrationTest` and `ConsultingChangelogIntegrityTest`. Modified monolith platform security order and correlation logging, `application.yml`, `IsolatedAuthTest`, `FoundationIntegrationTest`, `ModuleBoundaryTest`, and `modular-monolith/README.md`; this section was appended. No files were removed. The standalone Consulting, Auth, User and Admin services, Gateway, Eureka, FastAPI assessment, frontend, Docker Compose and deployment configuration were not intentionally changed; no production database, secret or traffic was accessed. The pre-existing monolith and agent report are untracked, so Git alone cannot prove their individual pre-phase diffs.

## Verification and remaining gates

`JAVA_HOME=/usr/lib/jvm/jdk-24.0.1-oracle-x64 ./mvnw -o -B -ntp -f modular-monolith/pom.xml clean package` completed successfully: **123 tests, 0 failures, 0 errors, 0 skipped**. The preceding run had one failed test because its deliberately invalid validation fixture omitted fields needed for JSON deserialization; the fixture was corrected and the complete build rerun. `ConsultingMigrationIntegrationTest.tokenValidationAndTenantAuthorization` exercises missing/malformed/forged/expired/wrong-issuer/wrong-audience/non-UUID tokens, accepted token, tenant denial and validation. `organizationCreationAndDatabaseRollbackStayIsolated` exercises creator membership, Consulting repository rollback and counts in the other three databases. The tests use four separate H2 in-memory databases in PostgreSQL mode, Hibernate `create-drop`, disabled Liquibase and a generated temporary RSA test key.

The copied standalone service tests comprise `ClinicalReportServiceTest` (11), `OrganizationServiceTest` (5), `ItemReviewServiceTest` (4), and `ExamineeServiceTest` (9); the copied mocked-controller tests are `ClinicalReportControllerTest` (6), `OrganizationControllerTest` (4), and `ItemReviewControllerTest` (4). These exercise representative success, duplicates, revision conflicts, identity and consent handling, input validation and error responses. `ConsultingChangelogIntegrityTest.copiedChangelogsRetainChecksumsButChangeIdentity` checks all copied files and parsed changesets; `ModuleBoundaryTest.compiledModuleDependenciesFollowTheApprovedDirection` runs the dependency check. The same build executed existing Auth, User, Admin, foundation, persistence isolation and Liquibase tests. These results do not show exhaustive endpoint, access or concurrent behavior coverage.

PostgreSQL, restored schema/data, real Liquibase history/checksums and logical paths, standalone Auth token interoperability, complete endpoint and error parity, concurrency, Docker build/runtime and production deployment remain **not verified**. H2 does not establish PostgreSQL compatibility. In particular, not every endpoint or authorization branch has an integration test; copied controller tests use mocked services. Production readiness is **not established** and no traffic cutover is included.

# Phase 7 — Database Integration & Optimization

## Architecture and ownership

**Before and after:** four independent Java databases and persistence units remain in place; Assessment is an independent Python service with its own database. A single PostgreSQL server hosting five separate logical databases is a feasible **proposed** topology, subject to workload, security, availability and recovery review; no production server or database was consolidated. Target mappings are Auth → `atlasminds_auth`, User → `atlasminds_user`, Admin → `atlasminds_admin`, Consulting → `atlasminds_consulting`, and Assessment → its configured database, default `zango_assessment`. Each application identity should be limited to its database and schema, with separate migration/backup roles and restricted `PUBLIC` privileges. Cluster administrators, shared server resource contention, correlated failure and backup/restore dependencies remain shared risks; this topology is not equivalent to five independent servers.

`platform/persistence/{Auth,User,Admin,Consulting}PersistenceConfig.java` configures each module's own Hikari DataSource, entity package, repository scan, JPA entity-manager factory and `JpaTransactionManager`. Auth is primary and its unqualified service transactions use the Auth manager; User, Admin and Consulting transactional service methods name their own managers. There is no configured distributed transaction. Admin's `RoleAdministrationService` records an Admin audit attempt, calls the typed Auth API and finalizes the audit in separately managed transactions; Auth success and Admin audit finalization are not atomic. An audit-finalization failure can leave a pending record. EntityManagerFactory metamodel ownership, manager bindings and representative rollbacks are tested, but static inspection and these tests cannot prove every runtime path or dynamic dependency.

All JDBC URLs, names and credentials remain independently configured with `AUTH_DB_*`, `USER_DB_*`, `ADMIN_DB_*`, `CONSULTING_DB_*`. Defaults are localhost:5432, `public` schema, and the module database names above; username/password must be supplied externally. Hibernate defaults to schema validation with open-in-view disabled; User, Admin and Consulting configure UTC JDBC time. Auth receives its schema through `spring.jpa.properties.hibernate.default_schema`; the other factories explicitly receive module schema, DDL mode and UTC. Automatic Spring Liquibase remains disabled. Assessment `app/config.py` and `app/infrastructure/persistence/database.py` use `DATABASE_URL`, `DB_POOL_SIZE`, `DB_MAX_OVERFLOW`, `DB_POOL_TIMEOUT`, `DB_POOL_RECYCLE`, `DB_POOL_PRE_PING` and `DB_ECHO`; its Alembic configuration remains independent.

## Connection-pool changes and capacity

**Implemented:** each factory now binds its own Hikari settings (`spring.datasource.hikari` for Auth and `app.datasource.<module>.hikari` otherwise), avoiding four uncustomized pools whose normal Hikari defaults could each reach ten connections. Defaults per monolith process: Auth maximum 4/minimum idle 1; User 2/1; Admin 2/0; Consulting 3/1. Each uses connection timeout 30000 ms, idle timeout 600000 ms, maximum lifetime 1800000 ms, validation timeout 5000 ms, leak detection 0 (disabled) and initialization fail timeout 1 ms. Override with `<MODULE>_DB_POOL_MAX`, `_DB_POOL_MIN_IDLE`, `_DB_POOL_CONNECTION_TIMEOUT_MS`, `_DB_POOL_IDLE_TIMEOUT_MS`, `_DB_POOL_MAX_LIFETIME_MS`, `_DB_POOL_VALIDATION_TIMEOUT_MS`, `_DB_POOL_LEAK_DETECTION_MS` and `_DB_POOL_INIT_FAIL_TIMEOUT_MS` where `<MODULE>` is AUTH, USER, ADMIN or CONSULTING. A database connection is still needed at startup for schema validation. `DatabaseConfigurationTest.poolsBindTheirIndependentLimitsAndTimeouts` tests actual bound Hikari values.

These are unmeasured starting limits for an approximately 2.5 GB machine, not performance guarantees. One Java instance has 11 maximum connections. Assessment's code defaults to 10 pooled plus 20 overflow **per worker**, so one worker brings the application maximum to 41. An illustrative 4 monitoring/backup/admin slots and 5 reserved or unallocated slots brings the starting total to 50; include PostgreSQL's configured reserved slots, replication, background processes, other clients, additional application replicas and rolling deployment overlap. As a possible separately configured experiment, Assessment 4 plus 2 overflow yields 17 application connections and 26 with the same allowance; this is not implemented or load-tested. Background workers and per-query memory must also fit alongside JVM, Python, PostgreSQL shared buffers and OS needs. No measured savings, throughput, peak memory or safe production connection ceiling are claimed.

## Migration history audit

Both Maven projects inherit Spring Boot 4.1.0; the offline build resolved Liquibase 5.0.3. No historical changeset was edited. Paths below are masters; each uses relative includes. Every listed changeset author is `atlasminds` and no `logicalFilePath` declaration was found in these changelogs.

| Owner | Standalone master → monolith classpath master | Included changeset IDs | Identity and checksum evidence |
|---|---|---|---|
| Auth | `auth-service/src/main/resources/db/changelog/db.changelog-master.yaml` → `classpath:db/changelog/db.changelog-master.yaml` | `001-create-users`, `002-create-roles`, `003-create-credentials`, `004-create-user-roles`, `005-create-refresh-tokens`, `006-create-password-reset-tokens`, `007-seed-system-roles` | Same relative path; byte, parsed ID/author/path and V8/V9 checksum comparison is covered by `AuthChangelogIntegrityTest`. Existing history still unknown. |
| User | `user-service/src/main/resources/db/changelog/db.changelog-master.yaml` → `classpath:user-db/changelog/db.changelog-master.yaml` | `001-create-users` | Copy and V8/V9 checksums match in `UserChangelogIntegrityTest`; relocated filename changes identity. Existing history unknown. |
| Admin | `admin-service/src/main/resources/db/changelog/db.changelog-master.yaml` → `classpath:admin-db/changelog/db.changelog-master.yaml` | `001-create-admin-audit-logs` | Copy and V8/V9 checksums match in `AdminChangelogIntegrityTest`; relocated filename changes identity. Existing history unknown. |
| Consulting | `consulting-service/src/main/resources/db/changelog/db.changelog-master.yaml` → `classpath:consulting-db/changelog/db.changelog-master.yaml` | `001-create-organizations`, `002-create-organization-members`, `003-create-member-invites`, `004-create-examinees-and-consents`, `005-create-session-contexts-and-quality`, `006-create-item-reviews-and-resolutions`, `007-create-clinical-reports`, `008-add-examinee-student-auth-user` | Copies and V8/V9 checksums match in `ConsultingChangelogIntegrityTest`; relocated filenames change identity. Existing history unknown. |

Assessment uses Alembic rather than Liquibase: `assessment-service/migrations/env.py` and `versions/` form the revision chain `2fa24ae36457` → `93ae6eeaf465` → `e74a81bc9231` → `f3b890a12e45` → `a9b1c2d3e4f5` → `b1c2d3e4f5a6` → `c3d4e5f6a7b8`, tracked in its own `alembic_version`. Alembic does not provide the Liquibase changeset author/path/checksum identity model; no assessment migration execution or live history comparison was performed.

Equal checksums do not establish identity or compatibility with real `DATABASECHANGELOG` records. Before any migration of an existing database, take and restore an isolated backup, inventory the deployed versions and each history row including filename and checksum, reproduce parsing and validation with the intended Liquibase version, and agree a reviewed logical-path/history plan. Do not run relocated histories or rewrite historical changesets to force a match. No production credentials, history or existing data were accessed.

## PostgreSQL verification

**Partially verified:** PostgreSQL 16.15 was initialized as a new cluster in `/tmp/zango-phase7-pg-5qIlKaHH`; initial sandbox attempts to bind TCP and Unix sockets failed with `Operation not permitted`, so the isolated server and test were run with elevated access. Five new test databases were created on localhost, including a separate Assessment database; only the four Java databases were migrated. No pre-existing database was touched. The server was stopped after testing; the disposable cluster files remain in `/tmp` and were not deleted.

`PHASE7_POSTGRES_TEST=true JAVA_HOME=/usr/lib/jvm/jdk-24.0.1-oracle-x64 ./mvnw -o -B -ntp -f modular-monolith/pom.xml -Dtest=DisposablePostgresIntegrationTest test` ran against the uniquely identified disposable cluster: three tests passed, none failed or skipped. The guarded test explicitly runs the copied changelogs only against those fresh databases, starts the application with Hibernate `validate`, confirms each DataSource's database and populated history, exercises representative Auth/User/Admin/Consulting repository writes and rollback, and checks Consulting `clinical_reports` UUID, JSONB, primary key and index metadata. Hikari connections use a test-only local role and password; production Liquibase remains disabled. An initial run exposed a test cleanup double-close, and another exposed an unflushed Admin write in the test; both test issues were corrected before the successful run.

This is not proof of all PostgreSQL queries, constraints, JSON payload round-trips, lock/concurrency behavior, driver versions, Assessment migrations, a restored existing schema or production data/history. The PostgreSQL test intentionally checks its exact test cluster name and hardcoded test databases before executing migrations and is not a reusable general migration facility.

## Backup, recovery and changes

**Documented, not executed:** use one `pg_dump --format=custom --file=<module>.dump --dbname="$<MODULE>_BACKUP_DATABASE_URL"` per database with protected credentials and independent files. Include Assessment; separately capture roles/grants and cluster configuration. Store encrypted backups outside the server failure domain; consider physical backups plus WAL for point-in-time recovery. An example retention starting point is daily for seven days, weekly for four weeks and monthly for six months, subject to recovery objectives, law, capacity and operational review. Check backup completion and regularly test restoration to freshly provisioned isolated databases with `pg_restore --dbname="$ISOLATED_RESTORE_DATABASE_URL" --no-owner --no-privileges <module>.dump`, reapply reviewed grants, and check migration history, schema and representative data. Independent restore may leave cross-database references inconsistent; coordinate restore points and reconciliation. Separate dumps do not provide an atomic snapshot across databases. No backup or restore was performed.

**Files changed:** four monolith `platform/persistence/*PersistenceConfig.java` files and `src/main/resources/application.yml` for independent Hikari binding/defaults; added `DatabaseConfigurationTest`, `AuthChangelogIntegrityTest` and `DisposablePostgresIntegrationTest`; updated `modular-monolith/README.md`; appended this report. Existing phases remain intact. No standalone service, FastAPI business logic, Docker/deployment configuration or production routing was intentionally changed. The monolith and report were already untracked, so Git cannot establish their per-file pre-phase diffs.

## Final status

The final `JAVA_HOME=/usr/lib/jvm/jdk-24.0.1-oracle-x64 ./mvnw -o -B -ntp -f modular-monolith/pom.xml clean package` succeeded: **129 discovered, 126 passed, 0 failures, 0 errors, 3 skipped**. The three opt-in PostgreSQL methods were intentionally skipped in this ordinary run and passed in the separate PostgreSQL run documented above. `DatabaseConfigurationTest.eachPersistenceUnitOwnsOnlyItsModuleAndItsPool` and `poolsBindTheirIndependentLimitsAndTimeouts` passed, as did the four changelog integrity tests and the existing module regression suite.

PostgreSQL verification is limited to the isolated fresh-database scenarios above; real schemas, deployed histories/checksums, existing data, Assessment compatibility, complete repository/concurrency behavior, performance, pool tuning under load, backups/restores, production server consolidation and deployment remain **not verified**. This phase does not establish production readiness and does not start Phase 8.

# Phase 8 — Infrastructure Redesign & Cleanup

## Scope and result

**Implemented:** an isolated, non-production reference proxy configuration at `modular-monolith/infrastructure/phase8-nginx.conf.example`, plus this audit and the transition design in `modular-monolith/README.md`. The reference intentionally keeps Gateway on the API path; it does not expose a new monolith route. **Not implemented:** a target Compose deployment, Gateway removal, direct API cutover, database consolidation, certificate changes or cleanup. These require the security and behavioral gates below. No production traffic, database, secret, volume, network or container was accessed or modified. This is a configuration and source audit, not evidence of running production containers or measured resource consumption.

## Existing configuration inventory

Files inspected: root `docker-compose.yml`, `assessment-service/docker-compose.yml`; root `Dockerfile` (multi-service Java), `modular-monolith/Dockerfile`, `assessment-service/Dockerfile`, `frontend/Dockerfile`, `infrastructure/nginx/Dockerfile`; `infrastructure/nginx/{nginx.conf,conf.d/default.conf,docker-entrypoint.d/40-tls.sh}`, `frontend/nginx.conf`, `monitoring/prometheus.yml`, Grafana provisioning/dashboard files, `deploy/env.server.example` and service application configuration. No separate certificate-renewal implementation was found in the inspected deployment paths. `infrastructure/nginx/README.md` is stale: root Compose now includes the frontend, and Gateway config includes Consulting and Assessment routes; rely on configuration rather than that README.

Root Compose defines one explicitly named `atlasminds` network; all root services join it. Default project-prefixed named volumes are declared for each of the five databases. It has no explicit CPU limits, reservations or logging-driver rotation settings. Limits below are configured maxima, not measured RAM. DB health checks use `pg_isready` (10s interval, 5s timeout, 5 retries, 20s start); Java health checks use `/actuator/health` (10s/5s/5 retries, 60s discovery and Gateway, 90s business apps); Assessment checks `/health` (15s/5s/8, 180s start); frontend checks `/` (15s/5s/5, 20s start); Nginx, Prometheus and Grafana have no Compose health check. These are liveness/configuration checks, not a complete business-readiness guarantee.

| Compose service | Purpose; dependencies | Host-published port | Explicit persistence / mounts | RAM limit; restart | Target action |
|---|---|---|---|---|---|
| `nginx` | Public proxy; waits for healthy `gateway-service` and `frontend` | `${NGINX_HTTP_PORT:-80}:80`, `${NGINX_HTTPS_PORT:-443}:443`, all interfaces by default | `${NGINX_TLS_DIR:-./deploy/certs}` → `/etc/nginx/certs:ro` | 64 MiB; unless-stopped | Keep/redesign after parity and TLS testing. |
| `discovery-service` | Eureka server; no Compose dependency | loopback `${DISCOVERY_PORT:-8761}` | No explicit data mount | 280 MiB; no explicit restart | Keep during migration; retire only after all clients are resolved. |
| `gateway-service` | API edge; waits for discovery | loopback `${GATEWAY_PORT:-8080}` | `${JWT_PUBLIC_KEY_FILE:-./auth-service/keys/public.pem}` read-only | 320 MiB; no explicit restart | Keep until replacement behavior is tested and cutover separately approved. |
| `auth-db` | Auth PostgreSQL 16 | None | named `atlasminds-auth-db` → `/var/lib/postgresql/data` | 192 MiB; unless-stopped | Preserve; evaluate separate Auth database on shared server. |
| `auth-service` | Auth API; waits for discovery and `auth-db` | loopback `${AUTH_SERVICE_PORT:-8081}` | `${JWT_PRIVATE_KEY_FILE:-./auth-service/keys/private.pem}` read-only | 320 MiB; unless-stopped | Preserve legacy for migration/rollback; monolith candidate. |
| `user-db` | User PostgreSQL 16 | None | named `atlasminds-user-db` → PostgreSQL data | 192 MiB; unless-stopped | Preserve; evaluate separate User database on shared server. |
| `user-service` | User API; waits for discovery and `user-db` | loopback `${USER_SERVICE_PORT:-8082}` | JWT public key read-only | 320 MiB; unless-stopped | Preserve legacy; monolith candidate. |
| `admin-db` | Admin PostgreSQL 16 | None | named `atlasminds-admin-db` → PostgreSQL data | 192 MiB; unless-stopped | Preserve; evaluate separate Admin database on shared server. |
| `admin-service` | Admin API; waits for discovery and `admin-db`; Auth role calls use discovery | loopback `${ADMIN_SERVICE_PORT:-8083}` | JWT public key read-only | 320 MiB; unless-stopped | Preserve legacy; monolith candidate. |
| `consulting-db` | Consulting PostgreSQL 16 | None | named `atlasminds-consulting-db` → PostgreSQL data | 192 MiB; unless-stopped | Preserve; evaluate separate Consulting database on shared server. |
| `consulting-service` | Consulting API; waits for discovery and `consulting-db` | loopback `${CONSULTING_SERVICE_PORT:-8084}` | JWT public key read-only | 320 MiB; unless-stopped | Preserve legacy; monolith candidate. |
| `assessment-db` | Assessment PostgreSQL 16 | None | named `atlasminds-assessment-db` → PostgreSQL data | 256 MiB; unless-stopped | Preserve; evaluate separate Assessment database on shared server. |
| `assessment-service` | FastAPI; waits for discovery and `assessment-db` | loopback `${ASSESSMENT_PORT:-8000}:8000` | JWT public key read-only | 512 MiB; unless-stopped | Keep independent; disable discovery only in separately tested target. |
| `frontend` | Vite build served by frontend Nginx | None | No explicit data mount | 64 MiB; unless-stopped | Keep, or separately evaluate static serving at edge. |
| `prometheus` | Optional `observability` profile; scrapes configured targets | loopback `${PROMETHEUS_PORT:-9090}` | `./monitoring/prometheus.yml` read-only; no explicit persistent data mount | 256 MiB; unless-stopped | Optional/local or remote; replace scrape targets and configure retention/storage. |
| `grafana` | Optional `observability` profile; depends on Prometheus | loopback `${GRAFANA_PORT:-3001}:3000` | provisioning and dashboard bind mounts read-only; no explicit persistent state mount | 256 MiB; unless-stopped | Optional/local or remote; preserve dashboards and provisioned access. |

The four standalone business Java services have 30s stop grace and 20s Spring shutdown phase; root Java `Dockerfile` sets `JAVA_TOOL_OPTIONS=-XX:MaxRAMPercentage=75.0`, with no explicit heap size. The monolith Dockerfile uses a non-root Java 24 JRE but specifies neither heap settings nor a health-check binary. Assessment uses one Uvicorn process in `assessment-service/docker-entrypoint.sh`; that entrypoint **runs Alembic upgrade and seeding before starting Uvicorn**. Do not point it at existing data for an experiment. Assessment's separate Compose defines `assessment-service` and `assessment-db`, publishes `8000:8000` on all interfaces, uses external network `zango`, a distinct `zango-assessment-db` named volume, a public-key bind, and hard-coded development credentials; it is not a safe production template. Neither Compose project shares its declared database volumes by configuration.

Root Compose environment references are grouped as `*_SERVICE_PORT`, the five `{AUTH,USER,ADMIN,CONSULTING,ASSESSMENT}_DB_{NAME,USERNAME,PASSWORD}` plus Java module `*_DB_SCHEMA`, `EUREKA_{USERNAME,PASSWORD}`/server URL, `JWT_{PUBLIC_KEY_FILE,PRIVATE_KEY_FILE,ISSUER,AUDIENCE,ACCESS_TOKEN_TTL,KEY_ID}`, `REFRESH_TOKEN_TTL`, `PASSWORD_RESET_{TTL,RATE_LIMIT,RATE_LIMIT_WINDOW}`, `FRONTEND_{HOST,PORT,URL}`, `VITE_API_BASE_URL`, `NGINX_{HTTP_PORT,HTTPS_PORT,TLS_DIR,CLIENT_MAX_BODY_SIZE,PROXY_CONNECT_TIMEOUT,PROXY_READ_TIMEOUT,PROXY_SEND_TIMEOUT}`, `ASSESSMENT_PORT`, `DISCOVERY_PORT`, `GATEWAY_PORT`, `PROMETHEUS_PORT`, and `GRAFANA_{PORT,ADMIN_USER,ADMIN_PASSWORD}`. Service config has additional DB host/port, pool and mail settings documented in Phase 7 and the monolith README. Values and actual secret files were not inspected.

## Gateway responsibility matrix

| Responsibility / source | Current behavior | Nginx / monolith / Assessment parity and migration test |
|---|---|---|
| Routes, `gateway-service/src/main/resources/application.yml` | `lb://` maps `/api/v1/auth/**`, `/users/**`, `/admin/**`, `/consulting/**`, `/assessments/**` to the corresponding registered services without an explicit path rewrite. Locator disabled. | Future DNS mappings can route four prefixes to monolith and Assessment prefix to FastAPI, preserving URI/query/method. No direct route is implemented. Test every route and exact status/body/header. `/api/v1/internal/simulations/**` has no current Gateway route; do not newly expose it. |
| JWT and authorization, Gateway `config/SecurityConfig.java` and rules in YAML | RS256 resource server with issuer/audience settings, explicit public Auth methods, ADMIN authority for Auth admin and Admin paths, authenticated User/Consulting/Assessment, and authenticated default; downstream services also enforce rules. | Nginx reference delegates to Gateway; Nginx itself does not verify JWT. Monolith and FastAPI have their own security, but parity of every path, role prefix, token failure and response is unverified. Test valid/expired/forged/issuer/audience/subject/roles and all public/admin/default routes before replacement. |
| CORS, Gateway YAML and `SecurityConfig` | Configured `FRONTEND_URL`, methods GET/POST/PUT/PATCH/DELETE/OPTIONS, allowed Authorization/Content-Type/Accept/Accept-Language/X-Correlation-ID, no credentials, 3600s preflight cache. | No equivalent policy is established in reference Nginx or monolith. Assessment must have equivalent edge policy if used cross-origin. Test allowed/disallowed origin, preflight and 401/403 responses. |
| Rate limiting | No Gateway or edge global limiter found in inspected config. Auth password-reset service has its own limiter. | Preserve existing Auth behavior; do not claim general rate limiting exists. Test reset thresholds and assess abuse controls separately. |
| Response headers | Gateway adds `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`. | Reference delegates API responses to Gateway; frontend coverage differs. Direct routing needs equivalent header placement without unintended duplicates. Test success and error paths. |
| Correlation and logs, `filter/CorrelationIdFilter.java`, `GatewayLoggingFilter.java` | Validates or generates UUID header, sets downstream request and response, logs routed request duration/status; errors use its ID. | Monolith and FastAPI have local correlation middleware; response and malformed-input behavior are not proven identical. Nginx does not implement UUID policy in reference. Test missing/malformed/uppercase IDs and downstream/error responses. |
| Timeouts, retry, circuit breaker, fallback | Gateway connect 3s, response 5s by default and 30s for Assessment; one GET retry on configured 502/503/504 or I/O/timeout with backoff. Each route has Resilience4j circuit breaker and `/fallback`; breaker window 10, minimum 5, 50% failure, half-open 3, open 10s. | Nginx proxy timeouts are not equivalent to end-to-end Gateway timeouts, retries, breaker state or fallback. Monolith removes network hops for in-process business calls but has no equivalent edge breaker. Run controlled delayed/down/upstream-error and recovery tests, including non-idempotent requests. |
| Errors, `exception/GatewayErrorWriter.java`, `GlobalErrorWebExceptionHandler.java`, `controller/FallbackController.java` | Localized `application/problem+json`, error code, correlation ID and mapped errors/fallback. | Nginx defaults and application exceptions are not demonstrated equivalent; explicitly reproduce/test 400/401/403/404/502/503/504 and Persian/English errors if removing Gateway. |
| Discovery/load balancing | Gateway consumes Eureka via five `lb://` routes. | Docker DNS gives name resolution, not Eureka lease/load-balancer/circuit-breaker parity or guaranteed healthy endpoints. Test restart, DNS refresh, no endpoints, replica failure and recovery. |

## Eureka dependencies and transition

| Consumer | Current source/configuration | Target and failure considerations |
|---|---|---|
| `gateway-service` | Registers itself and fetches Eureka; five explicit `lb://` downstream routes in `gateway-service/src/main/resources/application.yml`. | Gateway remains in current configuration. Its discovery routes cannot find the monolith unless a separately designed and tested transition mechanism is added. |
| Standalone Auth, User, Admin, Consulting | Each includes Eureka client and configures registration; stage/prod require `EUREKA_SERVER_URL`. | Retain until rollback is no longer needed; service DNS could replace discovery only with explicit client/configuration changes and recovery tests. |
| Standalone Admin → Auth | `admin-service/.../config/AuthClientConfig.java` uses `@LoadBalanced` RestClient and `AuthClientProperties` default `http://AUTH-SERVICE`. | Monolith Admin uses its typed in-process Auth API, but standalone Admin still depends on discovery while retained. |
| Assessment | `app/infrastructure/eureka/client.py` registers `ASSESSMENT-SERVICE`, uses 30s default heartbeat and 90s lease, 10s HTTP timeout; re-registers on heartbeat 404. If initial registration fails, its heartbeat loop is not started. `/ready` reports Eureka status but returns 503 only when DB is down. | Target could set `EUREKA_ENABLED=false` and use service DNS after independent verification; Gateway's `lb://ASSESSMENT-SERVICE` still needs registration until Gateway is replaced or rerouted. Test startup with Eureka unavailable, late recovery, restart and health semantics. |
| Monolith | No Eureka client dependency found in `modular-monolith/pom.xml`. | DNS is sufficient for the proposed static single-instance route; it does not implement discovery, load balancing or health-aware failover. |

`discovery-service/src/main/resources/application.yml` configures the server without self-registration, with basic-auth credentials and health endpoint. Registration and heartbeat state depend on runtime conditions; the repository alone does not prove which services are registered or currently healthy.

## Nginx and proposed topology

Current `infrastructure/nginx/conf.d/default.conf` listens on HTTP 80, sends `/api`, `/actuator`, `/swagger-ui`, `/v3/api-docs` and `/swagger-ui.html` to Gateway and everything else to frontend, with no path rewrite; Docker DNS `127.0.0.11` is resolved for variable upstreams. HTTP sets Host, real IP, forwarded proto, replaces forwarded-for with the connecting address, supports HTTP/1.1 upgrade headers, and uses 3s connect and 60s read/send defaults. The default HTTP body limit is `0` (unlimited). `frontend/nginx.conf` serves the built SPA with fallback to `index.html`. There is no configured HTTP→HTTPS redirect or gzip directive in the inspected edge config.

`40-tls.sh` conditionally emits a TLS listener only if both mounted certificate files exist, with TLS 1.2/1.3 and 20 MiB body limit. The TLS server does not duplicate all HTTP proxy timeout, Upgrade and forwarding directives. **Static risk requiring verification:** the unquoted shell heredoc contains unescaped Nginx variables such as `$gateway_upstream` and `$http_host` under `set -u`; those may be expanded as shell variables and abort rendering when certificate files exist. This was not executed against real certificates. Certificate issuance, renewal, reload behavior and the actual deployed TLS configuration were not established; the bind mount must be preserved. No HSTS policy or automatic redirect was found in the inspected config.

The example `modular-monolith/infrastructure/phase8-nginx.conf.example` requires externally supplied TLS files, routes API/actuator/docs to the existing Gateway, routes other traffic to frontend, forwards the source address and uses Docker DNS. It proposes a 308 HTTPS redirect and 20 MiB limit, which differ from the current HTTP listener and require explicit compatibility review. It is a reference fragment to be included within an `http` context defining `$connection_upgrade`, with a suitable DNS resolver and a non-production certificate; it is not loaded by any Compose file and has not passed `nginx -t`. Do not install it or interpret it as a production-ready configuration.

After security and behavioral parity is proven, the proposed path mapping is: `/api/v1/auth/**`, `/api/v1/users/**`, `/api/v1/admin/**`, `/api/v1/consulting/**` → `modular-monolith:8090`; `/api/v1/assessments/**` → `assessment-service:8000`; frontend/assets → `frontend:3000`. Preserve raw URI, query, method, content negotiation and authorization headers; explicitly specify what happens to actuator, docs, unknown paths and internal simulation routes. Test TLS, CORS, security headers, upstream failure/recovery, correlation, preflights, upload limits, client IP trust and any actually required WebSockets before direct routing. Nginx OSS upstream DNS and health behavior must be tested with the chosen image/version; no active health-check parity is claimed.

The target Compose design is an edge network connecting Nginx to frontend and an authenticated API edge, an application network connecting the edge to monolith and Assessment, and a data network connecting applications only to a PostgreSQL server with five separate logical databases. Account for controlled SMTP or other egress; an `internal` network alone can block it. Only Nginx should publish 80/443 in a future approved production design; isolated tests should bind any proxy ports to loopback and choose non-conflicting ports. Databases, app and management ports stay unpublished. Compose service DNS replaces fixed IPs, but `depends_on` and `pg_isready` are startup hints, not ongoing business readiness. The monolith's health/readiness and the Assessment `/ready` need dependency/failure testing; monolith image has no configured `curl` health probe. Startup must not implicitly migrate existing databases.

The desired topology is a documented design, not a new Compose file: the existing Gateway cannot route to a non-registered monolith, direct routing would bypass unproven security behavior, safe separate database provisioning is unresolved, and the current TLS template needs validation. A new project must use a unique Compose project name/network, fresh disposable test volumes and credentials, non-production RSA keys/certificates, and must not reuse any production bind path or external network. Monitor DNS behavior, dependency restarts, resource exhaustion and rollback before adoption. The existing root and Assessment Compose files, all legacy service definitions and all mounts remain unchanged.

## Resource and monitoring assessment

The sum of configured root Compose limits is 3,544 MiB without the optional monitoring services, or 4,056 MiB with both, before OS and other processes. These limits are caps rather than reservations or actual resident usage and may not all be reached, but exceed the approximate 2.5 GB VPS capacity if simultaneously consumed. No CPU, heap, thread, Python worker or PostgreSQL memory tuning has been applied in this phase. Dockerfile defaults and actual resident memory, swap, peak load, pool saturation and restart behavior were not measured.

An illustrative **unmeasured** initial planning envelope for the target without local monitoring is 640 MiB Java total including non-heap, 384 MiB Assessment, 320 MiB PostgreSQL, 32 MiB Nginx, 32 MiB frontend, 320 MiB OS/other processes and 384 MiB contingency: 2,112 MiB total. This is an estimate to test, not configured limits or a claim it will support the workload; a 2.5 GB decimal VPS leaves roughly 272 MiB beyond that envelope, before workload-specific spikes. Java heap must leave space for metaspace, threads, JIT and direct buffers; Python libraries/startup, PostgreSQL per-backend and query memory, shared buffers and filesystem cache must be measured under concurrency. Do not set a lower heap, worker count, `shared_buffers`, `max_connections` or Nginx worker count solely from this estimate. Phase 7 sets Java Hikari maximums 4+2+2+3=11 per instance; Assessment defaults 10+20 overflow per worker, so one of each can consume 41 DB connections before administration/monitoring. Phase 7 documents the example 50-slot budget and a lower Assessment pool as an unimplemented test hypothesis.

`monitoring/prometheus.yml` scrapes discovery, Gateway, Auth and Admin every 15 seconds at `/actuator/prometheus`; it does not list User, Consulting, Assessment or the monolith. The monolith does not currently declare a Prometheus registry dependency or expose a Prometheus endpoint in its management configuration; do not assume old dashboards will work. Root Compose uses `latest` images and has no explicit retention or durable data mount for Prometheus or Grafana state; actual image defaults and external persistence are unverified. Disabling the optional `observability` profile loses local metrics collection and dashboards; a remote collector, explicit alerting, revised scrape targets, pinned images and retained dashboards are recommended before disabling it. Docker log rotation is not configured in the inspected Compose files; use bounded logging and confirm host retention requirements in a separately reviewed deployment. No live monitoring or logging change was made.

## Validation, data safety and remaining gates

**Static validation:** `docker compose --env-file /dev/null -f docker-compose.yml config --quiet` succeeded when the required Compose environment variables were supplied with dummy values. `docker compose --env-file /dev/null -f assessment-service/docker-compose.yml config --quiet` also succeeded. `sh -n infrastructure/nginx/docker-entrypoint.d/40-tls.sh` passed shell syntax checking; it does not evaluate the heredoc or establish correct TLS rendering. These checks do not prove image availability, DNS, permissions, health, routing, certificate handling or running containers. `docker info --format '{{.ServerVersion}}'` failed because access to `/var/run/docker.sock` was denied. The `nginx` executable is not installed and no Docker daemon was accessible, so `nginx -t`, Docker builds and runtime checks were not run. The example configuration, resource limits, service DNS, health/recovery, TLS and full route/security parity remain **not verified**.

Exact changes: added `modular-monolith/infrastructure/phase8-nginx.conf.example`; updated `modular-monolith/README.md`; appended this section to `AGENT-README.md`. No application code, current production Compose/Nginx, data, service definition, volume or network was deleted or modified. Existing work products are untracked, so Git cannot independently supply their per-file pre-phase history. Compose parsing used `/dev/null` for the environment file and dummy required values, not production secrets.

Before any production migration: review and fix/test the TLS rendering issue in a separately authorized change; validate certificate issuance/renewal/reload and HTTPS behavior; complete Gateway security, CORS, error, rate-limit, header, retry, timeout, circuit-breaker and correlation parity; decide safe Assessment routing including internal paths; provision and validate separate databases from isolated restores with Liquibase/Alembic histories; measure a real RAM/connection budget; design monitoring and backup/restore with recovery exercises; run isolated image, Compose, Nginx and fault-injection tests; and prepare independently approved routing/rollback and legacy retirement plans. No Phase 9 work is included.

# Phase 9 — Final Optimization & Deployment Readiness

## A. Implementation summary

Added an **isolated test target**, not a production deployment: a separate Compose project with Nginx, the modular monolith, standalone Assessment, frontend, and a PostgreSQL 16 instance containing five independently owned logical databases. Proxy ports bind to loopback only, backend ports are unpublished, and the target uses its own project-scoped volume and networks. No production traffic, databases, volumes, certificates or services were accessed or changed. The configuration is a preparation artifact: its direct routing does not establish Gateway parity, it does not initialize application schemas, and it has not been run as a stack.

The target PostgreSQL initialization script creates `atlasminds_auth`, `atlasminds_user`, `atlasminds_admin`, `atlasminds_consulting`, and `zango_assessment` with distinct login owners and revokes public database CONNECT. It runs only when PostgreSQL initializes a fresh target volume. This is not a complete least-privilege or grants audit. Liquibase remains disabled in the monolith configuration. The target overrides Assessment's entrypoint to launch one Uvicorn worker without its seed script. Correction to the Phase 8 description: the current `assessment-service/docker-entrypoint.sh` runs `scripts/seed_database.py` and Uvicorn; it does not itself invoke Alembic. Neither seed nor Alembic is run by this target.

## B. Changed files

- Added `modular-monolith/infrastructure/docker-compose.target.yml`.
- Added `modular-monolith/infrastructure/Dockerfile.target-nginx`, `target-nginx-entrypoint.sh`, and `target-postgres-init.sh` in the same directory.
- Appended this Phase 9 report to `AGENT-README.md`; no files were deleted. No existing production file was modified by this work. Git reports both the monolith directory and this report as untracked, so it cannot independently reconstruct their per-file history; tracked-file staged and unstaged diffs are empty.

## C. Runtime configuration

The target keeps the existing four independently configured Java DataSources, persistence units and transaction managers. Its required `PHASE9_MONOLITH_MEMORY_LIMIT` is an operator-selected test cap, not a recommendation. `JAVA_TOOL_OPTIONS` proposes G1 with initial heap 10% and maximum heap 55% of the container-aware limit. The remaining space must accommodate metaspace, code cache, direct buffers, stacks, GC and native allocations; their defaults are unchanged and no measured sizing is claimed. Java 24 container detection, readiness probe shell availability, OOM behavior and appropriate cap need runtime testing. The 768 MiB value used to parse Compose is a dummy, not a validated limit.

Assessment stays separate with one Uvicorn process, `DB_POOL_SIZE=4`, `DB_MAX_OVERFLOW=2`, Eureka disabled in the isolated target, and the existing RS256 issuer/audience/public-key contract. These pool values are unmeasured proposals; current source defaults are 10 plus 20 overflow per worker. Existing Java pool maxima are Auth 4, User 2, Admin 2 and Consulting 3: 11 connections per monolith instance; the proposed Assessment worker adds up to 6, before admin, migration, monitoring, and spare connections. Measure under real concurrency before changing them. Assessment `/health` is liveness; `/ready` checks DB connectivity and only requires Eureka when enabled, but does not prove schema or API readiness.

PostgreSQL uses image defaults; no `shared_buffers`, `work_mem`, `maintenance_work_mem`, or `max_connections` tuning is asserted. Their eventual values must account for PostgreSQL shared memory, per-query/per-backend allocations, 17 proposed application connections per instance set, maintenance, OS cache and headroom. Five roles and databases are isolated within one server, which remains a shared failure and administrative boundary; assess privileges, cross-database access, WAL, disk space, connection exhaustion and backups before use.

Required test-only Compose inputs are `PHASE9_POSTGRES_PASSWORD`, `PHASE9_AUTH_PASSWORD`, `PHASE9_USER_PASSWORD`, `PHASE9_ADMIN_PASSWORD`, `PHASE9_CONSULTING_PASSWORD`, `PHASE9_ASSESSMENT_PASSWORD`, `PHASE9_TEST_PRIVATE_KEY`, `PHASE9_TEST_PUBLIC_KEY`, and `PHASE9_MONOLITH_MEMORY_LIMIT`; optional `PHASE9_JWT_ISSUER` and `PHASE9_JWT_AUDIENCE` default to `http://localhost:8081` and `atlasminds`. Supply freshly generated matching non-production RSA keys, readable by the non-root container users. Assessment's password must be URL-safe because it is interpolated into a connection URL. Compose environment values and inspect output can expose passwords; use only disposable credentials. Docker secrets or an external secret manager and key lifecycle require a separate production design. Never use production keys or point these mounts at production material.

The fresh databases contain no application schema. Monolith Hibernate validation will fail until compatible schemas are prepared; Assessment `/ready` alone will not detect missing tables. Prepare schemas only in disposable databases after reviewing migration histories; never enable automatic migrations on an existing database. The documented target cannot yet be treated as a ready-to-run migration recipe.

## D. Docker and Nginx

`docker compose --env-file /dev/null -f modular-monolith/infrastructure/docker-compose.target.yml config --quiet` succeeded with dummy required variables, including dummy key paths and a 768 MiB cap; it does not validate the keys, image builds, runtime, network isolation or readiness. Docker client and Compose are installed, but `docker info` returned `permission denied while trying to connect to the docker API at unix:///var/run/docker.sock`. Images were not built and no containers were started. Both new shell scripts passed separate `sh -n` checks.

The separate proxy image generates a one-day self-signed certificate in its container filesystem and uses a **quoted** heredoc, preserving Nginx variables under `set -u`; its entrypoint runs `nginx -t` before serving. The existing `infrastructure/nginx/docker-entrypoint.d/40-tls.sh` uses an unquoted heredoc with unescaped `$gateway_upstream` and `$http_host`, so its potential shell-expansion failure remains in the unchanged production file. No Nginx executable or accessible Docker daemon was available: the new `nginx -t`, actual certificate generation, HTTPS, HTTP 308 redirect and forwarding have **not** been executed. The Nginx health check verifies configuration syntax only, not upstream or HTTP health. Certificates are ephemeral and unsuitable for production.

The isolated proxy proposes a 20 MiB body limit, 3-second connect and 60-second read/send timeouts, upgrade headers, forwarded host/address/protocol and a frontend fallback through the existing frontend server. It routes the four Java API prefixes to the monolith and `/api/v1/assessments` to Assessment; other `/api/` requests, including `/api/v1/internal/simulations/**`, receive 404. The latter exists in Assessment but has no current Gateway route; it must not be newly exposed or silently considered retired. The isolated HTTP listener redirects to loopback HTTPS port 18443. No proxy-level JWT verifier is provided. Direct routes bypass Gateway authentication, CORS, response/error behavior, correlation handling, GET retries, circuit breakers and fallbacks; no equivalent behavior is claimed. Existing Gateway, Eureka and production Nginx remain in place. The application and data networks are internal, which may also block SMTP or other required egress.

All target containers configure bounded `json-file` logs (10 MiB, three files); actual logging driver support and retention were not checked. Existing optional Prometheus/Grafana services are not copied into this target and are not removed from production. The monolith currently exposes health and info, not a verified Prometheus endpoint; existing scrape targets and dashboards are not target-ready. Before deployment, select remote or separately isolated monitoring, verify metrics and alerts for each application, database, host, restarts and disk, and specify retention, durable storage and recovery. Monitoring has not been verified.

## E. Resource measurements

No target resource measurements were possible because Docker daemon access was denied. No container steady-state or startup/burst peak RAM, CPU, swap, OOM, JVM heap/non-heap, worker memory, PostgreSQL connection usage or host capacity under target load was measured. The numbers below are Phase 8's illustrative, **unmeasured** planning envelope, not limits, predictions or proof of 2.5 GB suitability; the Compose file configures no resource caps except the explicitly required operator-selected Java test cap.

| Component | Measured | Illustrative estimate (MiB) |
|---|---|---:|
| Monolith, heap and native | unavailable | 640 |
| Assessment | unavailable | 384 |
| PostgreSQL | unavailable | 320 |
| Nginx and frontend | unavailable | 64 |
| OS and other processes | unavailable | 320 |
| Contingency | unavailable | 384 |
| Total, without local monitoring | unavailable | 2,112 |

The estimate leaves approximately 272 MiB below 2.5 GB decimal, but does not establish that any individual estimate or contingency is adequate. Include monitoring, filesystem cache, CPU contention, restart overlap and representative workload peaks when measuring. Collect `docker stats`, container OOM/restart state, host `free`/swap, JVM heap and native memory, PostgreSQL connection statistics and Assessment process RSS during startup, steady state and bounded representative Auth/User/Admin/Consulting/Assessment requests. If capacity or recovery headroom is inadequate, use a larger host or move monitoring and/or PostgreSQL to separately provisioned infrastructure; do not lower limits merely to fit a spreadsheet.

## F. Integration and fault tests

| Check | Result and environment |
|---|---|
| Compose interpolation and model | Passed static `config --quiet` with dummy values; no Docker daemon contacted. |
| Shell parsing | Passed `sh -n` individually for both new scripts; this does not execute Nginx rendering. |
| Database provisioning | Passed on a newly initialized PostgreSQL 16.15 cluster under `/tmp`, listening only on its private Unix socket. The init script created five databases with the expected five owners and revoked PUBLIC CONNECT. The sandbox first denied the Unix socket; an isolated elevated retry succeeded and the cluster was stopped. This is not Docker or production-schema validation. |
| Backup/restore fixture | Passed one disposable User-database `pg_dump -Fc` and `pg_restore --exit-on-error` into a fresh sixth database; query returned the inserted `1, isolated` row. No real data or other four databases were restored. |
| Builds, container startup, networks, health, TLS and HTTP redirect | Not executed: Docker daemon permission denied and no installed Nginx executable. |
| JWT issuance and verification, all API routes, CORS, correlation IDs, error parity, Admin-to-Auth and Assessment routing | Not executed against this target. The issuer/audience and RSA key configuration are source-level proposals, not proof of standalone-token compatibility. |
| PostgreSQL/application restart, connection recovery, Assessment failure, upstream failure and load | Not executed. No resource optimization or resilience result is established. |

The fixture rehearsal directory is `/tmp/zango-phase9-rehearsal-xWVs3bPP`; its PostgreSQL server was stopped. It contains disposable test data only. H2 and Phase 7 PostgreSQL tests are separate prior evidence and do not establish target Compose integration or production compatibility.

## G. Backup and recovery

Before any future migration, determine a coordinated write freeze or consistent recovery point across all five databases and Assessment's associated data; independently dump each database in a recoverable format, capture PostgreSQL version/extensions/configuration and roles/grants separately, and encrypt and verify backups in an approved independent destination. Protect role dumps and secrets: they can contain password hashes or sensitive configuration. Back up separately managed application environment, signing-key recovery material, certificates and renewal configuration using the approved secret system; do not store them in this repository. Record all target volume identities, disk capacity and restore tooling. A database dump alone does not capture every role, grant, external asset, secret or operational setting.

Rehearse recovery in an isolated fresh server: provision compatible PostgreSQL and roles first; create the five databases with correct owners; restore each dump and applicable grants, configuration and Assessment-specific data; validate row counts, critical relationships, schema versions, Liquibase `DATABASECHANGELOG` identities/checksums and Alembic revision; then start compatible applications with test keys and verify business workflows. Record duration and recovery point. The single fixture restore above verifies only a narrow dump/restore path; five-database recovery, roles/grants, secrets, certificates, Assessment data, production backups and recovery objectives remain unverified.

## H. Migration and rollback plan

1. Inventory current routes, service consumers, traffic, versions, external dependencies, current five databases and monitoring; agree on downtime, owners, recovery objectives and rollback authority. Keep standalone services, Gateway and Eureka available.
2. Produce and independently restore coordinated backups in an isolated environment. Verify production-shaped schemas and data with appropriate controls. Compare each actual `DATABASECHANGELOG` filename/id/author/checksum and Alembic revision with target resources; inspect relocated User/Admin/Consulting changelog paths and `logicalFilePath` before any migration. Do not edit historical changesets or enable automatic Liquibase against existing databases to mask differences.
3. Establish JWT key, issuer, audience, algorithm and role/subject compatibility using independently issued standalone tokens; test Assessment's token behavior and all public, admin and internal routes. Compare API responses, errors, CORS, headers, correlation, timeouts, retries, circuit breakers, fallback and health semantics with the Gateway. Resolve internal simulations routing explicitly.
4. Build and test the isolated target with fresh or approved sanitized restored data, test TLS/DNS/forwarded headers and certificate lifecycle, establish monitoring, run fault/restart/recovery and representative load tests, and measure capacity with contingency. Approve an explicit routing design; Nginx alone is not Gateway parity.
5. For a separately approved future cutover, freeze or coordinate writes, take a final validated backup, reconcile data and histories, provision and verify the target, then transition traffic gradually using an approved DNS/Nginx plan while monitoring errors, latency, DB health and business operations. Do not dual-write without a tested consistency strategy. This document authorizes no cutover.
6. Trigger rollback on failed health, contract/security regressions, data mismatch, saturation or agreed business thresholds. Stop target writes, assess writes already accepted by the target, restore/reconcile or replay them through a tested plan, and return routing to the preserved standalone stack. Revalidate tokens, databases, health and monitoring; do not assume routing reversal alone reverses data changes. Retire legacy services, Gateway or Eureka only after all consumers, rollback windows, discovery dependencies, security parity and recovery gates are independently cleared.

## I. Remaining risks

Unverified Docker builds and runtime; missing schema bootstrap for the test target; no Nginx/TLS/redirect execution; unproven direct-route security and Gateway parity; shared PostgreSQL failure domain and unreviewed grants; unknown production schema, Liquibase path/identity/checksum and Alembic history compatibility; unknown existing-data and standalone-JWT compatibility; no full API parity or failure tests; missing monitoring integration, measured resource budget and five-database recovery rehearsal. The target's environment secrets, self-signed ephemeral TLS, internal-network egress restrictions, fixed loopback ports, experimental health checks and absent production capacity limits require redesign or explicit validation before any staging or production use.

## J. Production readiness verdict

**NOT READY.** Isolated configuration and a narrow PostgreSQL fixture recovery were prepared and checked, but neither the target stack nor real TLS, security parity, compatibility, resilience, monitoring or resource fit has been demonstrated. No production migration or retirement was performed or authorized.

## Subsequent isolated Java migration verification

After the Phase 9 report above, added `modular-monolith/src/main/java/ir/atlasminds/monolith/platform/bootstrap/IsolatedSchemaBootstrap.java` and the opt-in `schema-bootstrap` Compose profile. This explicitly initializes the four Java schemas only after all four fixed-name target databases report the isolated cluster marker and contain no public tables. The target PostgreSQL sets that marker; normal application startup still does not run Liquibase. The check is a safeguard for fresh disposable instances, not a way to establish that existing production data or histories are safe. A partial bootstrap can leave some schemas initialized; it is deliberately refused on rerun. Bind mounts for test keys now fail rather than silently creating missing host paths. Setup commands and restrictions are in `modular-monolith/README.md`.

With separately authorized Docker access, created the distinct `zango-migration-review` project and fresh PostgreSQL 16.16 volume, then ran the packaged bootstrap using an already-cached Java 24 image and a bind-mounted newly built monolith JAR. All four Liquibase migrations completed. A second bootstrap was rejected on the nonempty Auth database. Started that JAR against the four new databases with a generated test RSA key: all four persistence units initialized and readiness returned HTTP 200 from within the container. Real HTTP requests returned: unauthenticated User/Admin/Consulting 401; registration 201; login 200; User creation 201 and owner read 200; ordinary-user Admin and User listing 403; Consulting membership list 200; malformed token 401. After granting the disposable test account `ROLE_ADMIN` in the test database and logging in again, Admin role list and User list both returned 200. This exercises a narrow cross-module path against fresh PostgreSQL, not complete API parity or production data compatibility.

The offline Java 24 Maven suite after the change reports 129 tests, 0 failures, 0 errors and 3 skipped (126 passed; the opt-in Phase 7 PostgreSQL methods were not run in this suite). The bootstrap-profile Compose model parses. A normal target monolith image build was attempted but Docker Hub returned HTTP 403 for `eclipse-temurin:24-jdk` and `24-jre`; the runtime smoke test used the already-cached `nextminds-auth:latest` image solely as a Java runtime, not as the application. The earlier statement that Docker access was unavailable describes the original sandbox attempt; escalation subsequently allowed this isolated work. Nginx, Assessment, complete target Compose, existing production data/history, standalone JWT compatibility, Gateway parity, production deployment and target resource capacity remain unverified. The production-readiness verdict above is unchanged.

## Monolith development stack and legacy source removal

At the user's subsequent request, the root `docker-compose.yml`, `Dockerfile`, Maven reactor and Java CI job now target the modular monolith; the tracked standalone Java Auth, User, Admin, Consulting, Gateway and Discovery source trees were removed. Existing ignored keys, logs and build artifacts were preserved, so some old directories may remain visible. Original Liquibase changelog snapshots were retained as test fixtures under `modular-monolith/src/test/resources/legacy` so checksum/identity tests no longer depend on deleted source directories. The earlier phase reports describe the state at the time they were written.

The default Compose project is `zango-monolith-dev`: one Java process, independent Python Assessment, frontend, Nginx, one PostgreSQL server with five databases, a test-key initializer and an isolated schema bootstrap. It binds only loopback ports 18080 and 18443 and creates new project-scoped development volumes and generated credentials; it does not import existing data or replace the still-running older Compose project. The test-only Java bootstrap now initializes wholly empty marked databases or validates complete existing changelog histories, and rejects unexpected/mixed histories. Assessment uses the monolith's generated public key, disables Eureka in this configuration, and runs its own Alembic and seed script against the new Assessment database. These automatic migrations are for the isolated development volume only.

`docker compose up -d` was executed successfully using locally assembled images because this host's Docker registry requests return HTTP 403. Both Java and Assessment reported healthy, Nginx passed its startup configuration test, and HTTPS requests through Nginx returned frontend 200, HTTP redirect 308, registration 201, login 200 and Assessment start 201 with the issued token; a non-admin request to Admin returned 403. The four Java schemas were also successfully validated on a subsequent bootstrap. The locally assembled Java and Python images use cached runtime images plus the current JAR/source, and the frontend image uses the locally built current frontend; they are a workaround for this host, not evidence that the repository's clean Dockerfile builds succeeded. A clean `docker compose build` was attempted and failed on registry HTTP 403.

After source removal, Java 24 `./mvnw test` reported 129 tests, 0 failures/errors and 3 skipped. Assessment's isolated container suite reported 120 passed. Frontend production build succeeded on Node 22; component, architecture and token verification scripts passed, but the complete `npm test` stopped at `verify-skills.mjs` because the ignored `.agents/skills` directory and manifest are absent in this environment. No production database, live production service or existing certificate was modified. Existing-data and Liquibase-history compatibility, production security and Gateway parity, capacity, production deployment and clean image builds remain unverified; the development stack is not production-ready.

