# گزارش وضعیت واقعی و فعلی پروژه Zango (`01_CURRENT_STATE`)

**تاریخ ارزیابی:** ۵ آذر ۱۴۰۵ (۲۵ نوامبر ۲۰۲۶)  
**دامنه بررسی:** تمام ریپازیتوری `d:\Zango` در حالت کاملاً Read-Only  
**نکته کلیدی درباره `auth-service`:** مطابق بند ۵ مأموریت، سرویس `auth-service` به عنوان یک **سرویس تکمیل‌شده** در معماری سیستم در نظر گرفته شده و هیچ تسکی برای پیاده‌سازی مجدد یا بازنویسی آن تعریف نمی‌شود. در دستورالعمل مأموریت فرض شده بود سورس‌کد این سرویس در مخزن موجود نیست، اما در بررسی واقعی فضای کاری `d:\Zango\auth-service\` مشاهده شد که سورس‌کد، اسکریپت‌های Liquibase و تست‌های این سرویس در مخزن فعلی وجود دارند. برای رعایت دقت مطلق مستندات، تحلیل وابستگی‌ها و قراردادهای ارتباطی سایر سرویس‌ها با `auth-service` بر اساس شواهد واقعی موجود در مخزن انجام شده و نبود آن به عنوان نقص گزارش نشده است.

---

## ۱. نمای کلی و ساختار مخزن (Repository Overview)

پروژه **Zango** یک ساختار چندماژوله مبتنی بر **Java 24 / Spring Boot 4.1.0 / Spring Cloud 2025.1.2** در سمت Backend و یک شالوده **React 19 / Vite 8 / TypeScript 6 / Tailwind CSS v4** در سمت Frontend است. افزون بر کدهای اجرایی، دو پوشه مستندات و تحلیل در مخزن وجود دارند: `docs/` (مستندات فنی پلتفرم) و `analysis/` + `reports/` (تحلیل‌های کسب‌وکار، روان‌سنجی و ممیزی‌های قبلی).

```text
d:\Zango\
├── pom.xml                        # Parent POM (Boot 4.1.0, Cloud 2025.1.2, Java 24, Lombok 1.18.48)
├── Dockerfile                     # Multi-stage build (eclipse-temurin:24-jdk -> 24-jre)
├── docker-compose.yml             # ارکستراسیون فعلی: discovery-service, gateway-service, auth-db, auth-service
├── .env.example & load-env.sh     # نمونه متغیرهای محیطی و اسکریپت بارگذاری
├── package.json                   # اسکریپت‌های wrapper برای frontend
├── discovery-service/             # سرویس کشف خدمات (Eureka Server - پورت 8761)
├── gateway-service/               # دروازه API (Spring Cloud Gateway WebFlux - پورت 8080)
├── auth-service/                  # سرویس احراز هویت و نقش‌ها (تکمیل‌شده - پورت 8081)
├── consulting-service/            # سرویس مشاوره/ارزیابی (اسکلت اولیه - پورت 8082)
├── frontend/                      # شالوده زیرساختی رابط کاربری (پورت توسعه 3000)
├── docs/                          # ۷ سند فنی (architecture, auth-api, deployment, security, frontend-*)
├── analysis/                      # ۹ سند تحلیل کسب‌وکار، روان‌سنجی، AI و ممیزی (01 تا 08)
├── reports/                       # گزارش ممیزی زیرساخت فرانت‌اند (frontend_infrastructure_audit.md)
└── logs/                          # لاگ‌های اجرایی محلی (consulting, eureka, gateway)
```

---

## ۲. نقشه معماری و وضعیت واقعی سرویس‌ها (Microservices Architecture)

```mermaid
flowchart LR
    Client["کاربر / مرورگر<br/>(Frontend :3000 در Dev)"] -->|"/api -> proxy :8080"| GW["gateway-service<br/>Spring Cloud Gateway WebFlux :8080"]
    GW -->|"Eureka Discovery"| DISC["discovery-service<br/>Eureka Server :8761"]
    GW -->|"Route: /api/v1/auth/**<br/>lb://AUTH-SERVICE"| AUTH["auth-service (تکمیل‌شده)<br/>Spring Boot Web :8081"]
    AUTH -->|"JDBC / Liquibase"| AUTHDB[("auth-db<br/>PostgreSQL 16")]
    AUTH -->|"Eureka Client"| DISC
    CONS["consulting-service (اسکلت اولیه)<br/>Spring Boot Web :8082"] -.->|"ثبت در Eureka (در مسیر Gateway نیست)"| DISC
    GW -.->|"هیچ Route و Security Rule تعریف نشده"| CONS
