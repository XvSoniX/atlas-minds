# Backend Phase 5 validation

Run on 2026-12-03 on branch `business-new-features`. These results concern a disposable local environment, not production. The frontend was outside the requested scope and was not built or tested.

## Environment

- Docker Compose project `zango-phase5-isolated` used separate PostgreSQL and key volumes, the repository's Compose configuration, and a temporary override. The Java image contained the current locally packaged JAR. Assessment used the existing local image with the current `assessment-service` directory mounted read-only. PostgreSQL was version 16; schema bootstrap completed successfully and both application services became healthy.
- The end-to-end test called the actual HTTP APIs between the two services and PostgreSQL. Because public registration cannot create an administrator, it inserted the administrator role for a newly registered test account directly into the disposable Auth database. All remaining business operations used HTTP APIs. The test requires `PHASE5_DISPOSABLE_CONFIRM=zango-phase5-isolated`; never point it at a database containing real data.
- Development OTP was `12345`, and payment used the development mock gateway. This does not test an SMS provider, a real gateway, or a production deployment.

## Executed tests

- `./mvnw -o -q -f modular-monolith/pom.xml test`: 140 tests discovered, 137 passed, 3 skipped, no failures or errors. The three skipped methods in `DisposablePostgresIntegrationTest` require `PHASE7_POSTGRES_TEST`; they were not run.
- Assessment `pytest -q -p no:cacheprovider` inside the isolated container with `PHASE5_DISPOSABLE_CONFIRM=zango-phase5-isolated`: 134 passed, 1 skipped. The skipped PostgreSQL concurrency test was subsequently executed separately against a fresh `phase4_test` database in the same disposable PostgreSQL instance, after `alembic upgrade head`: 1 passed.
- `test_phase5_e2e.py::test_registration_payment_assessment_report_and_transfer` covers registration, approval, incorrect OTP, unapproved access denial, two approved schools, verified parent matching, invalid Jalali date, mismatched parent phone, two parents and denial of a third, price, school-specific and expired coupons, failed payment without consuming the coupon, successful payment, duplicate coupon rejection, 100% discount, assessment start and completion, both parents' report access, counselor report grouping, school status at all three stages, invalid destination, approval by both schools, and preservation of the original school name in report grouping after transfer.
- `JalaliDateTest::calculatesAgeAcrossBirthdayAndLeapDay` checks Gregorian age calculation around an ordinary birthday and a Jalali leap-day conversion. `JalaliDateTest::convertsNewYearAndLeapDays` covers conversion and invalid dates. This does not establish exhaustive age-band coverage for every question and date.
- The real HTTP run exposed error dispatch being denied by the fallback Spring Security chain: a wrong OTP returned 403 instead of 400. Allowing servlet `ERROR` dispatch in that fallback chain restored the actual error status; normal direct requests remain subject to the existing rules. The end-to-end test checks both incorrect OTP and protected access.

## Remaining work and limits

- Replace the development OTP sender with the purchased SMS provider and verify delivery, expiry, retry and abuse controls against that provider.
- Integrate a real payment provider and verify server-side callback authenticity, settlement, retries, reconciliation, refund handling and failure recovery. The mock payment result is development-only.
- The frontend, browser flow, production Docker image builds and deployment were not tested. The temporary Compose override and local image are not a production deployment recipe.
- Existing production data, database migrations against existing installations, load, resilience and complete age/question-band boundaries remain unverified. Passing the local tests does not establish production readiness.
- Counselor access to all schools' reports follows the current temporary business rule; restrict it to authorized schools or students when that policy is implemented.
