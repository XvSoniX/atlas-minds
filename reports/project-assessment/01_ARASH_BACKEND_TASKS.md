<div dir="rtl">

# تسک های آرش

**حوزه مسئولیت:** توسعه و تکمیل میکروسرویس‌های بک‌اند Java / Spring Boot (`gateway-service`, `user-service`, `consulting-service`)  
**مخزن اصلی:** `https://github.com/XvSoniX/next-minds`  
**هدف فاز اول:** رساندن سرویس‌های Gateway، پروفایل کاربر و میزکار جامع مشاوران به وضعیت یکپارچه، امن و آماده اتصال به فرانت‌اند و موتور آزمون (بدون تغییر در هسته تکمیل‌شده `auth-service`؛ سرویس `admin-service` به تسک اول مهدی منتقل شده است).

---

## ماتریس تقدم، تأخر و پیش‌نیازهای بین‌فردی (آرش)

| شناسه تسک | عنوان تسک | پیش‌نیاز (باید منتظر کی/چی بماند؟) | آماده شروع است؟ | پس از انجام، چه کسی/تسکی باز می‌شود؟ |
| :--- | :--- | :--- | :---: | :--- |
| **`ARASH-01`** | تکمیل `gateway-service` (رفع باگ i18n، Jackson3، Routeها، CORS) | `MAHDI-02` (کلیدهای RSA) + `MAHDI-01` (برای Route `admin-service`) | **موازی پس از `MAHDI-02`** | `AIDA-02..06` (کل فرانت)، `MAHDI-04` |
| **`ARASH-02`** | پیاده‌سازی و تکمیل `user-service` (در حال حاضر خالی است) | بدون پیش‌نیاز (قابل شروع فوری و موازی) | **بله (فوری)** | `AIDA-03` (پروفایل)، `MAHDI-03` |
| **`ARASH-03`** | پیاده‌سازی کامل `consulting-service` و میزکار تخصصی مشاوران | `MAHDI-02` (کلید عمومی JWT) + `ARASH-01` (Route گیت‌وی) | **پس از `MAHDI-02`** | `AIDA-06` (میزکار مشاور)، `VAHAB-03` (محدودسازی نقش) |

---

## فهرست تسک‌های اجرایی آرش

### ۱. `ARASH-01` — رفع باگ‌های مسدودکننده و تکمیل `gateway-service` (اولویت P0)
- [ ] اصلاح نام فایل‌های i18n در `gateway-service/src/main/resources/application.yml` (`i18n/message` به جای `i18n/messages`) و افزودن مقدار fallback در `GatewayErrorWriter`.
- [ ] جایگزینی `com.fasterxml.jackson.databind.ObjectMapper` با `tools.jackson.databind.json.JsonMapper` (Jackson 3 در Spring Boot 4.1.0) در `GatewayErrorWriter.java`.
- [ ] تبدیل `CorrelationIdFilter` به `WebFilter` با اولویت بالاتر از Security و اصلاح `GatewayErrorWriter` تا `X-Correlation-ID` در تمام خطاها (از جمله `401`/`403`) حفظ و در هدر پاسخ برگردانده شود.
- [ ] افزودن Routeها و قوانین امنیتی `nextminds.gateway.security.rules` برای:
  - `/api/v1/users/**` → `lb://USER-SERVICE` (`AUTHENTICATED`)
  - `/api/v1/admin/**` → `lb://ADMIN-SERVICE` (`ROLE_ADMIN`)
  - `/api/v1/consulting/**` → `lb://CONSULTING-SERVICE` (`AUTHENTICATED` + کنترل نقش در سرویس)
  - `/api/v1/assessments/**` → `lb://ASSESSMENT-SERVICE` (`AUTHENTICATED`)
- [ ] افزودن هدرهای `Accept-Language` و `X-Correlation-ID` به `globalcors` در Gateway.

---

### ۲. `ARASH-02` — پیاده‌سازی و تکمیل `user-service` (اولویت P1 — در حال حاضر خالی است)
- [ ] طراحی و ایجاد اسکریپت‌های Liquibase در `user-service/src/main/resources/db/changelog/` برای جدول `users` (با ستون یکتای `auth_user_id` بدون Foreign Key به `auth-db`، نام، نام خانوادگی، تاریخ تولد، وضعیت تکمیل پروفایل).
- [ ] پیاده‌سازی Entity، Repository، Service و Mapper (مطابق `user-service/README.md`).
- [ ] پیاده‌سازی کامل کنترلر `/api/v1/users`:
  - `POST /api/v1/users` (ایجاد پروفایل برای `authUserId`)
  - `GET /api/v1/users/{id}` و `GET /api/v1/users/by-auth-id/{authUserId}`
  - `GET /api/v1/users?page=0&size=20&sort=lastName` (صفحه‌بندی)
  - `PUT /api/v1/users/{id}` (ویرایش اطلاعات بدون امکان تغییر `authUserId`)
  - `DELETE /api/v1/users/{id}`
