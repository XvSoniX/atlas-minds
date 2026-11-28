# نقشه راه توسعه آینده پروژه (`04_FUTURE_ROADMAP`)

**تاریخ تدوین:** ۵ آذر ۱۴۰۵ (۲۵ نوامبر ۲۰۲۶)  
**مبنا:** شکاف‌های شناسایی‌شده در `03_TECHNICAL_GAP_ANALYSIS.md` و تصمیمات معماری `06_ARCHITECTURAL_DECISIONS.md`  
**اصل مرجع `auth-service`:** سرویس `auth-service` تکمیل‌شده در نظر گرفته شده و **هیچ تسکی برای بازنویسی یا توسعه مجدد آن در این نقشه راه وجود ندارد**.

---

## ۱. نمای کلی اولویت‌ها و گراف وابستگی

| اولویت | تعداد تسک | تمرکز اصلی |
| :---: | :---: | :--- |
| **P0** | ۸ | رفع باگ‌های مسدودکننده اجرا/تست، ایمن‌سازی `consulting-service` و Gateway، بستن تصمیمات معماری مبنا، CI پایه |
| **P1** | ۱۰ | دیتابیس و مدل Multi-Tenant، موتور ارزیابی انطباقی قطعی، API آزمون، پایپلاین HITL و LLM، صفحات اصلی Frontend، Rate Limit و تست‌های یکپارچه |
| **P2** | ۷ | Circuit Breaker، پورتال B2B2C کلینیک/مدرسه، پرداخت بومی، بدهی‌های فنی Frontend، RTL/TTS فارسی، Audit Log بالینی، Observability |
| **P3** | ۴ | B2B Headless API، OpenAPI Codegen، ArchUnit و بهینه‌سازی زیرساخت بیلد، پایش طولی و کالیبراسیون آماری گویه‌ها |

```mermaid
flowchart TD
    P01["TASK-P0-01: نهایی‌سازی ADR-001/002/003"] --> P11["TASK-P1-01: دیتابیس و Schema دامنه"]
    P01 --> P13["TASK-P1-03: موتور CAT قطعی"]
    P02["TASK-P0-02: رفع باگ i18n و Jackson3 در Gateway"] --> P07["TASK-P0-07: همبستگی CorrelationId و ProblemDetail"]
    P03["TASK-P0-03: یکسان‌سازی کلید RSA و تست Gateway"] --> P04["TASK-P0-04: امنیت JWT در consulting-service"]
    P03 --> P05["TASK-P0-05: Route و CORS در Gateway"]
    P04 --> P06["TASK-P0-06: Postgres/Liquibase و Compose"]
    P06 --> P11
    P11 --> P12["TASK-P1-02: مدیریت سازمان و رضایت والدین"]
    P11 --> P14["TASK-P1-04: API چرخه آزمون"]
    P13 --> P14
    P14 --> P15["TASK-P1-05: پایپلاین ناهمزمان گزارش LLM + HITL"]
    P05 --> P16["TASK-P1-06: احراز هویت و Refresh در Frontend"]
    P14 --> P17["TASK-P1-07: رابط آزمون انطباقی Frontend"]
    P15 --> P18["TASK-P1-08: پنل بالینی HITL و کارنامه والد"]
    P07 --> P10["TASK-P1-10: تست E2E و به‌روزرسانی مستندات"]
    P05 --> P10
    P09["TASK-P1-09: Rate Limiting و Redis"] --> P10
```

---

## ۲. تسک‌های اولویت P0 (ضروری و مسدودکننده)

### `TASK-P0-01` — تصویب و تثبیت تصمیمات معماری کلیدی (`ADR-001`, `ADR-002`, `ADR-003`)
- **شرح دقیق وظیفه:** برگزاری جلسه تصمیم‌گیری معماری و ثبت مصوبه نهایی تیم برای سه موضوع مبنایی: (۱) استک اجرای موتور CAT و AI (درون جاوا `consulting-service` یا سایدکار پایتون پشت آن)، (۲) مدل Multi-Tenancy کلینیک/مدرسه با مصرف `auth-service` بدون تغییر هسته آن، و (۳) اسکوپ MVP روان‌سنجی (۲ بعد پایه $G_f$ و $G_v$ + مدل B2B2C با HITL).
- **دلیل انجام:** رفع `GAP-ARCH-01`, `GAP-ARCH-03`, `GAP-DOC-01`.
- **اولویت:** `P0`
- **وضعیت فعلی:** تعریف‌نشده / تعارض بین `analysis/` و کد `consulting-service`.
- **سرویس یا بخش مرتبط:** کل سیستم (`consulting-service`, `gateway-service`, `frontend`, `docs/`).
- **وابستگی:** ندارد (نقطه شروع).
- **میزان پیچیدگی تقریبی:** Low (تصمیم معماری و قراردادنویسی).
- **خروجی مورد انتظار:** نسخه `Accepted` اسناد `ADR-001` تا `ADR-003` در `docs/adr/` و قرارداد OpenAPI پیش‌نویس برای `consulting-service`.
- **Acceptance Criteria:** امضای تصمیم توسط Tech Lead، معمار Backend و مشاور روان‌سنجی؛ مشخص شدن قطعی زبان موتور CAT/LLM و پورت سرویس‌ها.
- **تست‌های موردنیاز:** بازبینی طراحی (Design Review Checklist).
- **ریسک‌ها و ملاحظات:** تاخیر در این تصمیم باعث شروع اشتباه پیاده‌سازی در `consulting-service` می‌شود.

### `TASK-P0-02` — رفع باگ i18n و ناسازگاری Jackson در `gateway-service`
- **شرح دقیق وظیفه:** (۱) اصلاح `spring.messages.basename` در `gateway-service/src/main/resources/application.yml` (خط ۷۴) به `i18n/message` (یا هم‌نام‌سازی فایل‌های `message*.properties` به `messages*.properties`) و افزودن مقدار fallback امن در `GatewayErrorWriter`؛ (۲) جایگزینی `com.fasterxml.jackson.databind.ObjectMapper` با `tools.jackson.databind.json.JsonMapper` (استاندارد Boot 4.1.0 مشابه `AuthSecurityErrorHandler`) در `GatewayErrorWriter.java`.
- **دلیل انجام:** رفع `GAP-BE-01` و `GAP-BE-02`.
- **اولویت:** `P0`
- **وضعیت فعلی:** باگ فعال در `GatewayErrorWriter.java` و `application.yml`.
- **سرویس یا بخش مرتبط:** `gateway-service`.
- **وابستگی:** ندارد.
- **میزان پیچیدگی تقریبی:** Low.
- **خروجی مورد انتظار:** تولید بدون خطای پاسخ‌های `application/problem+json` به دو زبان فارسی (پیش‌فرض) و انگلیسی (`Accept-Language: en`).
- **Acceptance Criteria:** تمام ۸ کد خطای `GatewayErrorCode` برای دو زبان `fa` و `en` خروجی JSON معتبر با فیلدهای `title`, `detail`, `errorCode`, `isSuccess=false` برگردانند و هیچ `NoSuchMessageException` رخ ندهد.
- **تست‌های موردنیاز:** تست واحد و `WebTestClient` برای `GatewayErrorWriter` و مسیرهای 401/403/404.
- **ریسک‌ها و ملاحظات:** بررسی سازگاری سریال‌سازی `ProblemDetail` در `JsonMapper` (مشابه پیکربندی پیش‌فرض Boot 4 در `auth-service`).

