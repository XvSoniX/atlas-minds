# Backend role onboarding

## Roles and access

New accounts register with `identifierType: USERNAME` and retain `ROLE_USER` as a base account role. Existing email credentials can still be used to sign in. `ROLE_USER` alone does not authorize the User, Consulting or Assessment business APIs. The business authorities are `ROLE_SCHOOL_MANAGER`, `ROLE_CLINIC_MANAGER`, `ROLE_COUNSELOR` and `ROLE_PARENT`; `ROLE_ADMIN` is not offered through public onboarding. One account may apply for multiple business roles. Only approved applications produce business authorities in newly issued access tokens. After approval, refresh the access token or sign in again.

Existing `ROLE_USER` assignments are not automatically promoted. Existing assignments with a business role name are not accepted into newly issued tokens unless a corresponding approved application exists. Review existing accounts and any other legacy roles before rollout; no automatic identity verification or role migration is performed.

## API sequence

All endpoints below are under `/api/v1/auth` and require a bearer token. Admin endpoints require `ROLE_ADMIN`.
An existing administrator account must be provisioned outside public registration before applications can be reviewed; this phase does not create or bootstrap one.

1. `PUT /role-applications/{role}` creates or updates a draft. Role is one of `SCHOOL_MANAGER`, `CLINIC_MANAGER`, `COUNSELOR`, or `PARENT`. The JSON fields are `firstName`, `lastName`, `nationalId`, `mobile`, and `organizationName`. Drafts may be incomplete. `GET /role-applications` lists the caller's requests and review notes.
2. Managers upload a PDF, PNG or JPEG using multipart field `file` on `PUT /role-applications/{id}/document`; the limit is 5 MiB. They must also supply the organization name. The admin can download the document at `GET /admin/role-applications/{id}/document`.
3. `POST /role-applications/{id}/otp` starts phone verification; `POST /role-applications/{id}/otp/verify` takes `{ "code": "12345" }`. Changing the mobile invalidates verification. Codes expire after five minutes, allow five attempts, and requests are rate-limited to one per minute per application.
4. `POST /role-applications/{id}/submit` checks identity details, national-ID checksum, phone verification and any role-specific requirements. Counselor submissions require an invitation matching their name and verified mobile; an administrator can create one with `POST /admin/counselor-invitations` and JSON `firstName`, `lastName`, and `mobile`.
5. `GET /admin/role-applications` lists pending requests. `POST /admin/role-applications/{id}/review` accepts `decision` of `APPROVED`, `REJECTED`, or `CHANGES_REQUESTED`; rejection and requested changes require a `note`. Admin approval creates the business-role assignment. Pending and approved requests cannot be edited.

The original invitation endpoint is administrator-only. Clinic-managed invitations and organization approval are described in `docs/backend-organization-applications.md`. Children, payment and assessment ownership are not implemented by this phase.

## OTP and deployment

The default sender fails closed because no SMS provider is configured. The fixed development code is active only when `atlasminds.auth.otp.development-enabled=true` and Spring's `dev` or `test` profile is active, and is refused when `prod` or `production` is active. The development Compose service opts into `dev` and accepts `DEV_OTP_CODE`, defaulting to `12345`. Do not use that code or configuration for real users. Replace `OtpSender` and its development implementation when the SMS provider is available; no real SMS is sent now.

`008-role-onboarding.yaml` adds roles and onboarding tables to the Auth database without changing older changesets. The isolated development schema bootstrap applies pending changes only to its explicitly marked development cluster after checking Liquibase history. Normal application startup still has Liquibase disabled. Existing production databases require a separately reviewed migration and backup; they have not been migrated or tested here. Assessment review synchronization now requires an explicitly configured `INTERNAL_SERVICE_TOKEN` or an authorized token; the previous known default secret is disabled.

JWT role changes take effect on newly issued tokens; existing tokens remain valid until expiry. This phase does not provide immediate cross-service token revocation. The old assessment workflow still models the authenticated subject as the test taker; the parent-child relationship, payment enforcement and child-specific assessment flow remain future work and must be completed before the new business workflow is used for real assessments.
