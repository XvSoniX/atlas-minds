# Progress — 2026-12-03

## Update — 2026-12-04: server deployment preparation

- Audited the active stack and found `docs/deployment.md` plus `deploy/env.server.example` still described the old Eureka/Gateway/Grafana architecture. Root Compose remains local-only with fixed development credentials and OTP.
- Added `deploy/compose.server.yml` and `deploy/nginx.server.conf` for a separate server project with environment-supplied database passwords, mounted RSA/TLS keys, internal Java/FastAPI/PostgreSQL networks, and only Nginx ports 80/443 public. Changed `IsolatedSchemaBootstrap` to accept a configured expected cluster name; server uses `atlasminds_server`, while local development retains its existing default.
- Replaced `deploy/env.server.example` with the actual required server values. Updated `docs/deployment.md`, root `.env.example`, `frontend/.env.example`, `assessment-service/.env.example`, and root README. The guide includes key/certificate setup, first admin role assignment, startup, health checks, backup, and limitations.
- Checks: server Compose `config --quiet` passed; Java bootstrap compiled and focused Java test passed (3 tests); source `git diff --check` passed. No server launch was attempted because domain, certificate, and secrets are user-specific.
- Current blockers for a public rollout: real SMS OTP sender absent, real payment gateway absent, seeded question bank pending review, and no migration of old production data. Server startup is suitable only for restricted infrastructure review until these are resolved. The prior admin-student E2E test file remains unrun because automatic approval review blocked its Docker execution due to a usage-limit error; it was not a finding that the test is unsafe.
- Next steps: provision a Linux server/domain/TLS certificate; set real secrets in `deploy/.env.server`; run the documented Compose validation/start; check health. Implement SMS and payment integrations plus data migration and approve enough questions before public launch. Run the pending isolated admin-student E2E check when tool approval is available.

## Update — 2026-12-04: verified identity in profile

- Replaced the profile's browser-only, shared `localStorage` identity draft with the authenticated `GET /api/v1/auth/role-applications` source. For every role application, the profile now shows name, national ID, mobile, mobile verification, status, and organization name if present. The primary approved role supplies the hero summary. Accounts with no application, including a bare admin account, clearly show that no phone/identity was registered instead of fabricating details.
- The old browser-only profile edit form was removed because it did not persist to backend and could show another account's cached details. Editing unapproved role applications remains in the workspace.
- Frontend `npm test` and `npm run build` passed; rebuilt and restarted the local frontend. Signed-in browser verification is still pending.

## Update — 2026-12-04: role-specific sidebar

- Sidebar now gives ADMIN precedence when an account has multiple roles. ADMIN sees management requests, admin panel, question bank, and the admin selection lab; counselor review, clinical reports, and school/parent links are hidden from that account. Counselor/clinic manager, parent, and school manager links remain role-specific. Removed the misleading duplicate general dashboard link.
- Removed ADMIN from the clinician route guard and hid the clinician reports panel from the admin workspace. The admin selection-lab link now targets `/admin/selection-lab` rather than the generic route.
- Frontend contract tests assert nav paths for ADMIN (including an account with additional roles), COUNSELOR, PARENT, and SCHOOL_MANAGER. `npm test` and `npm run build` passed. Rebuilt and restarted local frontend. The screenshot's old hashed chunk failed to load after a prior rebuild; a fresh page load is needed for already-open tabs. Interactive browser verification remains pending.

## Update — 2026-12-04: admin workspace role form

- The personal role application card is hidden for authenticated ADMIN users in `frontend/src/features/business/WorkspacePage.tsx`; admins also skip the personal role-application API request. Admin management panels remain available.
- Frontend `npm test` and `npm run build` passed; rebuilt and restarted the local frontend container. A direct signed-in browser check remains pending.

## Update — 2026-12-04: review queue filter refresh