### `TASK-P0-03` — یکسان‌سازی پیکربندی کلیدهای RSA و رفع شکست تست کانتکست `gateway-service`
- **شرح دقیق وظیفه:** (۱) هم‌تراز کردن نام متغیرهای محیطی و مسیرهای کلید در `docker-compose.yml`، `.env.example` و `README.md` (`JWT_PRIVATE_KEY_FILE` و `JWT_PUBLIC_KEY_FILE` یا `*_PATH` با مسیر واحد)؛ (۲) اصلاح `gateway-service/src/test/resources/application.yml` برای استفاده از یک کلید تست مشخص (در `src/test/resources/` یا تولید جفت‌کلید RSA موقت در `@DynamicPropertySource` در تست) تا تست‌ها در ماشین کلین اجرا شوند.
- **دلیل انجام:** رفع `GAP-SEC-02`, `GAP-QA-01`, `GAP-DOC-02`.
- **اولویت:** `P0`
- **وضعیت فعلی:** تست `GatewayServiceApplicationTests` و اجرای لوکال Gateway بدون فایل دستی `public.pem` شکست می‌خورد (`gateway-service.log`).
- **سرویس یا بخش مرتبط:** `gateway-service`, `docker-compose.yml`, `.env.example`, `README.md`.
- **وابستگی:** ندارد.
- **میزان پیچیدگی تقریبی:** Low.
- **خروجی مورد انتظار:** اجرای موفق `./mvnw test` روی ماژول `gateway-service` در مخزن تازه‌کلون‌شده و مستندات هم‌خوان با `docker-compose.yml`.
- **Acceptance Criteria:** `./mvnw -pl gateway-service test` بدون وجود هیچ فایل `.pem` دستی در مسیر ریشه یا `keys/` با کد `0` پاس شود؛ `docker compose config` بدون خطای متغیر اجرا شود.
- **تست‌های موردنیاز:** تست کانتکست Gateway و تست امضا/اعتبارسنجی JWT با کلید موقت تست.
- **ریسک‌ها و ملاحظات:** هرگز کلید خصوصی واقعی یا تست حساس نباید در مسیر غیرتستی کامیت شود؛ استفاده از تولید جفت‌کلید در حافظه هنگام تست امن‌ترین روش است.

### `TASK-P0-04` — پیاده‌سازی امنیت RS256 JWT Resource Server در `consulting-service`
- **شرح دقیق وظیفه:** افزودن `spring-boot-starter-oauth2-resource-server` به `consulting-service/pom.xml`، پیکربندی `JwtDecoder` با کلید عمومی (`JWT_PUBLIC_KEY_PATH`), اعتبارسنجی `RS256`, `issuer` (`zango.jwt.issuer`), `audience` (`zango`), و `sub` (هم‌تراز با `gateway-service`)؛ تبدیل claim `roles` به `GrantedAuthority` بدون پیشوند مضاعف؛ حذف `.anyRequest().permitAll()` از `consulting-service/SecurityConfig.java` و محدود کردن مسیرهای عمومی فقط به `/actuator/health/**` (و در صورت نیاز Swagger در محیط غیرتولید).
- **دلیل انجام:** رفع `GAP-SEC-01` و حذف هشدار `UserDetailsServiceAutoConfiguration` (`GAP-DEBT-01`).
- **اولویت:** `P0`
- **وضعیت فعلی:** در حال حاضر `consulting-service` بدون هیچ احراز هویتی کاملاً باز است.
- **سرویس یا بخش مرتبط:** `consulting-service`.
- **وابستگی:** `TASK-P0-03` (استانداردسازی متغیر/مسیر `public.pem`).
- **میزان پیچیدگی تقریبی:** Medium.
- **خروجی مورد انتظار:** `SecurityConfig` و `JwtConfig` در `consulting-service` که فقط درخواست‌های دارای Bearer JWT معتبر را بپذیرد.
- **Acceptance Criteria:** هر درخواست به `/api/v1/consulting/**` بدون توکن `401` و با نقش نامعتبر `403` بگیرد؛ در لاگ راه‌اندازی دیگر `Using generated security password` چاپ نشود.
- **تست‌های موردنیاز:** تست‌های `@WebMvcTest` برای سناریوهای بدون توکن، توکن نامعتبر، منقضی، `aud`/`iss` اشتباه، و نقش‌های مجاز/غیرمجاز.
- **ریسک‌ها و ملاحظات:** عدم هم‌خوانی `JWT_ISSUER` یا `JWT_AUDIENCE` بین `auth-service`، `gateway-service` و `consulting-service` منجر به رد همه توکن‌ها می‌شود.

### `TASK-P0-05` — افزودن مسیریابی `consulting-service` و اصلاح CORS در `gateway-service`
- **شرح دقیق وظیفه:** (۱) افزودن Route جدید برای `consulting-service` (`Path=/api/v1/consulting/**` به مقصد `lb://CONSULTING-SERVICE`) در `gateway-service/src/main/resources/application.yml`؛ (۲) تعریف قواعد `zango.gateway.security.rules` برای مسیرهای جدید (پیش‌فرض `AUTHENTICATED` و قواعد نقش برای مسیرهای ادمین/بالینی)؛ (۳) افزودن هدرهای `Accept-Language` و `X-Correlation-ID` به `globalcors.allowed-headers` و `exposed-headers` (`X-Correlation-ID`).
- **دلیل انجام:** رفع `GAP-ARCH-02` و `GAP-SEC-03`.
- **اولویت:** `P0`
- **وضعیت فعلی:** Gateway هیچ Routeی به `consulting-service` ندارد و هدرهای زبان و Correlation در CORS مسدود می‌شوند.
- **سرویس یا بخش مرتبط:** `gateway-service`.
- **وابستگی:** `TASK-P0-02`, `TASK-P0-03`, `TASK-P0-04`.
- **میزان پیچیدگی تقریبی:** Low.
- **خروجی مورد انتظار:** هدایت کامل ترافیک `/api/v1/consulting/**` از طریق Gateway و عبور موفق Preflight CORS از Frontend.
- **Acceptance Criteria:** درخواست `OPTIONS` با هدرهای `Authorization, Content-Type, Accept, Accept-Language, X-Correlation-ID` کد `200` بگیرد و هدر `X-Correlation-ID` در `Access-Control-Expose-Headers` وجود داشته باشد.
- **تست‌های موردنیاز:** تست WebFlux برای مسیریابی و CORS preflight.
- **ریسک‌ها و ملاحظات:** ترتیب قوانین در `zango.gateway.security.rules` حیاتی است؛ قوانین اختصاصی باید قبل از قوانین عمومی بیایند.