- [ ] اعمال قانون محدوده سنی مجاز (`8` تا `18` سال در `nextminds.user.age-limits.min/max`) با تزریق `Clock` و بازگرداندن کد `422` در صورت خروج از بازه.
- [ ] پیاده‌سازی `@RestControllerAdvice` هماهنگ با RFC 9457 (`application/problem+json`) و تکمیل تست‌های واحد و کنترلر.

---

### ۳. `ARASH-03` — پیاده‌سازی دقیق و جامع `consulting-service` و میزکار مشاوران (اولویت P1)

این سرویس قلب عملیات کلینیکی، مدرسه‌ای و میزکار تخصصی است. تمام بخش‌های زیر باید مو‌به‌مو و با انزوای کامل مستأجر (`org_id`) پیاده‌سازی شوند:

#### الف) زیرساخت پایه، امنیت و دیتابیس (`consulting-db`)
- [ ] افزودن `spring-boot-starter-data-jpa`، `postgresql`، `spring-boot-starter-liquibase`، `spring-boot-starter-validation` و `spring-boot-starter-oauth2-resource-server` به `consulting-service/pom.xml`.
- [ ] حذف `.anyRequest().permitAll()` از `SecurityConfig`، پیکربندی `JwtDecoder` با `public.pem` و تبدیل claim `roles` به `GrantedAuthority` (محدودکردن مسیر عمومی فقط به `/actuator/health/**`).
- [ ] پیاده‌سازی `X-Correlation-ID` Filter و `ConsultingExceptionHandler` (`@RestControllerAdvice`) کاملاً هماهنگ با RFC 9457 (`isSuccess`, `errorCode`, `correlationId`, `errors`).

#### ب) مدل داده Liquibase (جداول دقیق با `hibernate.ddl-auto: validate`)
- [ ] `organizations`: (`id` UUID PK, `name`, `type` [`CLINIC` | `SCHOOL`], `status` [`ACTIVE` | `SUSPENDED`], `quota_limit`, `created_at`).
- [ ] `organization_members`: (`id`, `org_id` FK, `auth_user_id` UUID بدون FK بین‌سرویسی, `role` [`CLINIC_ADMIN` | `CLINICIAN` | `PSYCHOMETRICIAN` | `ANALYST` | `SCHOOL_COUNSELOR`], `is_active`, `joined_at`؛ قید یکتای `(org_id, auth_user_id)`).
- [ ] `member_invites`: (`id`, `org_id` FK, `token_hash` SHA-256 یکتا — هرگز توکن خام در DB نماند، `target_role`, `title`, `expires_at` پیش‌فرض ۳۰ روز، `used_by_user_id`, `used_at`).
- [ ] `examinee_profiles`: (`id`, `org_id` FK, `pseudonym_id` UUID یکتا برای جداسازی PII کودک هنگام ارسال به سرویس آزمون/گزارش، `parent_auth_user_id`, `birth_year_month`, `grade_level`, `created_at`).
- [ ] `parental_consents`: (`id`, `org_id` FK, `examinee_id` FK, `parent_auth_user_id`, `consent_version`, `accepted` boolean, `revoked_at`, `client_ip`, `created_at`).
- [ ] `family_contexts`: (`id`, `examinee_id` FK, `assessment_session_id` nullable, `form_version`, `version_no`, `answers_json` JSONB برای پرسش‌های `P01–P10` بدون نام/مدرسه/تشخیص، `created_at`؛ تغییرناپذیر به عنوان snapshot نشست).
- [ ] `session_quality_records`: (`id`, `assessment_session_id` یکتا, `examinee_id` FK, `self_report_json` JSONB چکاپ کودک، `observer_events_json` JSONB، `disposition` [`INTERPRETABLE` | `CAUTION` | `INSUFFICIENT`], `reason_codes_json` JSONB، `recorded_by_user_id`, `created_at`).
- [ ] `item_reviews`: (`id`, `org_id` nullable, `reviewer_user_id`, `kind` [`ITEM` | `DECISION` | `CASE`], `target_id` مثلاً کد سؤال, `target_version`, `status` [`DRAFT` | `SUBMITTED`], `payload_json` JSONB شامل امتیاز ارتباط با سازه `relevance` ۱–۴، اقدام پیشنهادی و یادداشت، `revision` integer برای Optimistic Concurrency، `updated_at`؛ کلید یکتای `(reviewer_user_id, kind, target_id, target_version)`).
- [ ] `item_review_history`: (`id`, `review_id` FK, `revision`, `status`, `payload_json` JSONB، `changed_at`) — ثبت خودکار snapshot در هر ذخیره.
- [ ] `review_resolutions`: (`id`, `target_id`, `target_version`, `analyst_user_id`, `action` [`NEEDS_REVISION` | `NEEDS_EVIDENCE` | `READY_FOR_PILOT_REVIEW` | `HOLD`], `reason`, `created_at`).
- [ ] `clinical_reports`: (`id`, `org_id` FK, `examinee_id` FK, `assessment_session_id` یکتا, `deterministic_payload_json` JSONB، `clinician_notes`, `edited_narrative`, `status` [`DRAFT_REVIEW_REQUIRED` | `CLINICIAN_REVIEW` | `SIGNED_BY_CLINICIAN`], `signed_by_user_id`, `signed_at`).