- Confirmed backend persistence before changing frontend: Java saves `item_reviews` and `item_review_history`, and its queue API classifies submitted reviews as CRITICAL, DISAGREEMENT, or REVIEWED; unanswered questions remain UNREVIEWED in the merged frontend bank. Local consulting database currently has 5 SUBMITTED and 1 DRAFT review rows.
- Fixed frontend to reload the backend queue after final submission, updating the list and filter counts from persisted classifications. DROP now sends `deleteRecommended: true`, which the existing backend uses for CRITICAL; disagreement still requires ratings from multiple reviewers with a spread of at least 2. Draft saves do not count as reviewed.
- Frontend contract checks now cover queue priority normalization and DROP flag. `npm test` and `npm run build` passed. Rebuilt and restarted the local frontend container. Browser interaction check remains pending.

## Update — 2026-12-04: review action selection reset

- Fixed the clinician review form remount after autosave. Its React key previously included the saved revision; each autosave changed that key and reset the selected action and comment to the original KEEP state. The key now follows question kind, ID, and target version only, preserving form input while revision changes.
- Frontend `npm test` and `npm run build` passed. Rebuilt and restarted the local frontend container. The broader cross-role checks below remain pending.

## Update — 2026-12-04: three-decision question review

- Reviewer item decisions are now restricted to KEEP (حفظ گویه), NEEDS_REVISION (نیازمند بازنگری), and DROP (رد گویه). A final revision decision requires a written comment; the comment field is shown only for that decision. Draft saves do not publish a final decision.
- Final Java reviews create a synchronized resolution. FastAPI records ACCEPTED/NEEDS_REVISION/REJECTED, sets active status accordingly, and publishes/drafts/archives the current version. New and edited questions become pending and inactive. Direct activation is rejected unless the question is accepted.
- Added an Alembic migration for `review_status` and disapproved existing questions on migration so the assessment pool contains only post-migration accepted questions. The candidate repository now requires ACCEPTED plus active/profile association; the selector also requires a published version and its existing age/dimension/answer limits.
- Admin and clinician interfaces now display global review status, and the admin form no longer offers an activation bypass.
- Verification: FastAPI suite 135 passed, 4 skipped; Java suite 146 run, 0 failures/errors, 3 skipped; frontend `npm test` and `npm run build` passed; isolated cross-service review test passed (1) for KEEP, NEEDS_REVISION, DROP. The first deployment exposed an Alembic branch error; migration parent was fixed and rebuilt. Docker services are healthy after repair. Source `git diff --check` passed. PowerShell's local HTTPS smoke request failed certificate negotiation, so browser/proxy authenticated verification remains pending.
- Modified for this update: `assessment-service/migrations/versions/ea03d429a518_require_question_review.py`, question model/repository, admin question API, seed script, related FastAPI tests; Java `ItemReviewService` and test; frontend clinician review types/API/form/queue, admin types/API/form/question bank, and contract check script. Existing generated `frontend/dist` changes remain preserved.
- Pending: authenticated proxy/browser check of review and assessment flow; broader original cross-role goal checks listed below. Existing 370 seeded questions require review before they can enter new assessments. The nominal exposure limit currently receives an exposure count of zero and needs separate persistence work if per-question exposure caps are required.
- Exact next steps: verify the three-state UI in browser with clinician/clinic-manager roles; verify accepted question appears in selection trace and rejected/revision questions do not; review organization-scoped `getReview` and run remaining cross-role proxy checks; rerun relevant suites after any further edits. No active service blocker.

## Update — 2026-12-04

- Corrected the age filter's overlapping-range count. Seeded questions use exactly three primary ranges: 8–12 (118), 12–14 (131), and 14–18 (121). The previous overlap test counted all 370 in the 12–14 group because every range touched age 12 or 14. The queue now assigns each question to exactly one group using its primary `min_age` band; switching bands also clears a question detail from another band. Shared labels and admin question creation ranges match the seeded bank. Frontend tests/build passed and the frontend container was rebuilt.