### `TASK-P0-06` — اتصال PostgreSQL + Liquibase در `consulting-service` و تکمیل `docker-compose.yml`
- **شرح دقیق وظیفه:** (۱) افزودن `spring-boot-starter-data-jpa`، `postgresql`، `spring-boot-starter-liquibase` و `spring-boot-starter-validation` به `consulting-service/pom.xml`؛ (۲) پیکربندی `datasource`, `jpa.hibernate.ddl-auto=validate` و `liquibase` با فایل پایه `db.changelog-master.yaml` در `consulting-service`؛ (۳) افزودن سرویس‌های `consulting-db` (PostgreSQL 16 با volume مجزا) و `consulting-service` (وابسته به سلامت `discovery-service` و `consulting-db` و مانت read-only کلید `public.pem`) به `docker-compose.yml`.
- **دلیل انجام:** رفع `GAP-DB-01` و `GAP-INFRA-01`.
- **اولویت:** `P0`
- **وضعیت فعلی:** `consulting-service` فاقد دیتابیس و حضور در `docker-compose.yml` است.
- **سرویس یا بخش مرتبط:** `consulting-service`, `docker-compose.yml`, `.env.example`.
- **وابستگی:** `TASK-P0-03`, `TASK-P0-04`.
- **میزان پیچیدگی تقریبی:** Medium.
- **خروجی مورد انتظار:** بالا آمدن کامل شبکه ۴ سرویس (`discovery`, `auth`, `gateway`, `consulting`) به همراه ۲ دیتابیس ایزوله با `docker compose up`.
- **Acceptance Criteria:** `consulting-service` در Compose با سلامت `UP` در Eureka ثبت شود، Liquibase changelog پایه اجرا شود و `ddl-auto: validate` موفق باشد.
- **تست‌های موردنیاز:** تست راه‌اندازی Compose و تست `application-test.yml` (ایزوله از دیتابیس واقعی یا با Testcontainers).
- **ریسک‌ها و ملاحظات:** حفظ الگوی Database-per-Service؛ `consulting-service` نباید هیچ دسترسی مستقیمی به `auth-db` داشته باشد.

### `TASK-P0-07` — یکپارچه‌سازی `X-Correlation-ID` و قرارداد خطای `ProblemDetail` بین Gateway و Consulting
- **شرح دقیق وظیفه:** (۱) در `gateway-service`: تبدیل منطق `CorrelationIdFilter` به یک `WebFilter` با اولویت بالاتر از `SecurityWebFilterChain` (یا خواندن/تولید یکپارچه `X-Correlation-ID` پیش از لایه Security) و اصلاح `GatewayErrorWriter` تا `correlationId` را از Exchange بخواند و روی هدر پاسخ نیز ست کند؛ (۲) در `consulting-service`: افزودن فیلتر `OncePerRequestFilter` برای خواندن/تولید `X-Correlation-ID`، قرار دادن آن در SLF4J MDC، و پیاده‌سازی `ConsultingExceptionHandler` (`@RestControllerAdvice`) و `ConsultingSecurityErrorHandler` هماهنگ با فرمت `application/problem+json` و `i18n` فارسی/انگلیسی.
- **دلیل انجام:** رفع `GAP-ARCH-05` و `GAP-BE-04`.
- **اولویت:** `P0`
- **وضعیت فعلی:** `GatewayErrorWriter` یک UUID تصادفی می‌سازد و `consulting-service` فاقد مدیریت خطای استاندارد است.
- **سرویس یا بخش مرتبط:** `gateway-service`, `consulting-service`.
- **وابستگی:** `TASK-P0-02`, `TASK-P0-04`.
- **میزان پیچیدگی تقریبی:** Medium.
- **خروجی مورد انتظار:** حفظ یک `correlationId` واحد در لاگ‌ها و بدنه خطای `ProblemDetail` از ورود به Gateway تا سرویس پایین‌دستی و پاسخ نهایی به `ApiError` فرانت‌اند.
- **Acceptance Criteria:** ارسال یک `X-Correlation-ID` معتبر در درخواست، دقیقاً همان مقدار را در هدر پاسخ و در بدنه JSON خطاهای `400/401/403/404/500` برگرداند.
- **تست‌های موردنیاز:** تست واحد فیلترها و تست یکپارچه بررسی هدر و بدنه `ProblemDetail`.
- **ریسک‌ها و ملاحظات:** جلوگیری از تزریق مقادیر نامعتبر/طولانی در هدر `X-Correlation-ID` (اعتبارسنجی فرمت UUID مشابه `CorrelationIdFilter` فعلی).

### `TASK-P0-08` — راه‌اندازی خط لوله CI پایه برای Backend و Frontend
- **شرح دقیق وظیفه:** ایجاد Workflow در `.github/workflows/ci.yml` برای اجرای خودکار روی Pull Request و Push: (۱) اجرای `./mvnw -B test` با JDK 24، (۲) اجرای `npm --prefix frontend ci`, `npm --prefix frontend run lint`, `npm --prefix frontend run build`, `npm --prefix frontend run test`، و (۳) اعتبارسنجی سینتکس `docker compose config`.
- **دلیل انجام:** رفع `GAP-INFRA-02`.
- **اولویت:** `P0`
- **وضعیت فعلی:** هیچ پایپلاین CI وجود ندارد.
- **سرویس یا بخش مرتبط:** کل مخزن.
- **وابستگی:** `TASK-P0-02`, `TASK-P0-03` (تا تست‌های فعلی بدون شکست روی کلین ریپو اجرا شوند).
- **میزان پیچیدگی تقریبی:** Low.
- **خروجی مورد انتظار:** چک خودکار وضعیت بیلد و تست پیش از Merge هر PR.
- **Acceptance Criteria:** اجرای موفق کامل Workflow روی شاخه اصلی بدون نیاز به اسرار خارجی.
- **تست‌های موردنیاز:** اجرای آزمایشی Workflow روی یک PR تست.
- **ریسک‌ها و ملاحظات:** کش کردن `.m2/repository` و `frontend/node_modules` برای جلوگیری از کندی CI.

---

## ۳. تسک‌های اولویت P1 (بسیار مهم — هسته MVP)

### `TASK-P1-01` — طراحی و اجرای Schema دیتابیس دامنه مشاوره و ایزوله‌سازی PII کودکان
- **شرح دقیق وظیفه:** نوشتن اسکریپت‌های Liquibase در `consulting-service` برای جداول اصلی بر اساس `ADR-007` و `ADR-003`:
  - `organizations` (نوع: `CLINIC` | `SCHOOL`، وضعیت، تنظیمات سهم/سهمیه)
  - `organization_members` (`user_id` از `auth-service`, `org_id`, نقش سازمانی `CLINIC_ADMIN` / `CLINICIAN` / `SCHOOL_COUNSELOR`)
  - `examinee_profiles` (نگهداری کد مستعار `pseudonym_id`، سن، پایه تحصیلی؛ تفکیک از داده‌های مستقیم هویتی یا دسترسی محدود برای والد/سرپرست)
  - `parental_consents` (نسخه متن رضایت‌نامه، زمان تایید، آی‌پی/متادیتا، وضعیت فعال)
  - `assessment_items` و `item_versions` + جدول مجزای `item_answer_keys` (جداسازی کلید پاسخ صحیح و پارامترهای $a, b, c$، برچسب `CALIBRATED`/`UNCALIBRATED`، بعد CHC)
  - `assessment_sessions` (`id`, `org_id`, `examinee_pseudonym_id`, وضعیت، تاریخچه $\theta$ و $SE$، پرچم‌های ناهنجاری)
  - `item_responses` (`session_id`, `item_version_id`, `idempotency_key` یکتا، `response_time_ms`, `is_correct`, `is_rapid_guess`, `theta_after`)
  - `clinical_reports` (خروجی قطعی JSON، پیش‌نویس متنی LLM، نسخه ویرایش‌شده توسط متخصص، وضعیت HITL، `signed_by_user_id`, `signed_at`).