#### ج) APIها و قوانین کسب‌وکار دقیق (کنترلرها و سرویس‌ها)
- [ ] **مدیریت سازمان و دعوت‌نامه (`CLINIC_ADMIN`):**
  - `POST /api/v1/consulting/orgs/{orgId}/invites`: تولید لینک دعوت یک‌بارمصرف با نقش مشخص (بدون افشای پسورد یا دسترسی ادمین کل).
  - `POST /api/v1/consulting/invites/{token}/accept`: مصرف اتمیک دعوت‌نامه و افزودن کاربر به `organization_members`.
  - کنترل اکید IDOR: هر کاربر فقط به داده‌های `org_id`هایی دسترسی دارد که عضو فعال آن است.
- [ ] **پروفایل مراجع، رضایت والدین و فرم زمینه (`PARENT`, `CLINICIAN`, `SCHOOL_COUNSELOR`):**
  - `POST /api/v1/consulting/orgs/{orgId}/examinees` و `POST /api/v1/consulting/examinees/{id}/consents` (ثبت و لغو رضایت والدین؛ در صورت نبود رضایت فعال یا لغو آن، شروع آزمون/انتشار کارنامه مسدود می‌شود).
  - `PUT /api/v1/consulting/sessions/{sessionId}/family-context`: ذخیره snapshot پرسش‌های `P01–P10` (پذیرش گزینه‌های «نمی‌دانم / ترجیح می‌دهم پاسخ ندهم»، ممنوعیت درج نام/تشخیص، و عدم تبدیل سابقه کلاس اجباری به امتیاز).
  - `POST /api/v1/consulting/sessions/{sessionId}/quality`: ثبت چکاپ سه‌گزینه‌ای کودک و رویدادهای عینی ناظر و تعیین `INTERPRETABLE` / `CAUTION` / `INSUFFICIENT`.
- [ ] **میزکار داوری سؤالات (`CLINICIAN`, `PSYCHOMETRICIAN`, `ANALYST`):**
  - `PUT /api/v1/consulting/reviews/{kind}/{targetId}`: ذخیره پیش‌نویس (`DRAFT`) یا ثبت نهایی (`SUBMITTED`) با بررسی `revision`؛ در صورت مغایرت `revision` با دیتابیس، برگرداندن **`409 Conflict`**؛ ویرایش مجدد رکورد `SUBMITTED` آن را به `DRAFT` برگرداند تا داور دوباره نهایی کند؛ کپی کامل در `item_review_history` در همان تراکنش.
  - `GET /api/v1/consulting/reviews/queue`: محاسبه صف‌ها به ترتیب اولویت دقیق (`CRITICAL` اگر حداقل یک داور کلید غلط/مبهم یا حذف گزارش کرده باشد ← `DISAGREEMENT` اگر نظر داوران متفاوت باشد ← `REVIEWED` / `UNREVIEWED`) + محاسبه توصیفی نسبت توافق (CVI = تعداد `relevance 3,4` تقسیم بر کل داوران معتبر؛ موارد «خارج از تخصص» از مخرج حذف شوند).
  - `POST /api/v1/consulting/resolutions` (`ANALYST` / `PSYCHOMETRICIAN`): ثبت تصمیم نهایی روی گویه.
- [ ] **چرخه بازبینی و امضای کارنامه (HITL Gate):**
  - `GET /api/v1/consulting/orgs/{orgId}/reports/pending`: لیست گزارش‌های در انتظار بررسی مشاور (`CLINICIAN`).
  - `POST /api/v1/consulting/reports/{reportId}/sign`: ثبت یادداشت بالینی، ویرایش متن و تغییر وضعیت به `SIGNED_BY_CLINICIAN`.
  - `GET /api/v1/consulting/parent/reports/{reportId}` (`PARENT`): **قفل سخت** — اگر وضعیت `SIGNED_BY_CLINICIAN` نباشد یا رضایت والد لغو شده باشد، خطای `403`/`409` برگردد و هرگز پاسخ خام/کلید سؤال افشا نشود.
- [ ] **خروجی‌گیری (`GET /api/v1/consulting/export?format=json|csv`):** نقش‌محور (مشاور فقط گزارش‌های خود/سازمانش؛ تحلیل‌گر کل پروژه).

</div>