```

### جدول وضعیت واقعی هر جزء سیستم

| جزء / ماژول | فناوری و پورت | وضعیت واقعی | مسئولیت و شواهد در کد |
| :--- | :--- | :--- | :--- |
| **`discovery-service`** | Spring Boot 4.1.0, Netflix Eureka Server (`8761`) | **پیاده‌سازی‌شده (پایه)** | رجیستری سرویس‌ها با HTTP Basic Auth و Actuator health/info ([DiscoveryServiceApplication.java](file:///d:/Zango/discovery-service/src/main/java/ir/zango/discovery/DiscoveryServiceApplication.java), [SecurityConfig.java](file:///d:/Zango/discovery-service/src/main/java/ir/zango/discovery/config/SecurityConfig.java)). |
| **`gateway-service`** | Spring Cloud Gateway WebFlux, Resilience4j, OAuth2 Resource Server (`8080`) | **پیاده‌سازی‌شده با نواقص اجرایی و مسیریابی** | احراز هویت RS256 JWT، CORS، Correlation ID، لاگ‌گیری و مسیریابی `/api/v1/auth/**` ([application.yml](file:///d:/Zango/gateway-service/src/main/resources/application.yml), [SecurityConfig.java](file:///d:/Zango/gateway-service/src/main/java/ir/zango/gateway/config/SecurityConfig.java)). **عدم اجرا بدون `public.pem` واقعی** ([gateway-service.log](file:///d:/Zango/logs/gateway/gateway-service.log#L4-L18)). |
| **`auth-service`** | Spring Boot Web, JPA, PostgreSQL 16, Liquibase, Argon2id, Springdoc (`8081`) | **تکمیل‌شده (مرجع معماری)** | ثبت‌نام، ورود، صدور RS256 JWT، چرخش و ابطال Refresh Token، بازیابی رمز عبور، مدیریت نقش‌های `ROLE_USER` و `ROLE_ADMIN` ([SecurityConfig.java](file:///d:/Zango/auth-service/src/main/java/ir/zango/auth/config/SecurityConfig.java), [db.changelog-master.yaml](file:///d:/Zango/auth-service/src/main/resources/db/changelog/db.changelog-master.yaml)). |
| **`consulting-service`** | Spring Boot Web, Eureka Client (`8082`) | **ناقص / اسکلت خالی** | فقط کلاس اصلی، فایل تنظیمات پایه و `SecurityConfig` با `.anyRequest().permitAll()` وجود دارد ([ConsultingServiceApplication.java](file:///d:/Zango/consulting-service/src/main/java/ir/zango/consulting/ConsultingServiceApplication.java), [SecurityConfig.java](file:///d:/Zango/consulting-service/src/main/java/ir/zango/consulting/config/SecurityConfig.java)). فاقد Controller، Entity، Service، دیتابیس و موتور روان‌سنجی/AI. |
| **`frontend`** | React 19.3.1, Vite 8.3.6, TypeScript ~6.0.3, Tailwind v4.3.5, Shadcn/Radix (`3000`) | **زیرساخت فنی آماده / فاقد منطق دامنه** | کلاینت Axios با RFC 7807 `ApiError`، روتر و توکن‌های طراحی آماده است ([api-client.ts](file:///d:/Zango/frontend/src/services/api/api-client.ts), [routes.tsx](file:///d:/Zango/frontend/src/app/routes.tsx))، اما `src/features/` کاملاً خالی است ([features/README.md](file:///d:/Zango/frontend/src/features/README.md)) و هیچ صفحه ورود، آزمون، کارنامه یا پنل کلینیک/مدرسه ندارد. |

---

## ۳. تحلیل دقیق ابعاد فنی

### ۳.۱. ارتباط بین سرویس‌ها، APIها و قراردادهای ارتباطی
- **مسیر ترافیک فعلی:**
  - `frontend/vite.config.ts` (خطوط ۱۷–۲۲) مسیر `/api` را در محیط توسعه به `http://localhost:8080` (`gateway-service`) پروکسی می‌کند.
  - `gateway-service/src/main/resources/application.yml` (خطوط ۵۸–۶۲) **تنها یک Route فعال** دارد: `Path=/api/v1/auth/**` به مقصد `lb://AUTH-SERVICE`.
  - هیچ Routeی برای `consulting-service` (نه `/api/v1/consulting/**` و نه `/api/v1/assessments/**`) در `gateway-service` تعریف نشده است.
  - همچنین در قوانین امنیتی Gateway (خطوط ۸۹–۹۵)، مسیرهای `/swagger-ui.html`, `/swagger-ui/**`, `/v3/api-docs` به عنوان `PUBLIC` تعریف شده‌اند، اما هیچ Routeی برای هدایت آن‌ها به `auth-service` یا سرویس‌های دیگر وجود ندارد.
- **قرارداد خطا و همبستگی (Error & Correlation Contract):**
  - سرویس‌های `gateway-service` و `auth-service` هر دو از استاندارد **RFC 7807 (`application/problem+json`)** با فیلدهای سفارشی `isSuccess`, `errorCode`, `correlationId` و `errors` (در خطاهای اعتبارسنجی) استفاده می‌کنند ([GatewayErrorWriter.java](file:///d:/Zango/gateway-service/src/main/java/ir/zango/gateway/exception/GatewayErrorWriter.java#L47-L62), [AuthExceptionHandler.java](file:///d:/Zango/auth-service/src/main/java/ir/zango/auth/exception/AuthExceptionHandler.java#L91-L108)).
  - کلاینت فرانت‌اند در [api-error.ts](file:///d:/Zango/frontend/src/services/api/api-error.ts#L109-L160) دقیقاً با همین قرارداد هماهنگ شده است و `correlationId` را هم از بدنه JSON و هم از هدر `X-Correlation-ID` استخراج می‌کند.
  - **نقص ارتباطی:** `consulting-service` هیچ Exception Handler یا قرارداد `ProblemDetail` ندارد.

### ۳.۲. لایه‌بندی و ساختار داخلی Backend
- **`discovery-service`:** ساختار مینیمال شامل `DiscoveryServiceApplication` (`@EnableEurekaServer`) و `SecurityConfig`. در لاگ اجرا ([discovery-service.log](file:///d:/Zango/logs/eureka/discovery-service.log#L9)) هشدار نبود Jakarta Validation Provider و یک‌بار خطای `Cannot determine local hostname` دیده می‌شود.
- **`gateway-service`:** ساختار تمیز مبتنی بر WebFlux شامل لایه‌های `config`, `constant`, `controller`, `exception`, `filter`:
  - `GatewaySecurityProperties` قوانین امنیتی را از YAML بارگذاری و در `@PostConstruct` اعتبارسنجی می‌کند.
  - `CorrelationIdFilter` (ترتیب `HIGHEST_PRECEDENCE + 10`) و `GatewayLoggingFilter` (ترتیب `LOWEST_PRECEDENCE`) درخواست‌ها را ردیابی و زمان‌سنجی می‌کنند.
  - `FallbackController` در مسیر `/fallback` تعریف شده اما **به هیچ فیلتر `CircuitBreaker` در `application.yml` متصل نشده است** (بخش `resilience4j.circuitbreaker.instances` در خطوط ۱۵۳–۱۵۵ کامنت شده است).
- **`auth-service`:** ساختار استاندارد لایه‌ای (`controller` -> `service` / `service.impl` -> `repository` -> `domain.entity` / `domain.enums` همراه با `dto`, `security`, `exception`, `config`). از ویژگی‌های شاخص و تکمیل‌شده آن می‌توان به Argon2id با پارامترهای صریح (`64 MiB`, `3 iterations`)، چرخش Refresh Token با تشخیص Reuse و ابطال Family، و اعتبارسنجی سخت‌گیرانه JSON (`fail-on-unknown-properties: true`) اشاره کرد.
- **`consulting-service`:** فقط شامل `ConsultingServiceApplication.java` (۱۲ خط) و `SecurityConfig.java` (۲۶ خط) است. با وجود اینکه `pom.xml` والد، `spring-boot-starter-security` را به همه ماژول‌ها تحمیل کرده، `consulting-service` فاقد `oauth2-resource-server` است و در نتیجه در هنگام اجرا هشدار `Using generated security password` از `UserDetailsServiceAutoConfiguration` در لاگ ثبت می‌شود ([consulting-service.log](file:///d:/Zango/logs/consulting/consulting-service.log#L8-L14)).

### ۳.۳. مدیریت Authentication و Authorization
- **مدل کلید نامتقارن RS256:**
  - `auth-service` با کلید خصوصی (`private.pem`) توکن‌های JWT با ادعاهای `sub`, `iss`, `aud`, `iat`, `exp`, `jti`, `roles` صادر می‌کند ([JwtAccessTokenGenerator.java](file:///d:/Zango/auth-service/src/main/java/ir/zango/auth/security/JwtAccessTokenGenerator.java#L37-L50)).
  - `gateway-service` تنها کلید عمومی (`public.pem`) را دارد و امضای RS256، انقضا، `audience` و `issuer` را اعتبارسنجی کرده و در لایه Security قواعد `zango.gateway.security.rules` (با fallback به `authenticated()`) را اعمال می‌کند ([SecurityConfig.java](file:///d:/Zango/gateway-service/src/main/java/ir/zango/gateway/config/SecurityConfig.java#L52-L78)).
  - **شکاف بحرانی در `consulting-service`:** در [consulting-service/SecurityConfig.java](file:///d:/Zango/consulting-service/src/main/java/ir/zango/consulting/config/SecurityConfig.java#L18-L21) تمام درخواست‌ها با `.anyRequest().permitAll()` آزاد گذاشته شده‌اند و هیچ مکانیزم Resource Server JWT در این سرویس وجود ندارد. اگر ترافیکی مستقیم به پورت `8082` برسد یا Gateway فقط هدر `Authorization` را عبور دهد، `consulting-service` هویت و نقش کاربر را بررسی نخواهد کرد.
- **نکته مهم درباره نقش‌های B2B2C:** در سیستم فعلی تنها دو نقش `ROLE_ADMIN` و `ROLE_USER` در Liquibase تعریف شده‌اند ([007-seed-system-roles.yaml](file:///d:/Zango/auth-service/src/main/resources/db/changelog/changes/007-seed-system-roles.yaml)). نقش‌های موردنیاز دامنه زانگو (روانشناس/مشاور `CLINICIAN`، مدیر کلینیک `CLINIC_ADMIN`، مدیر/مشاور مدرسه `SCHOOL_COUNSELOR`، والد `PARENT`، دانش‌آموز `STUDENT`) هنوز در `consulting-service` یا قرارداد توکن تعریف نشده‌اند.

### ۳.۴. مدیریت خطا، i18n و Logging
- **باگ جدی i18n در `gateway-service`:** در [gateway-service/application.yml](file:///d:/Zango/gateway-service/src/main/resources/application.yml#L73-L75) مقدار `spring.messages.basename` برابر `i18n/messages` (جمع) تنظیم شده، در حالی که نام فایل‌های واقعی در مسیر `gateway-service/src/main/resources/i18n/` به صورت `message.properties`, `message_en.properties`, `message_fa.properties` (مفرد) است! در [GatewayErrorWriter.java](file:///d:/Zango/gateway-service/src/main/java/ir/zango/gateway/exception/GatewayErrorWriter.java#L35-L45) متد `messageSource.getMessage(...)` بدون مقدار پیش‌فرض فراخوانی می‌شود که هنگام بروز خطا منجر به `NoSuchMessageException` خواهد شد.
- **باگ همبستگی خطاها در `gateway-service`:**
  1. فیلتر `CorrelationIdFilter` یک `GlobalFilter` در Spring Cloud Gateway است که **پس از** `SecurityWebFilterChain` اجرا می‌شود؛ بنابراین در خطاهای `401`/`403` امنیتی هنوز `X-Correlation-ID` تولید نشده است.
  2. حتی در خطاهای مسیریابی، `GatewayErrorWriter.java` (خط ۶۲) به جای خواندن هدر `X-Correlation-ID`، یک `UUID.randomUUID()` جدید تولید می‌کند و هدر `X-Correlation-ID` را در پاسخ خطا ست نمی‌کند.
- **تفاوت نسخه Jackson در Boot 4.1.0:** `AuthSecurityErrorHandler` از Jackson 3 (`tools.jackson.databind.json.JsonMapper`) استفاده می‌کند، اما `GatewayErrorWriter` همچنان `com.fasterxml.jackson.databind.ObjectMapper` (Jackson 2) را تزریق کرده است که در Spring Boot 4.1.0 یک ریسک سازگاری و عدم تزریق Bean است.

### ۳.۵. طراحی دیتابیس و ارتباط سرویس‌ها با دیتابیس
- تنها سرویس دارای دیتابیس، `auth-service` (`zango_auth` روی PostgreSQL 16 با ۷ فایل Liquibase و `ddl-auto: validate`) است.
- `consulting-service` هیچ Dependency دیتابیس (`spring-boot-starter-data-jpa`, `postgresql`, `liquibase`) ندارد و هیچ طرح جدولی برای آزمون‌ها، بانک سؤالات، نشست‌ها، پاسخ‌ها، گزارش‌ها، کلینیک‌ها یا مدارس در مخزن وجود ندارد.

### ۳.۶. مدیریت Configuration، Environment Variables و Docker
- **مغایرت مسیر کلیدها و نام متغیرها:**
  - `docker-compose.yml` از متغیرهای `${JWT_PUBLIC_KEY_FILE:-./gateway-service/keys/public.pem}` (خط ۵۰) و `${JWT_PRIVATE_KEY_FILE:-./auth-service/keys/private.pem}` (خط ۱۱۶) استفاده می‌کند.
  - `.env.example` (خطوط ۱۴ و ۱۷) متغیرهای `JWT_PRIVATE_KEY_PATH=./gateway-service/keys/private.pem` و `JWT_PUBLIC_KEY_PATH=./gateway-service/keys/public.pem` را تعریف کرده است (هم نام متغیر متفاوت است و هم پوشه کلید خصوصی!).
  - `README.md` (خطوط ۳۲–۳۳) هر دو کلید را در `gateway-service/keys/` تولید می‌کند که با مسیر پیش‌فرض `docker-compose.yml` (`./auth-service/keys/private.pem`) ناسازگار است.
- **عدم پوشش سرویس‌های جدید در `docker-compose.yml`:** در `docker-compose.yml` هنوز هیچ سرویسی برای `consulting-service`, `consulting-db` و `frontend` تعریف نشده است (اگرچه `Dockerfile` در خط ۱۹ فایل `consulting-service/pom.xml` را کپی می‌کند).
- **محدودیت CORS در Gateway:** تنظیمات `globalcors` در [gateway-service/application.yml](file:///d:/Zango/gateway-service/src/main/resources/application.yml#L47-L51) فقط هدرهای `Authorization, Content-Type, Accept` را مجاز می‌داند و هدرهای `Accept-Language` (برای سوئیچ فارسی/انگلیسی) و `X-Correlation-ID` (ارسالی کلاینت) را مسدود می‌کند.

### ۳.۷. تست‌ها و پوشش تست
- **`discovery-service`:** ۱ تست (`contextLoads()`).
- **`consulting-service`:** ۱ تست (`contextLoads()`)؛ در [consulting-service.log](file:///d:/Zango/consulting-service/logs/consulting/consulting-service.log#L21-L101) هنگام اجرای تست بدون `eureka.client.enabled: false` اولیه، خطاهای اتصال به Eureka ثبت شده (بعداً در `src/test/resources/application.yml` غیرفعال شده است).
- **`gateway-service`:** ۱ تست (`contextLoads()`). فایل `gateway-service/src/test/resources/application.yml` به `file:./keys/public.pem` اشاره دارد که در مخزن وجود ندارد (فقط `public.pem.example` با حجم ۷ بایت موجود است)، بنابراین تست کانتکست بدون تولید دستی کلید شکست می‌خورد.
- **`auth-service`:** ۹ کلاس تست شامل `@WebMvcTest` برای کنترلرها و تست‌های سرویس با `@MockitoBean`. تست یکپارچه واقعی با PostgreSQL (Testcontainers) وجود ندارد.
- **`frontend`:** ۴ اسکریپت ممیزی و ادغام (`verify-components.mjs`, `verify-architecture.mjs`, `verify-skills.mjs`, `verify-tokens.mjs`) با ۴۳ assertion و `tsc -b` + `eslint`؛ اما تست واحد/کامپوننت با Vitest یا E2E با Playwright هنوز پیکربندی نشده است و ۶ فایل در بررسی Prettier مردود شده‌اند (بر اساس `reports/frontend_infrastructure_audit.md` و مشاهده مستقیم فایل‌ها).

---

## ۴. تفکیک واقعیت از مستندات و بخش‌های پیاده‌سازینشده

| قابلیت / موضوع | وضعیت واقعی در `d:\Zango` | شواهد |
| :--- | :---: | :--- |
| سرویس احراز هویت و نقش‌های پایه (`auth-service`) | **پیاده‌سازی‌شده (تکمیل‌شده)** | `auth-service/src/main/java/**`, `db/changelog/**`, `docs/auth-api.md` |
| رجیستری سرویس‌ها (`discovery-service`) | **پیاده‌سازی‌شده (پایه)** | `discovery-service/src/main/java/**` |
| دروازه API و اعتبارسنجی JWT (`gateway-service`) | **پیاده‌سازی‌شده با باگ/ناقص** | باگ i18n (`messages` vs `message`)، باگ `CorrelationId`، Circuit Breaker غیرفعال، نبود route برای consulting |
| زیرساخت فنی Frontend (React 19, Vite 8, Tokens, Axios, Router) | **پیاده‌سازی‌شده (آماده توسعه)** | `frontend/src/**`، `reports/frontend_infrastructure_audit.md` (با نواقص جزئی بسته‌بندی و Prettier) |
| سرویس مشاوره و ارزیابی (`consulting-service`) | **ناقص (فقط اسکلت اولیه)** | فقط ۲ کلاس جاوا و YAML پایه؛ فاقد API، DB، منطق کسب‌وکار و امنیت JWT |
| موتور آزمون انطباقی (CAT / Rasch / IRT / 50 یا 500 سؤال) | **پیاده‌سازی‌نشده (صرفاً در `analysis/`)** | هیچ کد پایتون، جاوا یا بانک سؤالی در `d:\Zango` وجود ندارد |
| هوش مصنوعی، RAG، LangGraph و پنل دستیار بالینی (HITL) | **پیاده‌سازی‌نشده (صرفاً در `analysis/`)** | هیچ سرویس/کتابخانه AI یا UI بالینی در `d:\Zango` وجود ندارد |
| صفحات UI دامنه (ورود، آزمون، کارنامه، پنل والد/کلینیک/مدرسه) | **پیاده‌سازی‌نشده** | `frontend/src/features/` خالی است؛ تنها ویوها `RootView` و `NotFoundView` هستند |
| درگاه پرداخت بومی (شاپرک/زرین‌پال) و احراز هویت سرپرست (شاهکار) | **پیاده‌سازی‌نشده (صرفاً در `analysis/`)** | هیچ ماژول پرداخت یا انطباق قانونی بومی در کد نیست |
| CI/CD، پایش مرکزی (Prometheus/Grafana/OTel) | **پیاده‌سازی‌نشده** | نبود `.github/workflows` یا تنظیمات metrics/tracing در `application.yml` |
| جزئیات داخلی `auth-service` در صورت استقرار مستقل در محیط تولید | **`UNVERIFIED` در محیط عملیاتی** | سورس‌کد در مخزن موجود و تحلیل شد، اما وضعیت کلیدهای واقعی و ایمیل‌سرور (`UnconfiguredPasswordResetNotifier`) در محیط تولید بدون پیاده‌سازی پروایدر ایمیل غیرفعال است |