- **دلیل انجام:** رفع `GAP-DB-01`, `GAP-DB-02`, `GAP-ARCH-03`.
- **اولویت:** `P1`
- **وضعیت فعلی:** هیچ جدول دامنه‌ای وجود ندارد.
- **سرویس یا بخش مرتبط:** `consulting-service`.
- **وابستگی:** `TASK-P0-01`, `TASK-P0-06`.
- **میزان پیچیدگی تقریبی:** High.
- **خروجی مورد انتظار:** تغییرات Liquibase با ایندکس‌ها، قیود یکتا (`idempotency_key`) و Entityهای JPA هم‌خوان.
- **Acceptance Criteria:** اجرای موفق Liquibase از صفر روی PostgreSQL 16 و پاس شدن `hibernate.ddl-auto=validate`؛ عدم وجود کلید پاسخ در DTOهای خروجی.
- **تست‌های موردنیاز:** تست‌های Repository و Liquibase با Testcontainers PostgreSQL.
- **ریسک‌ها و ملاحظات:** دقت در استفاده از `JSONB` برای پارامترهای انعطاف‌پذیر در عین حفظ ستون‌های ایندکس‌دار برای گزارش‌گیری.

### `TASK-P1-02` — پیاده‌سازی سرویس مدیریت سازمان، نقش سازمانی و رضایت والدین
- **شرح دقیق وظیفه:** پیاده‌سازی Endpointها و سرویس‌های مدیریت `Organization`, `OrganizationMember`, `ExamineeProfile` و `ParentalConsent` در `consulting-service` با رعایت انزوای Tenant (هر متخصص/مدرسه فقط به داده‌های `org_id` خود دسترسی دارد) و مسدودکردن ایجاد نشست آزمون بدون رضایت فعال والدین.
- **دلیل انجام:** رفع `GAP-ARCH-03`, `GAP-SEC-06`, `GAP-DB-02`.
- **اولویت:** `P1`
- **وضعیت فعلی:** پیاده‌سازی‌نشده.
- **سرویس یا بخش مرتبط:** `consulting-service`, `gateway-service` (تنظیم دسترسی در `rules`).
- **وابستگی:** `TASK-P1-01`, `TASK-P0-04`, `TASK-P0-05`.
- **میزان پیچیدگی تقریبی:** Medium.
- **خروجی مورد انتظار:** APIهای CRUD عضویت سازمانی، ایجاد پروفایل دانش‌آموز و ثبت رضایت والدین با مستعارسازی خودکار `pseudonym_id`.
- **Acceptance Criteria:** کاربر سازمان A نتواند پروفایل یا نشست سازمان B را بخواند (تست IDOR)؛ تلاش برای شروع آزمون بدون رضایت والدین خطای `400/403` استاندارد بدهد.
- **تست‌های موردنیاز:** تست‌های واحد منطق Tenant و تست‌های امنیت/IDOR روی کنترلرها.
- **ریسک‌ها و ملاحظات:** هماهنگی دقیق با `userId` (`sub` در JWT صادرشده از `auth-service`).

### `TASK-P1-03` — پیاده‌سازی موتور ارزیابی انطباقی قطعی (Deterministic CAT Engine)
- **شرح دقیق وظیفه:** پیاده‌سازی هسته ریاضی-روان‌سنجی مطابق `ADR-001` و `ADR-003` (مبتنی بر ۲ عامل اصلی CHC در فاز MVP: استدلال سیال/منطقی $G_f$ و پردازش دیداری-فضایی $G_v$) شامل:
  - برآوردگر توانایی ($\theta$) و خطای استاندارد ($SE$) بدون هیچ دخالت LLM
  - منطق انتخاب گویه بعدی با رعایت پوشش ابعاد، جلوگیری از تکرار و کنترل نرخ نمایش گویه (Exposure control)
  - مکانیزم تشخیص پاسخ‌های شتاب‌زده (`response_time_ms < threshold`) و ثبت وزن صفر یا پرچم ناهنجاری
  - شرط توقف (حداقل گویه، حداکثر گویه یا رسیدن به آستانه $SE$).
- **دلیل انجام:** رفع `GAP-ARCH-01`, `GAP-BE-03`.
- **اولویت:** `P1`
- **وضعیت فعلی:** فقط در مستندات `analysis/` به صورت مفهومی مطرح شده است.
- **سرویس یا بخش مرتبط:** `consulting-service` (یا سرویس سایدکار پایتون در صورت تصویب گزینه دوم در `ADR-001`).
- **وابستگی:** `TASK-P0-01`.
- **میزان پیچیدگی تقریبی:** High.
- **خروجی مورد انتظار:** ماژول خالص، stateless و کاملاً تست‌پذیر محاسبه $\theta$، $SE$ و انتخاب گویه با شبیه‌سازی مونت‌کارلو.
- **Acceptance Criteria:** با ورودی یکسان، خروجی $\theta$ و $SE$ صددرصد تکرارپذیر باشد؛ پاسخ‌های `<2000ms` به درستی پرچم‌گذاری شوند؛ زمان اجرای یک گام انتخاب گویه `< 50ms` باشد.
- **تست‌های موردنیاز:** تست‌های واحد ریاضی (آزمایش پاسخ تمام‌درست، تمام‌غلط، شتاب‌زده، بن‌بست بانک سؤال) و تست شبیه‌سازی آماری با داده‌های مصنوعی.
- **ریسک‌ها و ملاحظات:** عدم ادعای کالیبراسیون آماری تا زمان اجرای پایلوت؛ تگ صریح `UNCALIBRATED` / `CALIBRATED` در خروجی موتور.

### `TASK-P1-04` — پیاده‌سازی APIهای چرخه آزمون در `consulting-service`
- **شرح دقیق وظیفه:** پیاده‌سازی کنترلرها و سرویس‌های تراکنشی چرخه آزمون (`/api/v1/consulting/sessions`): ایجاد نشست، دریافت گویه بعدی (بدون فیلد پاسخ صحیح)، ثبت پاسخ با پشتیبانی اجباری از `Idempotency-Key` برای جلوگیری از ثبت مضاعف در قطع/وصل شبکه، پایان‌دادن آزمون و محاسبه نتیجه نهایی قطعی.
- **دلیل انجام:** رفع `GAP-BE-03` و `GAP-PERF-01`.
- **اولویت:** `P1`
- **وضعیت فعلی:** پیاده‌سازی‌نشده.
- **سرویس یا بخش مرتبط:** `consulting-service`.
- **وابستگی:** `TASK-P1-01`, `TASK-P1-02`, `TASK-P1-03`, `TASK-P0-07`.
- **میزان پیچیدگی تقریبی:** High.
- **خروجی مورد انتظار:** REST API کامل و امن با بررسی مالکیت نشست (`sub` + `org_id`) و قفل همزمانی هنگام ثبت پاسخ.
- **Acceptance Criteria:** ارسال دو درخواست هم‌زمان با یک `Idempotency-Key` فقط یک بار پاسخ را ثبت کرده و همان پاسخ قبلی را برگرداند؛ خروجی `next-item` هرگز کلید صحیح را فاش نکند.
- **تست‌های موردنیاز:** تست یکپارچه کامل چرخه شروع تا پایان آزمون + تست همزمانی Idempotency.
- **ریسک‌ها و ملاحظات:** محافظت در برابر ارسال دستکاری‌شده `response_time_ms` (مقایسه با timestamp سرور).

