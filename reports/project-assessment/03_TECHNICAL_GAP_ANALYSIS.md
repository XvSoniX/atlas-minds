# تحلیل شکاف‌های فنی و بدهی‌های پروژه (`03_TECHNICAL_GAP_ANALYSIS`)

**تاریخ تدوین:** ۵ آذر ۱۴۰۵ (۲۵ نوامبر ۲۰۲۶)  
**توضیح:** در این سند تمامی شکاف‌ها به صورت دقیق به ۹ دسته‌بندی استاندارد تفکیک شده‌اند و **مشکلات/نیازهای واقعی مسدودکننده** از **پیشنهادهای بهبود اختیاری** مجزا گردیده‌اند. سرویس `auth-service` به عنوان سرویس تکمیل‌شده فرض شده و هیچ شکافی با هدف بازنویسی آن ثبت نشده است (تنها موارد مربوط به **یکپارچه‌سازی سایر سرویس‌ها با آن** آورده شده است).

---

## ۱. Architectural Gaps (شکاف‌های معماری)

### `GAP-ARCH-01` — نبود تصمیم معماری برای استک موتور روان‌سنجی و AI (`consulting-service` جاوا vs پایتون)
- **مشکل/نیاز دقیق:** اسناد `analysis/` موتور ارزیابی انطباقی (IRT/CAT) و پایپلاین AI (LangGraph/LLM) را به صورت سرویس پایتون/FastAPI روی پورت `8082` تصور کرده‌اند، اما در کدبیس واقعی `consulting-service` با **Java 24 / Spring Boot 4.1.0** روی پورت `8082` ایجاد شده و هیچ کد پایتونی در مخزن نیست.
- **شواهد:** [consulting-service/pom.xml](file:///d:/Zango/consulting-service/pom.xml)، [consulting-service/application.yml](file:///d:/Zango/consulting-service/src/main/resources/application.yml#L1-L6)، [analysis/04_ai_automation.md](file:///d:/Zango/analysis/04_ai_automation.md#L55-L62).
- **چرا باید برطرف شود:** تا زمانی که مشخص نشود موتور CAT و پایپلاین LLM داخل `consulting-service` (جاوا) پیاده می‌شوند یا به عنوان سرویس/سایدکار مستقل پایتون (`psychometric-ai-service`) پشت `consulting-service` قرار می‌گیرند، توسعه موازی متوقف و معماری دچار دوباره‌کاری می‌شود.
- **پیامد برطرف نکردن:** سردرگمی تیم، ناهماهنگی در `docker-compose.yml`، تداخل پورت `8082` و شکست قراردادهای API.
- **بخش‌های تحت تأثیر:** `consulting-service`, `gateway-service`, `docker-compose.yml`, تیم‌های Backend/AI.
- **نوع / اولویت:** **مشکل واقعی (مسدودکننده)** — **P0**.

### `GAP-ARCH-02` — قطع بودن حلقه مسیریابی `consulting-service` و Swagger در `gateway-service`
- **مشکل/نیاز دقیق:** `gateway-service` فقط Route مربوط به `/api/v1/auth/**` را دارد و هیچ Routeی برای `consulting-service` (یا `/swagger-ui/**` و `/v3/api-docs` با وجود تعریف `PUBLIC` بودن آن‌ها در Security Rules) ندارد.
- **شواهد:** [gateway-service/application.yml](file:///d:/Zango/gateway-service/src/main/resources/application.yml#L58-L62) و خطوط ۸۹–۹۵.
- **چرا باید برطرف شود:** تمام کلاینت‌ها (از جمله `frontend` از طریق `/api`) باید صرفاً از طریق Gateway به سرویس مشاوره دسترسی داشته باشند.
- **پیامد برطرف نکردن:** غیرقابل دسترس بودن `consulting-service` از طریق دروازه واحد و مجبور شدن کلاینت به دور زدن Gateway.
- **بخش‌های تحت تأثیر:** `gateway-service`, `consulting-service`, `frontend`.
- **نوع / اولویت:** **مشکل واقعی (مسدودکننده)** — **P0**.

### `GAP-ARCH-03` — نبود معماری Multi-Tenancy و مدل نقش‌های سازمانی B2B2C بدون دستکاری `auth-service`
- **مشکل/نیاز دقیق:** مدل کسب‌وکار اجماعی (`08_final_synthesis.md`) مبتنی بر B2B2C (کلینیک‌ها، روانشناسان، مدارس، والدین، دانش‌آموزان) است، اما `auth-service` تکمیل‌شده فقط کاربر، اعتبارسنجی و نقش‌های مسطح (`ROLE_USER`, `ROLE_ADMIN`) دارد و فاقد مفهوم `Tenant / Organization (Clinic, School)` و رابطه `Guardian–Student` است.
- **شواهد:** [007-seed-system-roles.yaml](file:///d:/Zango/auth-service/src/main/resources/db/changelog/changes/007-seed-system-roles.yaml)، [001-create-users.yaml](file:///d:/Zango/auth-service/src/main/resources/db/changelog/changes/001-create-users.yaml)، [analysis/08_final_synthesis.md](file:///d:/Zango/analysis/08_final_synthesis.md#L172-L193).
- **چرا باید برطرف شود:** بدون مرزبندی Tenant در `consulting-service` و استفاده استاندارد از نقش‌های سراسری (از طریق Endpoint ادمین `auth-service` یا نگاشت عضویت سازمانی در `consulting-service`)، جداسازی داده‌های کلینیک‌ها و مدارس ممکن نیست.
- **پیامد برطرف نکردن:** نشت داده بین کلینیک‌ها/مدارس (IDOR بین مستاجران) و بن‌بست در توسعه پنل روانشناس و مدرسه.
- **بخش‌های تحت تأثیر:** `consulting-service`, `gateway-service`, `frontend` (و مصرف قرارداد `auth-service`).
- **نوع / اولویت:** **مشکل واقعی** — **P1**.

### `GAP-ARCH-04` — نبود معماری پردازش ناهمزمان (Async Job) برای تولید گزارش LLM/PDF و پایش HITL
- **مشکل/نیاز دقیق:** هیچ مکانیسم صف، Job Status و چرخه وضعیت گزارش (`SCORED -> DRAFT_GENERATED -> CLINICIAN_REVIEW -> SIGNED_BY_CLINICIAN`) در سیستم وجود ندارد.
- **شواهد:** نبود هرگونه کد یا پیام‌رسان در `consulting-service`؛ تعارض با نیازمندی `analysis/04_ai_automation.md` و `08_audit_report.md` (بند ۲.۸.۴ و ۲.۱۲.۳) مبنی بر جداسازی حلقه سریع آزمون (`<200ms`) از تولید آفلاین گزارش LLM (`2–8s`).
- **چرا باید برطرف شود:** فراخوانی هم‌زمان LLM در درخواست HTTP پایان‌آزمون باعث Timeout در Gateway (`response-timeout: 5s` در `gateway-service/application.yml#L15`) می‌شود.
- **پیامد برطرف نکردن:** بروز خطای `504 GATEWAY_TIMEOUT` هنگام تکمیل آزمون و حذف شدن دروازه کنترل انسانی (HITL).
- **بخش‌های تحت تأثیر:** `consulting-service`, `gateway-service`, `frontend`.
- **نوع / اولویت:** **مشکل واقعی** — **P1**.

### `GAP-ARCH-05` — نبود الگوی هماهنگ Correlation ID و توزیع Trace در بین سرویس‌ها
- **مشکل/نیاز دقیق:** `CorrelationIdFilter` فقط در `gateway-service` به عنوان `GlobalFilter` وجود دارد و در خطاهای امنیتی Gateway (پیش از فیلتر) یا در `GatewayErrorWriter` و در سرویس `consulting-service` وجود ندارد.
- **شواهد:** [CorrelationIdFilter.java](file:///d:/Zango/gateway-service/src/main/java/ir/zango/gateway/filter/CorrelationIdFilter.java)، [GatewayErrorWriter.java](file:///d:/Zango/gateway-service/src/main/java/ir/zango/gateway/exception/GatewayErrorWriter.java#L62)، نبود فیلتر در `consulting-service`.
- **چرا باید برطرف شود:** ردیابی خطای کاربر در معماری میکروسرویسی بدون یکپارچگی `X-Correlation-ID` (از Gateway تا Downstream و بازگشت به Frontend `ApiError`) ناممکن است.
- **پیامد برطرف نکردن:** دیباگ بسیار دشوار خطاهای تولیدی و گم شدن پیوند لاگ‌های `frontend` با `backend`.
- **بخش‌های تحت تأثیر:** `gateway-service`, `consulting-service`, `frontend`.
- **نوع / اولویت:** **مشکل واقعی** — **P1**.

---

## ۲. Backend Development Gaps (شکاف‌های توسعه Backend)

### `GAP-BE-01` — باگ زمان اجرای پیام‌های خطای i18n در `gateway-service`
- **مشکل/نیاز دقیق:** `spring.messages.basename` در YAML روی `i18n/messages` تنظیم شده اما فایل‌های واقعی `message.properties`, `message_en.properties`, `message_fa.properties` (بدون `s`) نام دارند.
- **شواهد:** [gateway-service/application.yml](file:///d:/Zango/gateway-service/src/main/resources/application.yml#L74) در برابر [message.properties](file:///d:/Zango/gateway-service/src/main/resources/i18n/message.properties) و [GatewayErrorWriter.java](file:///d:/Zango/gateway-service/src/main/java/ir/zango/gateway/exception/GatewayErrorWriter.java#L35-L45).
- **چرا باید برطرف شود:** هنگام نوشتن هر خطای ۴۰۱/۴۰۳/۴۰۴/۵۰۳ توسط Gateway، `MessageSource` کلید را پیدا نکرده و استثنای `NoSuchMessageException` پرتاب می‌کند.
- **پیامد برطرف نکردن:** کرش کردن پاسخ خطای استاندارد RFC 7807 در Gateway و برگشت خطای غیرمنتظره ۵۰۰ به کلاینت.
- **بخش‌های تحت تأثیر:** `gateway-service`.
- **نوع / اولویت:** **مشکل واقعی (مسدودکننده)** — **P0**.

### `GAP-BE-02` — ناسازگاری Jackson 2 در `GatewayErrorWriter` روی Spring Boot 4.1.0
- **مشکل/نیاز دقیق:** `GatewayErrorWriter` از `com.fasterxml.jackson.databind.ObjectMapper` (Jackson 2) استفاده می‌کند، در حالی که Spring Boot 4.1.0 از Jackson 3 (`tools.jackson.databind.json.JsonMapper`) استفاده می‌کند (همانند `auth-service`).
- **شواهد:** [GatewayErrorWriter.java](file:///d:/Zango/gateway-service/src/main/java/ir/zango/gateway/exception/GatewayErrorWriter.java#L3-L24) در برابر [AuthSecurityErrorHandler.java](file:///d:/Zango/auth-service/src/main/java/ir/zango/auth/exception/AuthSecurityErrorHandler.java#L17-L27).
- **چرا باید برطرف شود:** در Spring Boot 4 ممکن است Bean مربوط به Jackson 2 `ObjectMapper` ساخته نشود یا در تضاد با serializerهای جدید باشد.
- **پیامد برطرف نکردن:** خطای راه‌اندازی (`NoSuchBeanDefinitionException`) یا ناهماهنگی سریال‌سازی `ProblemDetail`.
- **بخش‌های تحت تأثیر:** `gateway-service`.
- **نوع / اولویت:** **مشکل واقعی (مسدودکننده)** — **P0**.

### `GAP-BE-03` — خالی بودن کامل منطق دامنه و APIهای `consulting-service`
- **مشکل/نیاز دقیق:** `consulting-service` هیچ Endpoint، DTO، Service، موتور محاسبه نمره و انطباق گویه (CAT)، مدیریت بانک سؤال، ثبت لاگ زمانی پاسخ (`response_time_ms`)، جریان بازبینی بالینی (HITL) و مدیریت پرونده مراجع/دانش‌آموز ندارد.
- **شواهد:** کل پوشه [consulting-service/src/main/java](file:///d:/Zango/consulting-service/src/main/java/ir/zango/consulting/ConsultingServiceApplication.java) فقط دارای ۲ فایل است.
- **چرا باید برطرف شود:** هسته ارزش کسب‌وکار زانگو در همین سرویس قرار دارد و بدون آن پلتفرم فقط یک پوسته لاگین است.
- **پیامد برطرف نکردن:** عدم امکان توسعه Frontend دامنه و عدم امکان اجرای پایلوت کلینیکی/مدرسه‌ای.
- **بخش‌های تحت تأثیر:** `consulting-service`, `frontend`, `gateway-service`.
- **نوع / اولویت:** **مشکل واقعی** — **P1**.

### `GAP-BE-04` — نداشتن کنترلر خطای جهانی (`@RestControllerAdvice`) و قرارداد `ProblemDetail` در `consulting-service`
- **مشکل/نیاز دقیق:** `consulting-service` فاقد `spring-boot-starter-validation`، فایل‌های `i18n`، و `RestControllerAdvice` هماهنگ با فرمت `ProblemDetail` (`isSuccess`, `errorCode`, `correlationId`, `errors`) است.
- **شواهد:** [consulting-service/pom.xml](file:///d:/Zango/consulting-service/pom.xml#L18-L28) و نبود پکیج `exception`.
- **چرا باید برطرف شود:** کلاینت `frontend` ([api-error.ts](file:///d:/Zango/frontend/src/services/api/api-error.ts)) برای پارس خودکار خطاها به این فرمت وابسته است.
- **پیامد برطرف نکردن:** دریافت پاسخ‌های خطای پیش‌فرض و ناهماهنگ Spring/Whitelabel در فرانت‌اند.
- **بخش‌های تحت تأثیر:** `consulting-service`, `frontend`.
- **نوع / اولویت:** **مشکل واقعی** — **P1**.

### `GAP-BE-05` — فعال نبودن Circuit Breaker در `gateway-service` و بلااستفاده بودن `FallbackController`
- **مشکل/نیاز دقیق:** با وجود وجود dependency `resilience4j` و کلاس `FallbackController` (`/fallback`)، تنظیمات `instances` در `application.yml` کامنت شده‌اند و هیچ فیلتر `CircuitBreaker` به Routeها وصل نیست.
- **شواهد:** [gateway-service/application.yml](file:///d:/Zango/gateway-service/src/main/resources/application.yml#L58-L62) و خطوط ۱۴۱–۱۵۵، [FallbackController.java](file:///d:/Zango/gateway-service/src/main/java/ir/zango/gateway/controller/FallbackController.java).
- **چرا باید برطرف شود:** در صورت کندی یا از دسترس خارج شدن `consulting-service` یا موتور AI، Gateway باید مدار را باز کرده و پاسخ کنترل‌شده ۵۰۳ بدهد.
- **پیامد برطرف نکردن:** اشغال رشته‌ها/اتصالات Reactive تا انقضای Timeout در زمان افت سرویس پایین‌دستی.
- **بخش‌های تحت تأثیر:** `gateway-service`.
- **نوع / اولویت:** **مشکل واقعی** — **P2**.

### `GAP-BE-06` — نبود یکپارچه‌سازی پروایدر ارسال واقعی برای بازیابی رمز عبور (خارج از کد `auth-service`) و درگاه پرداخت/اطلاع‌رسانی
- **مشکل/نیاز دقیق:** در `auth-service` ارسال توکن بازیابی رمز عبور به `UnconfiguredPasswordResetNotifier` وصل است که فعلاً فقط لاگ دیباگ می‌اندازد (`docs/auth-api.md#L92`). در مقیاس عمومی، سرویس‌های اطلاع‌رسانی (ایمیل/SMS) و پرداخت بومی در معماری کل پلتفرم طراحی و پیاده نشده‌اند.
- **شواهد:** [UnconfiguredPasswordResetNotifier.java](file:///d:/Zango/auth-service/src/main/java/ir/zango/auth/service/impl/UnconfiguredPasswordResetNotifier.java)، [docs/auth-api.md](file:///d:/Zango/docs/auth-api.md#L92). *(توضیح: مطابق اصل ۵، بازنویسی داخلی `auth-service` تجویز نمی‌شود؛ یا از طریق پیکربندی/سرویس Notification خارجی در آینده و یا برای جریان پرداخت/اعلان در `consulting-service` حل می‌شود).*
- **چرا باید برطرف شود:** کاربران در محیط واقعی بدون دریافت پیامک/ایمیل امکان تکمیل جریان‌های اطلاع‌رسانی و پرداخت را نخواهند داشت.
- **پیامد برطرف نکردن:** وابستگی کامل بازیابی رمز به مداخله دستی یا نبود جریان پرداخت/تاییدیه والدین.
- **بخش‌های تحت تأثیر:** کل پلتفرم (`consulting-service`, `frontend` و تنظیمات زیرساخت اعلان).
- **نوع / اولویت:** **مشکل واقعی** — **P2**.

---

## ۳. Database Gaps (شکاف‌های پایگاه داده)

### `GAP-DB-01` — نبود دیتابیس، Schema و ابزار Migration در `consulting-service`
- **مشکل/نیاز دقیق:** `consulting-service` هیچ اتصال PostgreSQL، JPA/R2DBC و ابزار Liquibase/Flyway ندارد.
- **شواهد:** [consulting-service/pom.xml](file:///d:/Zango/consulting-service/pom.xml) و [consulting-service/application.yml](file:///d:/Zango/consulting-service/src/main/resources/application.yml).
- **چرا باید برطرف شود:** ذخیره بانک سؤالات پارامتریک (با جدا کردن کلید پاسخ صحیح)، نشست‌های آزمون، بردارهای توانایی ($\theta$, $SE$)، تایم‌لاگ پاسخ‌ها، پرونده کلینیک/مدرسه و نسخه‌های گزارش امضاشده نیازمند پایگاه داده ACID و مهاجرت کنترل‌شده است.
- **پیامد برطرف نکردن:** ناتوانی در ذخیره‌سازی پایدار هرگونه داده تجاری یا روان‌سنجی.
- **بخش‌های تحت تأثیر:** `consulting-service`, `docker-compose.yml`.
- **نوع / اولویت:** **مشکل واقعی** — **P1**.

### `GAP-DB-02` — نبود الگوی تفکیک داده‌های هویتی کودکان (PII) از داده‌های شناختی/پژوهشی
- **مشکل/نیاز دقیق:** مطابق تحلیل `02_clinical_psychometrics.md` و `04_ai_automation.md`، برای حفاظت از حریم خصوصی افراد زیر ۱۸ سال و ارسال امن داده به LLM یا تحلیل آماری کالیبراسیون، نباید نام/مشخصات هویتی با بردار پاسخ‌ها در یک جدول یا در خروجی LLM ترکیب شود.
- **شواهد:** نبود مدل داده در `consulting-service` و وجود فیلد شناسه کاربر `UUID` در `auth-service` (`sub` در JWT).
- **چرا باید برطرف شود:** رعایت اصل Data Minimization و جلوگیری از نشت PII کودکان به سرویس‌های LLM خارجی یا گزارش‌های پژوهشی.
- **پیامد برطرف نکردن:** ریسک نقض قوانین حمایت از کودک و افشای داده‌های حساس روانشناختی.
- **بخش‌های تحت تأثیر:** `consulting-service` (طراحی Schema و لایه LLM Gateway).
- **نوع / اولویت:** **مشکل واقعی** — **P1**.

### `GAP-DB-03` — فقدان مکانیزم نگهداری، پاکسازی (Retention/Archival) و Audit Log بالینی
- **مشکل/نیاز دقیق:** برای گزارش‌های امضاشده توسط روانشناس (`signed_by_clinician`)، ویرایش‌های پیش‌نویس AI و رضایت‌نامه دیجیتال والدین، به Audit Log تغییرناپذیر و سیاست نگهداری داده نیاز است که هنوز طراحی نشده است.
- **شواهد:** نبود جدول یا منطق ممیزی در `consulting-service`.
- **چرا باید برطرف شود:** در صورت بروز اختلاف حقوقی یا بالینی، تاریخچه دقیق اینکه چه متنی را AI تولید کرده و روانشناس چه بخشی را تایید/ویرایش کرده است باید قابل اثبات باشد.
- **پیامد برطرف نکردن:** نبود قابلیت ردیابی قانونی (Non-repudiation) در پرونده‌های کلینیکی.
- **بخش‌های تحت تأثیر:** `consulting-service`.
- **نوع / اولویت:** **مشکل واقعی** — **P2**.

---

## ۴. Security Gaps (شکاف‌های امنیتی)

### `GAP-SEC-01` — باز بودن کامل `consulting-service` بدون احراز هویت JWT (`.anyRequest().permitAll()`)
- **مشکل/نیاز دقیق:** کلاس `SecurityConfig` در `consulting-service` تمامی درخواست‌ها را بدون توکن آزاد گذاشته و هیچ `oauth2-resource-server` برای اعتبارسنجی JWT ندارد.
- **شواهد:** [consulting-service/SecurityConfig.java](file:///d:/Zango/consulting-service/src/main/java/ir/zango/consulting/config/SecurityConfig.java#L18-L21) و [consulting-service.log](file:///d:/Zango/consulting-service/logs/consulting/consulting-service.log#L8-L14).
- **چرا باید برطرف شود:** دفاع در عمق (Defense in Depth) مطابق [docs/architecture.md](file:///d:/Zango/docs/architecture.md#L43) ایجاب می‌کند سرویس پایین‌دستی نیز مانند `auth-service` توکن RS256 JWT را راستی‌آزمایی کند و به Gateway اتکای صرف نکند.
- **پیامد برطرف نکردن:** هر کسی که به شبکه داخلی یا پورت `8082` دسترسی یابد می‌تواند بدون احراز هویت به داده‌های مشاوره/آزمون دسترسی داشته باشد.
- **بخش‌های تحت تأثیر:** `consulting-service`.
- **نوع / اولویت:** **مشکل واقعی (مسدودکننده)** — **P0**.

### `GAP-SEC-02` — ناهماهنگی متغیرها و مسیرهای کلیدهای RSA و نبود کلید محلی برای تست/اجرا
- **مشکل/نیاز دقیق:** نام متغیرهای محیطی در `.env.example` (`JWT_PRIVATE_KEY_PATH`, `JWT_PUBLIC_KEY_PATH`) با `docker-compose.yml` (`JWT_PRIVATE_KEY_FILE`, `JWT_PUBLIC_KEY_FILE`) و مسیر پوشه کلید خصوصی (`./gateway-service/keys/` vs `./auth-service/keys/`) متناقض است و فایل `public.pem` واقعی برای اجرای تست `gateway-service` وجود ندارد.
- **شواهد:** [.env.example](file:///d:/Zango/.env.example#L14-L17)، [docker-compose.yml](file:///d:/Zango/docker-compose.yml#L50-L116)، [README.md](file:///d:/Zango/README.md#L32-L33)، [gateway-service.log](file:///d:/Zango/logs/gateway/gateway-service.log#L16-L18).
- **چرا باید برطرف شود:** توسعه، تست و استقرار کانتینری بدون یکسان‌سازی این متغیرها در اولین اجرا با خطای Startup شکست می‌خورد.
- **پیامد برطرف نکردن:** ناتوانی توسعه‌دهندگان و CI در اجرای Gateway و Compose.
- **بخش‌های تحت تأثیر:** `gateway-service`, `docker-compose.yml`, `.env.example`, `README.md`, `consulting-service` (در آینده برای دریافت `public.pem`).
- **نوع / اولویت:** **مشکل واقعی (مسدودکننده)** — **P0**.

### `GAP-SEC-03` — محدودیت CORS در `gateway-service` برای هدرهای `Accept-Language` و `X-Correlation-ID`
- **مشکل/نیاز دقیق:** لیست `allowed-headers` در `gateway-service` شامل `Accept-Language` و `X-Correlation-ID` نیست.
- **شواهد:** [gateway-service/application.yml](file:///d:/Zango/gateway-service/src/main/resources/application.yml#L47-L51).
- **چرا باید برطرف شود:** وقتی مرورگر به صورت Cross-Origin (`VITE_API_BASE_URL=http://localhost:8080/api` در [frontend/.env.example](file:///d:/Zango/frontend/.env.example#L5)) با ارسال هدر زبان یا Correlation ID درخواست بفرستد، درخواست Preflight `OPTIONS` رد می‌شود.
- **پیامد برطرف نکردن:** خطای CORS در محیط Staging/Production هنگام فراخوانی مستقیم Gateway از دامنه Frontend.
- **بخش‌های تحت تأثیر:** `gateway-service`, `frontend`.
- **نوع / اولویت:** **مشکل واقعی** — **P1**.

### `GAP-SEC-04` — نبود Rate Limiting در لایه `gateway-service`
- **مشکل/نیاز دقیق:** در `gateway-service` هیچ Rate Limiter (مانند Redis `RequestRateLimiter` یا Bucket4j) برای محافظت از مسیرهای عمومی `/api/v1/auth/login`, `/register`, `/password/forgot` و Endpointهای آینده `consulting-service` (و محافظت از هزینه LLM) وجود ندارد.
- **شواهد:** [gateway-service/pom.xml](file:///d:/Zango/gateway-service/pom.xml) و [application.yml](file:///d:/Zango/gateway-service/src/main/resources/application.yml). (محدودکننده موجود در `auth-service` فقط برای `password/forgot` و به صورت `ConcurrentHashMap` درون‌حافظه‌ای است).
- **چرا باید برطرف شود:** جلوگیری از حملات Brute Force روی ورود و جلوگیری از مصرف کنترل‌نشده توکن‌های LLM و منابع آزمون.
- **پیامد برطرف نکردن:** آسیب‌پذیری DoS، حملات Credential Stuffing و تحمیل هزینه مالی شدید در فراخوانی AI.
- **بخش‌های تحت تأثیر:** `gateway-service` (و کل سیستم).
- **نوع / اولویت:** **مشکل واقعی** — **P1**.

### `GAP-SEC-05` — ریسک نگهداری Access Token در `localStorage` در سمت Frontend و نبود جریان Refresh خودکار
- **مشکل/نیاز دقیق:** در [frontend/src/config/constants.ts](file:///d:/Zango/frontend/src/config/constants.ts#L26-L29) کلید `STORAGE_KEYS.AUTH_TOKEN: 'zango_access_token'` برای ذخیره‌سازی سمت کلاینت پیش‌بینی شده و هنوز هیچ مکانیزم Token Refresh / Silent Renewal در [api-client.ts](file:///d:/Zango/frontend/src/services/api/api-client.ts) پیاده نشده است.
- **شواهد:** [constants.ts](file:///d:/Zango/frontend/src/config/constants.ts#L26-L29), [api-client.ts](file:///d:/Zango/frontend/src/services/api/api-client.ts#L19-L83).
- **چرا باید برطرف شود:** نگهداری توکن در `localStorage` در برابر حملات XSS آسیب‌پذیر است (به‌ویژه در پلتفرم مربوط به کودکان و داده‌های روانشناختی). همچنین Access Token فقط ۱۵ دقیقه عمر دارد و بدون Interceptor چرخش Refresh Token (با قفل همزمانی)، آزمون ۲۰ دقیقه‌ای کودک وسط کار قطع می‌شود!
- **پیامد برطرف نکردن:** قطع شدن نشست کاربر حین آزمون ۲۰ دقیقه‌ای و ریسک سرقت توکن.
- **بخش‌های تحت تأثیر:** `frontend`, `gateway-service` (در صورت انتخاب کوکی HttpOnly).
- **نوع / اولویت:** **مشکل واقعی** — **P1**.

### `GAP-SEC-06` — مقادیر پیش‌فرض ضعیف در Config و استفاده از HTTP غیرامن برای ارتباط داخلی Eureka و عدم وجود گیت رضایت والدین
- **مشکل/نیاز دقیق:** رمز عبور پیش‌فرض `root/toor123` برای Eureka و `zango/zango` برای Postgres به صورت fallback در YAML و Compose هاردکد شده‌اند؛ همچنین هیچ مکانیزم ثبت و احراز رضایت والدین (Parental Consent) برای کاربران زیر ۱۸ سال در سیستم وجود ندارد.
- **شواهد:** [discovery-service/application.yml](file:///d:/Zango/discovery-service/src/main/resources/application.yml#L9-L10)، [docker-compose.yml](file:///d:/Zango/docker-compose.yml#L11-L66).
- **چرا باید برطرف شود:** جلوگیری از استقرار اتفاقی با رمزهای پیش‌فرض در تولید و رعایت الزامات قانونی داده‌های کودک.
- **پیامد برطرف نکردن:** ریسک امنیتی دسترسی غیرمجاز به رجیستری/دیتابیس در تولید و ریسک حقوقی جمع‌آوری داده کودک بدون رضایت.
- **بخش‌های تحت تأثیر:** `docker-compose.yml`, `discovery-service`, `consulting-service`, `frontend`.
- **نوع / اولویت:** **مشکل واقعی** — **P2**.

---

## ۵. Infrastructure and DevOps Gaps (شکاف‌های زیرساخت و DevOps)

### `GAP-INFRA-01` — ناقص بودن `docker-compose.yml` نسبت به سرویس‌های فعلی (`consulting-service` و `frontend`)
- **مشکل/نیاز دقیق:** `docker-compose.yml` شامل `consulting-service`، دیتابیس `consulting-db` و کانتینر سرو `frontend` (مثلاً Nginx) نیست.
- **شواهد:** [docker-compose.yml](file:///d:/Zango/docker-compose.yml#L1-L131).
- **چرا باید برطرف شود:** اجرای کل سیستم با یک دستور (`docker compose up`) برای تیم توسعه، تست یکپارچه و استقرار ضروری است.
- **پیامد برطرف نکردن:** اجرای دستی و ناهماهنگ سرویس‌ها و بروز خطاهای شبکه‌ای در محیط‌های مختلف.
- **بخش‌های تحت تأثیر:** `docker-compose.yml`, `consulting-service`, `frontend`.
- **نوع / اولویت:** **مشکل واقعی** — **P1**.

### `GAP-INFRA-02` — نبود هیچ‌گونه خط لوله CI/CD در مخزن
- **مشکل/نیاز دقیق:** هیچ دایرکتوری `.github/workflows/` یا فایل CI دیگری برای اجرای خودکار `mvn test`، `npm run lint/build/test`، اسکن امنیتی (SAST/Dependency Check) و ساخت ایمیج داکر وجود ندارد.
- **شواهد:** خروجی فهرست کامل فایل‌های مخزن (نبود فایل CI).
- **چرا باید برطرف شود:** هم‌اکنون باگ‌هایی نظیر خراب بودن تست Gateway یا خطای Prettier در فرانت‌اند بدون هیچ بازدارنده‌ای وارد شاخه اصلی شده‌اند.
- **پیامد برطرف نکردن:** ورود کدهای غیرقابل بیلد یا تست‌های شکسته به شاخه اصلی.
- **بخش‌های تحت تأثیر:** کل مخزن (`backend` و `frontend`).
- **نوع / اولویت:** **مشکل واقعی** — **P1**.

### `GAP-INFRA-03` — نبود Observability مرکزی (Metrics، Tracing و Log Aggregation)
- **مشکل/نیاز دقیق:** سرویس‌ها فقط `/actuator/health,info` را expose کرده‌اند و لاگ‌ها در محیط لوکال به فایل‌های پراکنده در `logs/` و `consulting-service/logs/` و `discovery-service/logs/` می‌روند (پوشه `logs/` در `.gitignore` هست اما لاگ‌های اجرایی و پوشه‌های لاگ روی دیسک موجودند). هیچ Prometheus/Micrometer، OpenTelemetry Tracing یا ساختار لاگ JSON وجود ندارد.
- **شواهد:** `application.yml` در هر ۴ سرویس، فهرست فایل‌های `logs/`.
- **چرا باید برطرف شود:** پایش زمان پاسخ موتور انطباقی (`<200ms`)، نرخ خطای LLM و ترافیک Gateway بدون متریک و Tracing متمرکز ممکن نیست.
- **پیامد برطرف نکردن:** ناتوانی در تشخیص گلوگاه‌های کارایی و خطاهای خاموش در محیط عملیاتی.
- **بخش‌های تحت تأثیر:** تمام سرویس‌های Backend و زیرساخت.
- **نوع / اولویت:** **پیشنهاد بهبود مهم / زیرساختی** — **P2**.

### `GAP-INFRA-04` — وابستگی `Dockerfile` به دانلود آنلاین Maven و بیلد کل پام‌ها بدون cache مناسب در محیط‌های محدود
- **مشکل/نیاز دقیق:** `Dockerfile` در خط ۲۲ `dependency:go-offline` را اجرا می‌کند و نسخه `eclipse-temurin:24` را می‌کشد که در محیط‌های تحریمی/محدود یا با نسخه جاوای لوکال توسعه‌دهنده (مثل Java 8 روی PATH یا Java 26 در لاگ‌ها) می‌تواند دچار اصطکاک شود.
- **شواهد:** [Dockerfile](file:///d:/Zango/Dockerfile#L9-L23)، خروجی `java -version` و لاگ‌های `logs/`.
- **چرا باید برطرف شود:** تضمین تکرارپذیری (Reproducibility) بیلد با ابزارهایی مثل `.sdkmanrc` / `toolchains` یا استفاده از BuildKit cache mount.
- **پیامد برطرف نکردن:** شکست یا کندی شدید بیلد کانتینرها و تفاوت رفتار بین سیستم توسعه‌دهندگان.
- **بخش‌های تحت تأثیر:** زیرساخت بیلد (`Dockerfile`, `mvnw`).
- **نوع / اولویت:** **پیشنهاد بهبود** — **P3**.

### `GAP-INFRA-05` — وجود فایل `skills-lock.json` و تغییر untracked/modified در `.gitignore`
- **مشکل/نیاز دقیق:** در `git status` فایل `.gitignore` تغییر یافته (افزودن `analysis/`) و `skills-lock.json` untracked است.
- **شواهد:** خروجی `git status --short` و `git diff .gitignore`.
- **چرا باید برطرف شود:** حفظ پاکیزگی وضعیت مخزن و شفافیت درباره اینکه `skills-lock.json` باید Track یا Ignore شود.
- **پیامد برطرف نکردن:** شلوغی تاریخچه Git و احتمال کامیت تصادفی فایل‌های ابزارهای کمکی.
- **بخش‌های تحت تأثیر:** ریشه مخزن.
- **نوع / اولویت:** **پیشنهاد بهبود جزئی** — **P3**.

---

## ۶. Testing and Quality Assurance Gaps (شکاف‌های تست و تضمین کیفیت)

### `GAP-QA-01` — شکست تست کانتکست `gateway-service` در حالت کلین ریپازیتوری
- **مشکل/نیاز دقیق:** تست [GatewayServiceApplicationTests.java](file:///d:/Zango/gateway-service/src/test/java/ir/zango/gateway/GatewayServiceApplicationTests.java) به `file:./keys/public.pem` ([test/application.yml](file:///d:/Zango/gateway-service/src/test/resources/application.yml#L10)) وابسته است که در مخزن وجود ندارد و باعث خطا در راه‌اندازی کانتکست می‌شود.
- **شواهد:** [gateway-service/src/test/resources/application.yml](file:///d:/Zango/gateway-service/src/test/resources/application.yml#L10) و لیست فایل‌های `gateway-service/keys/` (فقط `public.pem.example`).
- **چرا باید برطرف شود:** تست‌های `mvn test` باید بدون نیاز به ساخت دستی فایل کلیدهای gitignored روی هر ماشین تازه‌کلون‌شده پاس شوند (مثلاً با کلید تست classpath یا تولید داینامیک در `@DynamicPropertySource`).
- **پیامد برطرف نکردن:** شکست پیش‌فرض پایپلاین تست و ناتوانی در اجرای رگرسیون خودکار Gateway.
- **بخش‌های تحت تأثیر:** `gateway-service`.
- **نوع / اولویت:** **مشکل واقعی (مسدودکننده)** — **P0**.

### `GAP-QA-02` — نبود تست‌های یکپارچه (Integration & Contract Tests) بین `gateway-service`, `auth-service` و `consulting-service`
- **مشکل/نیاز دقیق:** تست‌های فعلی `discovery-service`, `gateway-service` و `consulting-service` تنها `contextLoads()` خالی هستند و هیچ تست End-to-End از مسیرهای Gateway (احراز هویت JWT، نقش‌ها، `ProblemDetail`، `CorrelationId`) یا قرارداد با Testcontainers PostgreSQL وجود ندارد.
- **شواهد:** [GatewayServiceApplicationTests.java](file:///d:/Zango/gateway-service/src/test/java/ir/zango/gateway/GatewayServiceApplicationTests.java)، [ConsultingServiceApplicationTests.java](file:///d:/Zango/consulting-service/src/test/java/ir/zango/consulting/ConsultingServiceApplicationTests.java)، [DiscoveryServiceApplicationTests.java](file:///d:/Zango/discovery-service/src/test/java/ir/zango/discovery/DiscoveryServiceApplicationTests.java).
- **چرا باید برطرف شود:** باگ‌های واقعی مانند `GAP-BE-01` (نام فایل i18n) دقیقاً به خاطر نبود تست برای `GatewayErrorWriter` و فیلترهای امنیتی کشف نشده‌اند.
- **پیامد برطرف نکردن:** بروز خطاهای رگرسیون در امنیت، مسیریابی و قرارداد خطا در محیط واقعی.
- **بخش‌های تحت تأثیر:** `gateway-service`, `consulting-service`.
- **نوع / اولویت:** **مشکل واقعی** — **P1**.

### `GAP-QA-03` — نبود تست‌های واحد/کامپوننت (Vitest) و E2E (Playwright) در Frontend و ۶ خطای Prettier
- **مشکل/نیاز دقیق:** فرانت‌اند اسکریپت‌های `verify-*.mjs` عالی برای زیرساخت دارد، اما برای توسعه صفحات تعاملی (فرم ورود، صفحه آزمون تایمردار، نمودار کارنامه، پنل روانشناس) به تست‌رانر استاندارد UI (Vitest + Testing Library) و E2E نیاز دارد؛ ضمن اینکه ۶ فایل فعلی در چک Prettier مردود هستند.
- **شواهد:** [frontend/package.json](file:///d:/Zango/frontend/package.json#L6-L14) و [reports/frontend_infrastructure_audit.md](file:///d:/Zango/reports/frontend_infrastructure_audit.md#L145).
- **چرا باید برطرف شود:** جلوگیری از باگ‌های تعاملی در آزمون انطباقی (مثل از دست رفتن وضعیت در قطع اینترنت یا ثبت دوگانه پاسخ) و سبز شدن چک فرمت در CI.
- **پیامد برطرف نکردن:** افت کیفیت UI/UX و شکست بیلد در صورت فعال‌سازی Prettier Check در CI.
- **بخش‌های تحت تأثیر:** `frontend`.
- **نوع / اولویت:** **مشکل واقعی** — **P2**.

### `GAP-QA-04` — نبود تست‌های معماری خودکار (ArchUnit / Spring Modulith) در Backend
- **مشکل/نیاز دقیق:** برخلاف فرانت‌اند که `verify-architecture.mjs` دارد، در Backend هیچ تستی برای جلوگیری از نقض مرزهای لایه‌ای (`controller -> repository` مستقیم یا نشت Entity در API) وجود ندارد.
- **شواهد:** نبود تست‌های معماری در کل سرویس‌های جاوا (همراستا با توصیه مهارت `code-reviewer`).
- **چرا باید برطرف شود:** در فاز توسعه سریع `consulting-service` از شکستن معماری لایه‌ای جلوگیری می‌کند.
- **پیامد برطرف نکردن:** افزایش تدریجی کوپلینگ و بدهی فنی در سرویس جدید.
- **بخش‌های تحت تأثیر:** `consulting-service`, `gateway-service`.
- **نوع / اولویت:** **پیشنهاد بهبود اختیاری** — **P3**.

---

## ۷. Performance and Scalability Gaps (شکاف‌های کارایی و مقیاس‌پذیری)

### `GAP-PERF-01` — حذف بار غیرضروری یا نبود Retry امن / Idempotency در نشست‌های آزمون و لود بالانسینگ Caffeine
- **مشکل/نیاز دقیق:**
  1. `gateway-service` تنها `Retry` را برای متد `GET` فعال کرده است ([application.yml](file:///d:/Zango/gateway-service/src/main/resources/application.yml#L16-L33)) و هیچ مکانیزم Idempotency در سطح `POST /answers` یا کش توزیع‌شده ندارد.
  2. در لاگ‌ها ([consulting-service.log](file:///d:/Zango/consulting-service/logs/consulting/consulting-service.log#L18)) هشدار `Spring Cloud LoadBalancer is currently working with the default cache` دیده می‌شود (نبود Caffeine در classpath).
- **شواهد:** [gateway-service/application.yml](file:///d:/Zango/gateway-service/src/main/resources/application.yml#L16-L33) و لاگ‌های اجرایی.
- **چرا باید برطرف شود:** در شبکه ناپایدار کاربران ایران، ارسال مجدد پاسخ آزمون (`POST`) بدون `idempotency_key` باعث ثبت تکراری و خراب شدن تخمین توانایی $\theta$ می‌شود؛ همچنین کش پیش‌فرض LoadBalancer در مقیاس بالا کارایی پایین‌تری دارد.
- **پیامد برطرف نکردن:** خطای دوگانه شدن پاسخ‌ها در آزمون‌ها و افت کارایی سرویس‌یابی.
- **بخش‌های تحت تأثیر:** `consulting-service`, `gateway-service`, `frontend`.
- **نوع / اولویت:** **مشکل واقعی** — **P1** (Idempotency آزمون) و **P3** (Caffeine).

### `GAP-PERF-02` — درون‌حافظه‌ای بودن `PasswordResetRateLimiter` (عدم مقیاس‌پذیری افقی) و نبود Cache/Redis مشترک
- **مشکل/نیاز دقیق:** زیرساخت پلتفرم هنوز دارای Redis نیست و `PasswordResetRateLimiter` در `auth-service` از `ConcurrentHashMap` درون JVM استفاده می‌کند؛ برای Rate Limiting در `gateway-service` و نگهداری وضعیت موقت نشست/کش در `consulting-service` به زیرساخت کش/حافظه مشترک نیاز خواهد بود.
- **شواهد:** [PasswordResetRateLimiter.java](file:///d:/Zango/auth-service/src/main/java/ir/zango/auth/service/PasswordResetRateLimiter.java#L20) و نبود Redis در `docker-compose.yml`.
- **چرا باید برطرف شود:** با مقیاس‌دهی افقی Gateway یا Consulting به بیش از یک نمونه، محدودیت‌های درون‌حافظه‌ای بی‌اثر می‌شوند.
- **پیامد برطرف نکردن:** عدم امکان Scale-out واقعی در پشت Load Balancer.
- **بخش‌های تحت تأثیر:** `gateway-service`, `consulting-service`, `docker-compose.yml`.
- **نوع / اولویت:** **پیشنهاد بهبود** — **P2**.

### `GAP-PERF-03` — سربار فونت پیش‌فرض `@fontsource-variable/geist` و عدم وجود RTL/فونت فارسی بهینه در Frontend
- **مشکل/نیاز دقیق:** پکیج `@fontsource-variable/geist` حدود `76.4 kB` فایل WOFF2 به باندل تولیدی اضافه می‌کند، در حالی که محصول نهایی زانگو فارسی (RTL) است و برای نمایش صحیح اعداد، متون کودک و کارنامه‌ها نیازمند فونت فارسی استاندارد و پشتیبانی `dir="rtl"` در `components.json` (`rtl: false`) و توکن‌های تایپوگرافی است.
- **شواهد:** [reports/frontend_infrastructure_audit.md](file:///d:/Zango/reports/frontend_infrastructure_audit.md#L30), [frontend/components.json](file:///d:/Zango/frontend/components.json#L14), [frontend/package.json](file:///d:/Zango/frontend/package.json#L16).
- **چرا باید برطرف شود:** کاهش حجم باندل و آماده‌سازی کامل ساختار RTL برای UI فارسی پس از دریافت دیزاین نهایی.
- **پیامد برطرف نکردن:** بارگذاری فونت انگلیسی بلااستفاده در باندل و ناهماهنگی چیدمان راست‌به‌چپ.
- **بخش‌های تحت تأثیر:** `frontend`.
- **نوع / اولویت:** **پیشنهاد بهبود** — **P2**.

---

## ۸. Documentation Gaps (شکاف‌های مستندات)

### `GAP-DOC-01` — ناهم‌خوانی شدید مستندات `analysis/` با وضعیت واقعی `d:\Zango`
- **مشکل/نیاز دقیق:** اسناد `analysis/01..08` به ماژول‌ها، فایل‌ها و کدی ارجاع می‌دهند که در این مخزن وجود ندارند و هیچ سند تطبیقی وجود نداشته که وضعیت واقعی جاوا (`consulting-service`) و حذف/عدم انتقال پروتوتایپ پایتون را توضیح دهد.
- **شواهد:** تمام اسناد `analysis/` در برابر ساختار واقعی `d:\Zango`.
- **چرا باید برطرف شود:** اگر ایجنت‌های اجرایی یا توسعه‌دهندگان بر اساس `analysis/08_final_synthesis.md` کار را شروع کنند، دنبال فایل‌های ناموجود `app/engine/heuristic.py` یا `ReportPage.tsx` خواهند گشت.
- **پیامد برطرف نکردن:** اتلاف وقت، سردرگمی تیم جدید و تصمیم‌گیری اشتباه درباره زمان پایلوت.
- **بخش‌های تحت تأثیر:** کل تیم محصول و فنی (`docs/`, `analysis/`).
- **نوع / اولویت:** **مشکل واقعی (رفع‌شده تا حدی با همین مجموعه گزارش‌ها، نیازمند ثبت رسمی در `docs/`)** — **P1**.

### `GAP-DOC-02` — به‌روز نبودن `README.md` و `docs/architecture.md` و `docs/deployment.md` و تعارض راهنمای کلیدها
- **مشکل/نیاز دقیق:** مستندات ریشه هنوز سیستم را ۳ سرویسی معرفی می‌کنند، سرویس `consulting-service` و `frontend` را در نمودار معماری نیاورده‌اند و دستور تولید کلید در `README.md` با `docker-compose.yml` مغایر است.
- **شواهد:** [README.md](file:///d:/Zango/README.md#L5-L34)، [docs/architecture.md](file:///d:/Zango/docs/architecture.md#L3-L34)، [docs/deployment.md](file:///d:/Zango/docs/deployment.md).
- **چرا باید برطرف شود:** Onboarding صحیح توسعه‌دهندگان و راه‌اندازی بی‌خطای محیط محلی.
- **پیامد برطرف نکردن:** شکست راه‌اندازی اولیه توسط اعضای جدید تیم.
- **بخش‌های تحت تأثیر:** مستندات ریشه و `docs/`.
- **نوع / اولویت:** **مشکل واقعی** — **P1**.

### `GAP-DOC-03` — انحراف متنی در ۴ مهارت فرانت‌اند (`.agents/skills/`)
- **مشکل/نیاز دقیق:** همان‌طور که در ممیزی فرانت‌اند ثبت شده، مهارت‌های `shadcn-component-development` (اشاره به `new-york` و `react-router-dom`)، `frontend-performance-optimization` (import عمیق ناقض barrel)، `accessibility-semantic-html` (سینتکس Tailwind v3 `ring-2`) و `tailwind-conventions` (مثال رنگ هاردکد `blue-500`) دارای ناسازگاری جزئی هستند.
- **شواهد:** [reports/frontend_infrastructure_audit.md](file:///d:/Zango/reports/frontend_infrastructure_audit.md#L32-L35).
- **چرا باید برطرف شود:** ایجنت‌های کدنویسی هنگام خواندن این مهارت‌ها ممکن است الگوهای منسوخ تولید کنند.
- **پیامد برطرف نکردن:** تولید کدهای نیازمند اصلاح توسط ابزارهای هوش مصنوعی.
- **بخش‌های تحت تأثیر:** `.agents/skills/` (فرانت‌اند).
- **نوع / اولویت:** **پیشنهاد بهبود** — **P2**.

---

## ۹. Technical Debt (بدهی‌های فنی)

### `GAP-DEBT-01` — تحمیل `spring-boot-starter-security` در `pom.xml` ریشه به همه ماژول‌ها
- **مشکل/نیاز دقیق:** `pom.xml` والد، `spring-boot-starter-security` را به عنوان dependency ارث‌بری‌شده برای کل ماژول‌ها تعریف کرده است. این کار باعث می‌شود هر سرویس جدید (مانند `consulting-service`) حتی پیش از پیکربندی JWT، یک `UserDetailsService` پیش‌فرض و رمز تصادفی ایجاد کند و اگر سرویسی فاقد امنیت سروری باشد (یا وب نباشد) بار اضافه بگیرد.
- **شواهد:** [pom.xml](file:///d:/Zango/pom.xml#L59-L63)، [consulting-service.log](file:///d:/Zango/consulting-service/logs/consulting/consulting-service.log#L8-L14).
- **چرا باید برطرف شود:** انتقال به `<dependencyManagement>` یا تعریف صریح در هر سرویس و پیاده‌سازی فوری Resource Server JWT در `consulting-service`.
- **پیامد برطرف نکردن:** هشدارهای ناخواسته و پیکربندی ضمنی گمراه‌کننده در سرویس‌های جدید.
- **بخش‌های تحت تأثیر:** `pom.xml`, `consulting-service`.
- **نوع / اولویت:** **بدهی فنی** — **P2**.

### `GAP-DEBT-02` — بدهی‌های جزئی بسته‌بندی و استایل در `frontend/` (ثبت‌شده در ممیزی قبلی)
- **مشکل/نیاز دقیق:** وجود هم‌زمان `react-router` (v8) و `react-router-dom` (v7)، قرار داشتن `"shadcn"` در `dependencies` به جای `devDependencies`، ناهماهنگی `import { cn } from 'cn'` در برابر `@/lib/utils`، هاردکد `bg-black/10` در `dialog.tsx`، و `public/favicon.svg` پیش‌فرض.
- **شواهد:** [frontend/package.json](file:///d:/Zango/frontend/package.json#L24-L26)، [dialog.tsx](file:///d:/Zango/frontend/src/components/ui/dialog.tsx#L2-L32)، [button.tsx](file:///d:/Zango/frontend/src/components/ui/button.tsx#L3).
- **چرا باید برطرف شود:** جلوگیری از باگ Context دوگانه روتر و حفظ یکدستی پیش از ساخت کامپوننت‌های زیاد.
- **پیامد برطرف نکردن:** افزایش حجم `node_modules` و ناهماهنگی هنگام افزودن کامپوننت‌های جدید Shadcn.
- **بخش‌های تحت تأثیر:** `frontend`.
- **نوع / اولویت:** **بدهی فنی** — **P2**.

### `GAP-DEBT-03` — رهاشدگی پوشه‌های `logs/` و فایل‌های `mvnw` تکراری در زیرسرویس‌ها
- **مشکل/نیاز دقیق:** پوشه‌های `logs/` در `discovery-service/` و `consulting-service/` و ریشه وجود دارند (هرچند در `.gitignore` هستند اما روی دیسک مانده‌اند) و اسکریپت‌های `mvnw`/`mvnw.cmd` هم در ریشه و هم در `discovery-service/` و `gateway-service/` تکرار شده‌اند (در حالی که `consulting-service` ندارد). همچنین لاگ‌ها نشان می‌دهد ماشین توسعه روی Java 26 بوده در حالی که `pom.xml` روی Java 24 و PATH ویندوز روی Java 8 تنظیم است.
- **شواهد:** لیست فایل‌های مخزن، [consulting-service.log](file:///d:/Zango/consulting-service/logs/consulting/consulting-service.log#L1).
- **چرا باید برطرف شود:** یکپارچه‌سازی اجرای Maven Wrapper فقط از ریشه مخزن و استانداردسازی مسیر لاگ‌ها.
- **پیامد برطرف نکردن:** سردرگمی توسعه‌دهندگان در انتخاب Wrapper و محیط JDK.
- **بخش‌های تحت تأثیر:** ریشه مخزن و زیرپروژه‌ها.
- **نوع / اولویت:** **بدهی فنی (اختیاری)** — **P3**.

### `GAP-DEBT-04` — نبود OpenAPI / Swagger تجمیع‌شده در Gateway
- **مشکل/نیاز دقیق:** در `gateway-service` مسیرهای Swagger عمومی شده‌اند اما تجمیع مستندات سرویس‌ها (Aggregator) در Gateway پیاده نشده است و هر سرویس (مثل `consulting-service`) هنوز `springdoc-openapi` ندارد.
- **شواهد:** [gateway-service/application.yml](file:///d:/Zango/gateway-service/src/main/resources/application.yml#L90-L95), [consulting-service/pom.xml](file:///d:/Zango/consulting-service/pom.xml).
- **چرا باید برطرف شود:** تسهیل همکاری تیم Frontend و Backend از طریق قرارداد OpenAPI واحد (Contract-first / Type generation).
- **پیامد برطرف نکردن:** نیاز به هماهنگی دستی DTOها بین جاوا و TypeScript.
- **بخش‌های تحت تأثیر:** `gateway-service`, `consulting-service`, `frontend`.
- **نوع / اولویت:** **پیشنهاد بهبود** — **P3**.