- The admin screenshot's visible error was a 403 caused by loading `/assessments/payments/price`, which requires the parent role. Added `GET /assessments/payments/admin/price` for admins and switched the admin panel to it. Authenticated request through Nginx now returns 200 and the configured amount.
- Added an age-group accordion to the clinician review queue. It defaults to the elementary primary band, offers the two secondary bands plus all ages, and combines with status/search filters. Each question is counted only in its primary band. The current bank has 118 elementary questions.
- Updated shared age labels and added contract assertions for exclusive age grouping. Frontend `npm test` and `npm run build` passed; FastAPI suite passed (134 passed, 3 skipped). Rebuilt and restarted frontend and assessment containers; `/clinician/reviews` returns 200.
- No HTTP 500 was found in the available Java/FastAPI logs or reproduced by the checked admin requests. The supplied screenshot shows the 403 parent-role error. If a separate 500 recurs, capture its URL/request or a screenshot showing that error for precise diagnosis.
- Docker Hub DNS was unavailable during rebuild. A local temporary `nginx:alpine` tag was made from the existing frontend image so the updated frontend could build offline; no repository file was changed for this workaround.

## Current goal and objective

Connect the site's role-specific frontend flows to the Java backend and FastAPI assessment service. Fix numeric-only selection seed; empty question bank and review lab; school manager student registration and parent child linking; global support access; anonymous profile redirect; and landing message switching. Do not mark the goal complete until cross-role, backend, frontend, and proxy behavior has been verified.

## Completed tasks

- Reviewed the active architecture: React frontend, Spring modular monolith, FastAPI assessment service, PostgreSQL, and Nginx routing. The active frontend source is `frontend/src`.
- Selection lab now accepts decimal digits only, sends an integer seed, and displays question code/content returned by FastAPI.
- FastAPI question administration now supports versioned update and active toggle, returns the fields the frontend needs, and associates new questions with the default selection profile.
- Admin question form and clinician review queue/save requests now match their backend contracts. The clinician queue combines FastAPI questions with Java review metrics, so unreviewed questions appear.
- Java review requests and queue are scoped to an organization, with a matching Liquibase migration and tests.
- School student registration normalizes Persian/Arabic digits and validates national ID and parent mobile numbers. Parent linking validates and explains matching requirements.
- Support is a floating control in the root layout; anonymous users are directed to login. Anonymous profile navigation goes to login. Three landing messages switch when their dots are clicked.
- Converted four Linux container entrypoint/init shell scripts from CRLF to LF and fixed Docker Maven build step, allowing the isolated Compose stack to start.
- Updated the opt-in end-to-end test to follow the actual counselor clinic request and manager approval flow.

## Checks completed

- FastAPI suite: **134 passed, 3 skipped** (Docker Python 3.12 image).
- Java suite: **144 run, 0 failures, 0 errors, 3 skipped** (JDK 24 Docker build image with test directory mounted read-only).
- Frontend `npm test`: passed, including question/review/trace/student contracts, clinic/Jalali checks, anonymous profile redirect, global support presence, and landing dot interactions.
- Frontend `npm run build`: passed before the final test-script edit; no application source changed after that build.
- Isolated Compose stack: PostgreSQL, FastAPI, Java, frontend, and Nginx all started healthy.
- Opt-in cross-service end-to-end suite: **2 passed**, covering roles, school/parent child flow, counselor approval, payments, assessment, reports, transfers, and review synchronization.
- Nginx smoke check at `https://127.0.0.1:18443`: landing returned 200; protected Java, FastAPI, and selection-trace paths returned 401 as expected without a token.

## Modified files