### `TASK-P1-05` — پیاده‌سازی پایپلاین ناهمزمان تولید پیش‌نویس گزارش LLM و جریان تایید HITL
- **شرح دقیق وظیفه:** پیاده‌سازی (۱) پردازشگر ناهمزمان پس از پایان آزمون (`SCORED -> DRAFT_GENERATING -> READY_FOR_REVIEW`) بدون بلاک کردن کاربر و بدون عبور از Timeout ۵ ثانیه‌ای Gateway؛ (۲) لایه De-identification سخت‌گیرانه (ارسال صرفاً `pseudonym_id`, سن، مقادیر $\theta$، $SE$ و پرچم‌ها به LLM — صفر PII)؛ (۳) کلاینت قابل تعویض LLM (پشتیبان از پروایدر داخلی/OpenAI-compatible) با گاردریل واژگان غیربالینی (ممنوعیت تشخیص بیماری/IQ)؛ و (۴) Endpointهای روانشناس برای مشاهده پیش‌نویس، ویرایش متن و امضای نهایی (`SIGNED_BY_CLINICIAN`) پیش از نمایش به والد/دانش‌آموز.
- **دلیل انجام:** رفع `GAP-ARCH-04`, `GAP-DB-02`, `GAP-BE-03`.
- **اولویت:** `P1`
- **وضعیت فعلی:** پیاده‌سازی‌نشده.
- **سرویس یا بخش مرتبط:** `consulting-service` (یا با سایدکار AI طبق `ADR-001`).
- **وابستگی:** `TASK-P1-01`, `TASK-P1-04`.
- **میزان پیچیدگی تقریبی:** Very High.
- **خروجی مورد انتظار:** جریان کامل تولید پیش‌نویس ساختاریافته و قفل سخت عدم دسترسی والد به گزارش پیش از تایید متخصص.
- **Acceptance Criteria:** هیچ درخواست والد قبل از وضعیت `SIGNED_BY_CLINICIAN` نتواند کارنامه را دریافت کند (`403/409`)؛ در Payload خروجی به LLM هیچ نام، ایمیل، تلفن یا شناسه کاربری واقعی وجود نداشته باشد.
- **تست‌های موردنیاز:** تست واحد Sanitizer/PII Stripper، تست تغییر وضعیت State Machine گزارش و تست با Mock LLM Server.
- **ریسک‌ها و ملاحظات:** مدیریت خطا و Retry در قطعی سرویس LLM؛ امکان تولید گزارش قالبی (Rule-based fallback) در صورت از دسترس خارج شدن LLM.

### `TASK-P1-06` — پیاده‌سازی جریان احراز هویت و نگهداری امن نشست در `frontend`
- **شرح دقیق وظیفه:** ایجاد اسلایس `src/features/auth/` در فرانت‌اند شامل: سرویس‌های اتصال به `/api/v1/auth/login`, `/register`, `/refresh`, `/logout`؛ پیاده‌سازی `TokenProvider` بر اساس `ADR-010` (نگهداری امن Access Token و مکانیزم Refresh خودکار هنگام دریافت `401` با صف کردن درخواست‌های هم‌زمان)؛ محافظت از مسیرهای خصوصی (`ProtectedRoute` / `RoleGuard`)؛ و صفحات UI پایه برای ورود، ثبت‌نام و تغییر/بازیابی رمز (بدون قفل دیزاین سخت با استفاده از توکن‌ها و کامپوننت‌های `ui/`).
- **دلیل انجام:** رفع `GAP-SEC-05` و تکمیل پایه کاربری `frontend`.
- **اولویت:** `P1`
- **وضعیت فعلی:** `src/features/` خالی است و `setAuthTokenProvider` هیچ مصرف‌کننده‌ای ندارد.
- **سرویس یا بخش مرتبط:** `frontend`, `gateway-service`.
- **وابستگی:** `TASK-P0-05`.
- **میزان پیچیدگی تقریبی:** Medium.
- **خروجی مورد انتظار:** ماژول `features/auth` منطبق با قوانین Vertical Slice (`verify-architecture.mjs`).
- **Acceptance Criteria:** هنگام انقضای Access Token در حین کار، رفرش توکن به صورت خودکار انجام شود و در صورت شکست به صفحه ورود هدایت گردد؛ رعایت ۱۰۰٪ مرزهای barrel export.
- **تست‌های موردنیاز:** تست Interceptor رفرش توکن با چند درخواست هم‌زمان ۴۰۱ و تست رندر فرم‌های احراز هویت.
- **ریسک‌ها و ملاحظات:** اجتناب از ذخیره توکن حساس در `localStorage` در صورت انتخاب استراتژی حافظه/کوکی در `ADR-010`.

### `TASK-P1-07` — پیاده‌سازی رابط کاربری آزمون انطباقی و ثبت رضایت والدین در `frontend`
- **شرح دقیق وظیفه:** ایجاد اسلایس `src/features/assessment/` شامل: فرم رضایت‌نامه دیجیتال والدین و آماده‌سازی محیط آزمون، دریافت گویه گام‌به‌گام، اندازه‌گیری دقیق `response_time_ms` در سمت کلاینت، مدیریت قطعی موقت اینترنت با ذخیره وضعیت موقت و ارسال `Idempotency-Key`، جلوگیری از دابل‌کلیک، و نمایش صفحه پایان آزمون (هدایت به وضعیت انتظار تایید کارشناس).
- **دلیل انجام:** رفع `GAP-BE-03`, `GAP-PERF-01`.
- **اولویت:** `P1`
- **وضعیت فعلی:** پیاده‌سازی‌نشده.
- **سرویس یا بخش مرتبط:** `frontend`.
- **وابستگی:** `TASK-P1-04`, `TASK-P1-06`.
- **میزان پیچیدگی تقریبی:** High.
- **خروجی مورد انتظار:** جریان کامل شرکت در آزمون برای دانش‌آموز بدون نیاز به رفرش صفحه و مقاوم در برابر قطعی کوتاه شبکه.
- **Acceptance Criteria:** در صورت کلیک پیاپی یا رفرش در میانه آزمون، نشست از آخرین گویه بدون تکرار یا خرابی ادامه یابد؛ پاسخ صحیح در Network Payload کلاینت وجود نداشته باشد.
- **تست‌های موردنیاز:** تست کامپوننت‌های آزمون و تست شبیه‌سازی قطع شبکه / کلیک مضاعف.
- **ریسک‌ها و ملاحظات:** رعایت استانداردهای دسترسی‌پذیری WCAG 2.2 AA و طراحی بی‌طرف (قابل پوسته‌گذاری با توکن‌های طراحی نهایی).

### `TASK-P1-08` — پیاده‌سازی پنل دستیار بالینی (HITL) و کارنامه تعاملی والد در `frontend`
- **شرح دقیق وظیفه:** ایجاد اسلایس `src/features/clinician-review/` و `src/features/report/` برای: (۱) لیست پرونده‌های در انتظار بازبینی روانشناس، نمایش داده‌های قطعی و پرچم‌های تردید/پاسخ شتاب‌زده، ویرایشگر پیش‌نویس گزارش و دکمه امضا/انتشار نهایی؛ (۲) نمای کارنامه والد با باندهای اطمینان/بازه عملکردی و توصیه‌های Growth Mindset (و پرهیز از نمایش نمره خطی قطعی یا برچسب IQ).
- **دلیل انجام:** رفع `GAP-ARCH-04` و نیاز اصلی مدل B2B2C.
- **اولویت:** `P1`
- **وضعیت فعلی:** پیاده‌سازی‌نشده.
- **سرویس یا بخش مرتبط:** `frontend`.
- **وابستگی:** `TASK-P1-05`, `TASK-P1-06`.
- **میزان پیچیدگی تقریبی:** High.
- **خروجی مورد انتظار:** صفحات اختصاصی متخصص و والد متصل به APIهای `consulting-service`.
- **Acceptance Criteria:** والد فقط گزارش‌های دارای وضعیت امضاشده را ببیند؛ متخصص بتواند متن پیش‌نویس را ویرایش، ذخیره و منتشر کند.
- **تست‌های موردنیاز:** تست‌های نقش‌محور (Role Guard) و تست ویرایش/انتشار گزارش.
- **ریسک‌ها و ملاحظات:** رعایت الزامات ضدبرچسب‌زنی در کل متن UI.

### `TASK-P1-09` — پیاده‌سازی Rate Limiting توزیع‌شده در `gateway-service` و افزودن Redis
- **شرح دقیق وظیفه:** افزودن سرویس `redis` به `docker-compose.yml`، افزودن `spring-boot-starter-data-redis-reactive` به `gateway-service/pom.xml` و تنظیم `RequestRateLimiter` بر اساس IP و User (`sub`) روی مسیرهای حساس (`/api/v1/auth/login`, `/register`, `/password/forgot`, `/api/v1/consulting/**` و به‌ویژه endpointهای تولید گزارش AI).
- **دلیل انجام:** رفع `GAP-SEC-04` و `GAP-PERF-02`.
- **اولویت:** `P1`
- **وضعیت فعلی:** Gateway فاقد Rate Limiter است.
- **سرویس یا بخش مرتبط:** `gateway-service`, `docker-compose.yml`.
- **وابستگی:** `TASK-P0-05`, `TASK-P0-06`.
- **میزان پیچیدگی تقریبی:** Medium.
- **خروجی مورد انتظار:** بازگرداندن پاسخ استاندارد `429 TOO_MANY_REQUESTS` با فرمت `ProblemDetail` در `GatewayErrorWriter` هنگام عبور از آستانه.
- **Acceptance Criteria:** ارسال بیش از سقف مجاز درخواست متوالی منجر به HTTP `429` با بدنه `application/problem+json` به دو زبان فارسی و انگلیسی شود.
- **تست‌های موردنیاز:** تست یکپارچه Gateway با Redis (Testcontainers).
- **ریسک‌ها و ملاحظات:** افزودن کد خطای `TOO_MANY_REQUESTS` به `GatewayErrorCode.java` و فایل‌های `i18n`.

### `TASK-P1-10` — تست‌های یکپارچه End-to-End بین سرویس‌ها و به‌روزرسانی مستندات فنی
- **شرح دقیق وظیفه:** (۱) نوشتن تست‌های Integration و Contract برای مسیر کامل `Gateway -> Auth/Consulting` (با Testcontainers PostgreSQL و کلیدهای تست)؛ (۲) به‌روزرسانی `README.md`، `docs/architecture.md`، `docs/deployment.md` و ایجاد `docs/consulting-api.md` و `docs/analysis-reconciliation.md` جهت شفاف‌سازی وضعیت جدید پروژه.
- **دلیل انجام:** رفع `GAP-QA-02`, `GAP-DOC-01`, `GAP-DOC-02`.
- **اولویت:** `P1`
- **وضعیت فعلی:** تست‌های بین‌سرویسی وجود ندارد و `docs/` قدیمی است.
- **سرویس یا بخش مرتبط:** `gateway-service`, `consulting-service`, `docs/`, `README.md`.
- **وابستگی:** `TASK-P0-07`, `TASK-P1-04`, `TASK-P1-05`.
- **میزان پیچیدگی تقریبی:** Medium.
- **خروجی مورد انتظار:** مجموعه تست‌های یکپارچه سبز در CI و مستندات هم‌راستا با کد واقعی.
- **Acceptance Criteria:** سناریوی کامل ثبت‌نام/ورود از Gateway -> ساخت پروفایل/رضایت -> انجام آزمون در Consulting -> تولید پیش‌نویس و امضا توسط متخصص در تست خودکار پاس شود.
- **تست‌های موردنیاز:** تست E2E با Testcontainers / WireMock (برای LLM).
- **ریسک‌ها و ملاحظات:** عدم وابستگی تست‌های CI به سرویس‌های اینترنتی خارجی.

---

## ۴. تسک‌های اولویت P2 (بهبودهای مهم)

### `TASK-P2-01` — فعال‌سازی Circuit Breaker در Gateway و افزودن Frontend به `docker-compose.yml`
- **شرح دقیق وظیفه:** فعال‌سازی فیلتر `CircuitBreaker` در `gateway-service/application.yml` برای Routeهای `auth-service` و `consulting-service` با اتصال به `forward:/fallback` (`FallbackController`)؛ ایجاد `frontend/Dockerfile` (multi-stage build با Nginx و proxy `/api` به Gateway) و افزودن سرویس `frontend` به `docker-compose.yml`.
- **دلیل انجام:** رفع `GAP-BE-05` و `GAP-INFRA-01`.
- **اولویت:** `P2`
- **وضعیت فعلی:** Circuit Breaker کامنت شده و Frontend در Compose نیست.
- **سرویس یا بخش مرتبط:** `gateway-service`, `frontend`, `docker-compose.yml`.
- **وابستگی:** `TASK-P0-05`, `TASK-P0-06`, `TASK-P1-06`.
- **میزان پیچیدگی تقریبی:** Medium.
- **خروجی مورد انتظار:** کل استک با یک `docker compose up` بالا بیاید و قطعی سرویس پایین‌دستی باعث باز شدن Circuit Breaker و بازگشت پاسخ استاندارد ۵۰۳ از `/fallback` شود.
- **Acceptance Criteria:** با خاموش کردن `consulting-service`، Gateway پس از آستانه خطای تنظیم‌شده فوراً پاسخ ۵۰۳ از Fallback برگرداند.
- **تست‌های موردنیاز:** تست شبیه‌سازی خطای downstream در `gateway-service` و تست Docker build فرانت‌اند.
- **ریسک‌ها و ملاحظات:** اطمینان از عدم تداخل `Retry` (برای GET) با `CircuitBreaker` در خطاهای غیرتکرارپذیر.

### `TASK-P2-02` — پورتال مدیریت کلینیک و مدرسه (B2B2C Cohort & Credit Management)
- **شرح دقیق وظیفه:** افزودن قابلیت مدیریت دسته‌ای دانش‌آموزان، صدور کد دسترسی/کد تخفیف (Voucher/Cohort)، داشبورد پایش وضعیت تکمیل آزمون‌ها و گزارش توزیع تجمیعی کلاس/کلینیک (با حفظ حریم خصوصی فردی برای مدیران مدرسه) در `consulting-service` و `frontend`.
- **دلیل انجام:** پاسخگویی به مدل تجاری B2B2C (`08_final_synthesis.md` و `GAP-ARCH-03`).
- **اولویت:** `P2`
- **وضعیت فعلی:** پیاده‌سازی‌نشده.
- **سرویس یا بخش مرتبط:** `consulting-service`, `frontend`.
- **وابستگی:** `TASK-P1-02`, `TASK-P1-08`.
- **میزان پیچیدگی تقریبی:** High.
- **خروجی مورد انتظار:** پنل مدیریت سهمیه پرونده، گروه‌بندی دانش‌آموزان و خروجی گزارش تجمیعی مدرسه/کلینیک.
- **Acceptance Criteria:** مدیر کلینیک فقط آمار کلینیک خود را ببیند و مدیر مدرسه نتواند متن مشاهدات خصوصی بالینی روانشناس را مشاهده کند.
- **تست‌های موردنیاز:** تست‌های کنترل دسترسی بین نقش‌های `CLINIC_ADMIN`، `CLINICIAN` و `SCHOOL_COUNSELOR`.
- **ریسک‌ها و ملاحظات:** جلوگیری از تحمیل پیچیدگی زیاد پیش از پایان پایلوت ۵۰ نفره اول.