- Root: `Dockerfile`, `PROGRESS.md`.
- FastAPI: `assessment-service/app/api/v1/endpoints/admin_questions.py`, `assessment-service/app/simulation/api/router.py`, `assessment-service/docker-entrypoint.sh`, `assessment-service/tests/test_admin_questions.py`, `assessment-service/tests/test_phase5_e2e.py`.
- Frontend app: `frontend/package.json`, `frontend/src/app/root-layout.tsx`, `frontend/src/app/routes.tsx`, `frontend/src/components/layout/app-sidebar.tsx`.
- Frontend features: `frontend/src/features/admin/api/adminApi.ts`, `frontend/src/features/admin/components/QuestionFormDialog.tsx`, `frontend/src/features/admin/types.ts`, `frontend/src/features/assessment/selection-lab/SelectionLab.tsx`, `frontend/src/features/assessment/selection-lab/api.ts`, `frontend/src/features/business/WorkspacePage.tsx`, `frontend/src/features/business/FloatingSupport.tsx`, `frontend/src/features/business/floating-support.css`, `frontend/src/features/business/student-contract.ts`, `frontend/src/features/clinician/api/clinicianApi.ts`, `frontend/src/features/clinician/components/ItemReviewForm.tsx`, `frontend/src/features/clinician/pages/ReviewQueuePage.tsx`, `frontend/src/features/clinician/types.ts`, `frontend/src/features/landing/landing-view.tsx`, `frontend/src/features/profile/profile-view.tsx`, `frontend/src/styles/landing.css`, `frontend/src/styles/profile.css`.
- Frontend checks: `frontend/scripts/verify-business-contracts.mjs`, `frontend/scripts/verify-panels.mjs`.
- Java infrastructure: `modular-monolith/infrastructure/dev-nginx-entrypoint.sh`, `modular-monolith/infrastructure/target-nginx-entrypoint.sh`, `modular-monolith/infrastructure/target-postgres-init.sh`.
- Java review: `modular-monolith/src/main/java/ir/atlasminds/monolith/modules/consulting/application/dto/SaveReviewRequest.java`, `modular-monolith/src/main/java/ir/atlasminds/monolith/modules/consulting/application/service/ItemReviewService.java`, `modular-monolith/src/main/java/ir/atlasminds/monolith/modules/consulting/persistence/repository/ItemReviewRepository.java`, `modular-monolith/src/main/java/ir/atlasminds/monolith/modules/consulting/web/controller/ItemReviewController.java`, `modular-monolith/src/main/resources/consulting-db/changelog/db.changelog-master.yaml`, `modular-monolith/src/main/resources/consulting-db/changelog/changes/011-scope-item-reviews-to-organization.yaml`, `modular-monolith/src/test/java/ir/atlasminds/monolith/modules/consulting/application/service/ItemReviewServiceTest.java`, `modular-monolith/src/test/java/ir/atlasminds/monolith/modules/consulting/web/controller/ItemReviewControllerTest.java`.
- `frontend/dist` contains tracked deletions/changes and new generated assets from the successful build. Preserve them until deciding whether the repository expects built assets to be committed. No pre-existing user changes were discarded; the working tree was clean at task start.

## Pending tasks

- Audit Java `getReview` for organization scoping: the queue and save paths are scoped, but `getReview` still queries by reviewer/target/version without `orgId`, which may become ambiguous when the same reviewer reviews a question for multiple organizations. Update controller, service, frontend callers, and tests if applicable.
- Add or run a direct authenticated Nginx check for admin question update/toggle and selection trace question content, and for review queue visibility across organizations. Current E2E uses the services directly; proxy smoke test is unauthenticated.
- Recheck the full change diff and any remaining FastAPI routes used by the relevant frontend flows. Run final frontend build and suites after any further edits.
- Decide how to handle generated `frontend/dist` changes without discarding user work; initial working tree was clean and these were generated during this session.
- Do not mark the goal complete until the pending cross-boundary checks pass.

## Current blockers

- No active environment blocker. The isolated local Compose stack was running at the pause point.
- Root `npm run lint` had no root ESLint config; targeted lint surfaced existing `react-hooks/set-state-in-effect` findings in `WorkspacePage.tsx`. The newly introduced effect in `QuestionFormDialog.tsx` was removed. The existing `verify-architecture` script is stale and references a missing `@/services/api/index` path; `npm test` invokes the working checks.

## Exact next steps

1. Inspect `git status` and this file; preserve all current changes.
2. Resolve organization scoping for Java `getReview` if the frontend uses that endpoint; add a focused test.
3. Extend or run an authenticated integration check through Nginx for FastAPI admin create/update/toggle, selection trace, and clinician review queue/save, including organization isolation.
4. Run `npm test` and `npm run build` in `frontend`; run the FastAPI suite and Java suite again if their source changes; rerun the opt-in Compose E2E test if backend contracts change.
5. Review the final diff and generated `frontend/dist` state, then mark the goal complete only when all user requirements are verified.