### `TASK-P2-03` — پیاده‌سازی ماژول پرداخت بومی (شاپرک/درگاه واسط) و سرویس اعلان مستقل (SMS/Email)
- **شرح دقیق وظیفه:** طراحی و پیاده‌سازی پورت پرداخت قابل تعویض (Zarinpal/Zibal/IPG مستقیم) در `consulting-service` برای تسویه بسته‌های اعتباری کلینیک/مدرسه یا پرداخت پرونده‌ای (همراه با Webhook verification و جدول `payment_transactions` با Idempotency)؛ و ایجاد سرویس/آداپتور اعلان پیامکی/ایمیلی (Kavenegar/SMTP) برای اطلاع‌رسانی آماده‌شدن کارنامه و ارسال کدهای ورود/اعلان (بدون دستکاری کد داخلی `auth-service`).
- **دلیل انجام:** رفع `GAP-BE-06`.
- **اولویت:** `P2`
- **وضعیت فعلی:** پیاده‌سازی‌نشده.
- **سرویس یا بخش مرتبط:** `consulting-service`, `frontend`.
- **وابستگی:** `TASK-P1-02`, `TASK-P1-08`.
- **میزان پیچیدگی تقریبی:** High.
- **خروجی مورد انتظار:** چرخه کامل صدور فاکتور، انتقال به درگاه، verify تراکنش و ارسال اعلان آماده شدن گزارش.
- **Acceptance Criteria:** جلوگیری کامل از Double-spending یا تایید جعلی تراکنش در Callback؛ تغییر مبلغ فقط از سرور خوانده شود.
- **تست‌های موردنیاز:** تست‌های واحد و یکپارچه تراکنش پرداخت با درگاه Sandbox / Mock.
- **ریسک‌ها و ملاحظات:** نیاز به دریافت اینماد و تاییدیه قانونی پیش از فعال‌سازی درگاه تولیدی.

### `TASK-P2-04` — رفع بدهی‌های فنی Frontend، راه‌اندازی Vitest/Playwright و اصلاح ۴ Skill
- **شرح دقیق وظیفه:** اجرای ۹ اصلاح ثبت‌شده در [frontend_infrastructure_audit.md](file:///d:/Zango/reports/frontend_infrastructure_audit.md#L276-L287) (حذف `react-router-dom`، انتقال `shadcn` به `devDependencies`، یکسان‌سازی `cn` به `@/lib/utils`، جایگزینی `bg-black/10` در `dialog.tsx` با توکن `--surface-overlay`، اجرای `prettier --write .` روی ۶ فایل، اصلاح متن ۴ مهارت `.agents/skills/` و تعویض favicon پس از تحویل برند)؛ به علاوه افزودن Vitest + React Testing Library و Playwright E2E در `frontend`.
- **دلیل انجام:** رفع `GAP-DEBT-02`, `GAP-QA-03`, `GAP-DOC-03`.
- **اولویت:** `P2`
- **وضعیت فعلی:** شناسایی‌شده در ممیزی فرانت‌اند ولی اعمال‌نشده.
- **سرویس یا بخش مرتبط:** `frontend`, `.agents/skills/`.
- **وابستگی:** `TASK-P0-08`.
- **میزان پیچیدگی تقریبی:** Low-Medium.
- **خروجی مورد انتظار:** فرانت‌اند ۱۰۰٪ پاک، Prettier سبز و مجهز به تست‌های واحد و E2E.
- **Acceptance Criteria:** `prettier --check .` با کد `0` پاس شود؛ تمام تست‌های `verify-*.mjs` و Vitest بدون خطا اجرا شوند.
- **تست‌های موردنیاز:** تست‌های `verify-*.mjs`, Prettier check, Vitest sample suite.
- **ریسک‌ها و ملاحظات:** مراقبت از حفظ سازگاری `verify-components.mjs` پس از تغییر import `cn` و توکن overlay.

### `TASK-P2-05` — پشتیبانی کامل RTL، فونت فارسی و دسترسی‌پذیری صوتی (TTS) برای رده سنی پایین
- **شرح دقیق وظیفه:** پیکربندی کامل `dir="rtl"` و منطقه‌بندی فارسی در `frontend/index.html` و `components.json`، جایگزینی فونت موقت `@fontsource-variable/geist` با فونت فارسی استاندارد (پس از تایید دیزاین)، و افزودن پخش صوتی فارسی (TTS / فایل صوتی) برای سؤالات دانش‌آموزان سنین ۸ تا ۱۲ سال جهت حذف سوگیری سرعت خواندن.
- **دلیل انجام:** رفع `GAP-PERF-03` و نیاز بومی‌سازی سند `06_iran_market.md`.
- **اولویت:** `P2`
- **وضعیت فعلی:** `rtl: false` در `components.json` و نبود فونت/پشتیبانی فارسی در UI.
- **سرویس یا بخش مرتبط:** `frontend`, `consulting-service` (لینک/متادیتای فایل صوتی گویه).
- **وابستگی:** `TASK-P1-07`, `TASK-P2-04`.
- **میزان پیچیدگی تقریبی:** Medium.
- **خروجی مورد انتظار:** رابط کاربری کاملاً راست‌به‌چپ، تایپوگرافی فارسی سبک و دکمه خواندن صوتی سؤال.
- **Acceptance Criteria:** تمامی کامپوننت‌های Dialog/Card/Input در حالت RTL بدون شکستگی چیدمان نمایش داده شوند؛ حجم باندل بدون فونت غیرضروری بهینه شود.
- **تست‌های موردنیاز:** تست رگرسیون چیدمان RTL و تست پخش/قطع صوت در کامپوننت آزمون.
- **ریسک‌ها و ملاحظات:** عدم اتکا به Web Speech API مرورگر به تنهایی در ایران (به دلیل ناهماهنگی صدای فارسی در کروم/سافاری) و استفاده از فایل صوتی از پیش تولیدشده روی CDN/سرور.

### `TASK-P2-06` — پیاده‌سازی Audit Log تغییرناپذیر بالینی و سیاست Retention/Export
- **شرح دقیق وظیفه:** ثبت تاریخچه کامل وقایع حساس (`clinical_audit_logs`): زمان دسترسی به پرونده دانش‌آموز، خروجی خام پیش‌نویس AI، تفاوت ویرایش‌های روانشناس (`diff` یا نسخه قبلی)، زمان امضای نهایی و خروجی‌گیری PDF/JSON استاندارد پرونده بدون قفل‌شدگی داده (Non-lock-in).
- **دلیل انجام:** رفع `GAP-DB-03` و الزامات اخلاقی/حقوقی ممیزی.
- **اولویت:** `P2`
- **وضعیت فعلی:** پیاده‌سازی‌نشده.
- **سرویس یا بخش مرتبط:** `consulting-service`.
- **وابستگی:** `TASK-P1-05`.
- **میزان پیچیدگی تقریبی:** Medium.
- **خروجی مورد انتظار:** جدول و سرویس Append-only برای ثبت رخدادهای بالینی و API خروجی‌گیری پرونده برای کلینیک.
- **Acceptance Criteria:** رکوردهای Audit Log قابل حذف یا ویرایش از طریق API نباشند و هر امضای گزارش با تاریخچه نسخه پیش‌نویس مرتبط باشد.
- **تست‌های موردنیاز:** تست واحد و یکپارچه ثبت رویدادها هنگام ویرایش و امضا.
- **ریسک‌ها و ملاحظات:** عدم ثبت اطلاعات خام اضافی یا حساس در لاگ‌های متنی سرور (فقط در جدول امن ممیزی).

### `TASK-P2-07` — راه‌اندازی زیرساخت Observability متمرکز (Metrics, Tracing, Structured Logs)
- **شرح دقیق وظیفه:** افزودن `micrometer-registry-prometheus` و OpenTelemetry Tracing (`micrometer-tracing-bridge-otel`) به سرویس‌های Backend (`gateway`, `consulting`, `discovery`)، استانداردسازی فرمت لاگ JSON در پروفایل تولید همراه با `correlationId`، و افزودن داشبورد پایه Prometheus/Grafana در پروفایل اختیاری Docker Compose.
- **دلیل انجام:** رفع `GAP-INFRA-03`.
- **اولویت:** `P2`
- **وضعیت فعلی:** فقط Actuator health/info و لاگ متنی محلی فعال است.
- **سرویس یا بخش مرتبط:** `gateway-service`, `consulting-service`, `discovery-service`, `docker-compose.yml`.
- **وابستگی:** `TASK-P0-07`, `TASK-P0-06`.
- **میزان پیچیدگی تقریبی:** Medium.
- **خروجی مورد انتظار:** متریک‌های Latency موتور CAT، مصرف توکن و خطای LLM، و وضعیت HTTP Gateway در `/actuator/prometheus`.
- **Acceptance Criteria:** ایزوله‌بودن `/actuator/prometheus` (عدم دسترسی عمومی از اینترنت در Gateway) و ثبت `traceId`/`correlationId` در تمام لاگ‌ها.
- **تست‌های موردنیاز:** تست اسکرپ متریک و عدم دسترسی عمومی به endpointهای مدیریتی از طریق Gateway.
- **ریسک‌ها و ملاحظات:** مصرف حافظه ابزارهای مانیتورینگ در سرورهای با RAM محدود (مدیریت با Docker Compose profile جداگانه).

---

## ۵. تسک‌های اولویت P3 (بهبودهای اختیاری و بلندمدت)

### `TASK-P3-01` — پیاده‌سازی Headless B2B API و Metering (Assessment-as-a-Service)
- **شرح دقیق وظیفه:** ارائه API بدون واسط برای پلتفرم‌های آموزشی/آکادمی‌های برنامه‌نویسی با احراز هویت `API Key` اختصاصی، ثبت مصرف Metering به ازای هر نشست و Webhook تکمیل ارزیابی.
- **دلیل انجام:** رفع `GAP-BE-03` (فاز گسترش تجاری).
- **اولویت:** `P3` | **سرویس مرتبط:** `consulting-service`, `gateway-service` | **وابستگی:** `TASK-P1-04`, `TASK-P1-09` | **پیچیدگی:** High.
- **خروجی و Acceptance Criteria:** امکان شروع نشست از سیستم ثالث با API Key محدودشده به Scope و دریافت Webhook امضاشده (HMAC).
- **تست‌های موردنیاز:** تست احراز هویت API Key، Metering و تایید امضای Webhook.
- **ریسک‌ها و ملاحظات:** نیاز به قراردادی شفاف برای جلوگیری از نقض حریم خصوصی دانش‌آموزان در پلتفرم ثالث.

### `TASK-P3-02` — مستندسازی تجمیعی OpenAPI در Gateway و تولید خودکار تایپ‌های TypeScript
- **شرح دقیق وظیفه:** افزودن `springdoc-openapi` به `consulting-service`، پیکربندی Route و تجمیع Swagger UI در `gateway-service` (همسو با قوانین عمومی موجود در `application.yml`)، و راه‌اندازی `openapi-typescript` در `frontend` برای تولید خودکار اینترفیس‌ها.
- **دلیل انجام:** رفع `GAP-DEBT-04`.
- **اولویت:** `P3` | **سرویس مرتبط:** `gateway-service`, `consulting-service`, `frontend` | **وابستگی:** `TASK-P1-04` | **پیچیدگی:** Low-Medium.
- **خروجی و Acceptance Criteria:** دسترسی به Swagger تمام سرویس‌ها در یک پنل و تطابق صددرصدی DTOهای TypeScript با Backend.
- **تست‌های موردنیاز:** اسکریپت بررسی هم‌ترازی OpenAPI schema در CI.
- **ریسک‌ها و ملاحظات:** غیرفعال‌سازی Swagger UI در محیط Production عمومی.

### `TASK-P3-03` — تست‌های معماری Backend (ArchUnit)، کش Caffeine و پاکسازی زیرساخت بیلد
- **شرح دقیق وظیفه:** افزودن تست‌های `ArchUnit` در `consulting-service` برای تضمین مرز لایه‌ها (`controller` -> `service` -> `repository`)؛ افزودن `caffeine` برای رفع هشدار کش LoadBalancer؛ پاکسازی `spring-boot-starter-security` اجباری از `pom.xml` ریشه به `<dependencyManagement>`؛ حذف Wrapperهای تکراری در زیرسرویس‌ها؛ و بهینه‌سازی `Dockerfile` با BuildKit cache.
- **دلیل انجام:** رفع `GAP-QA-04`, `GAP-PERF-01`, `GAP-DEBT-01`, `GAP-DEBT-03`, `GAP-INFRA-04`, `GAP-INFRA-05`.
- **اولویت:** `P3` | **سرویس مرتبط:** ریشه و ماژول‌های جاوا | **وابستگی:** `TASK-P0-04`, `TASK-P0-08` | **پیچیدگی:** Low.
- **خروجی و Acceptance Criteria:** پاس شدن قواعد ArchUnit در تست بیلد و حذف هشدارهای LoadBalancer در لاگ.
- **تست‌های موردنیاز:** تست‌های `ArchUnit` و تست بیلد چندمرحله‌ای Docker.
- **ریسک‌ها و ملاحظات:** هنگام دست زدن به `pom.xml` ریشه، اطمینان کامل از بدون تغییر ماندن عملکرد بیلد و تست `auth-service`.

### `TASK-P3-04` — ماژول پایش طولی (Longitudinal Re-test) و کالیبراسیون آماری گویه‌ها
- **شرح دقیق وظیفه:** افزودن پشتیبانی بازآزمایی ۶ماهه (با فیلتر سؤالات دیده‌شده و استفاده از $\theta$ قبلی به عنوان Prior)، پیاده‌سازی گویه لنگر (Anchor items) بدون نمره‌دهی و پنل استخراج داده‌های بی‌نام جهت محاسبه پارامترهای واقعی IRT ($a, b, c$) و بررسی سوگیری DIF پس از گردآوری ۵۰۰+ داده پایلوت.
- **دلیل انجام:** تبدیل بانک سؤالات اولیه به استاندارد علمی معتبر (`02_clinical_psychometrics.md`).
- **اولویت:** `P3` | **سرویس مرتبط:** `consulting-service`, `frontend` | **وابستگی:** `TASK-P1-03`, `TASK-P2-02` | **پیچیدگی:** Very High.
- **خروجی و Acceptance Criteria:** منع نمایش سؤالات تکراری به آزمودنی در فاصله زمانی معین و تولید دیتاست CSV/Parquet کاملاً ناشناس برای تیم روان‌سنجی.
- **تست‌های موردنیاز:** تست فیلتر تاریخچه گویه و تست صفر بودن PII در دیتاست خروجی.
- **ریسک‌ها و ملاحظات:** نیازمند حداقل ۳۰۰ تا ۵۰۰ نمونه واقعی کلینیکی پیش از فعال‌سازی کالیبراسیون خودکار.
