# تصمیمات معماری موجود و پیشنهادی (`06_ARCHITECTURAL_DECISIONS`)

**تاریخ تدوین:** ۵ آذر ۱۴۰۵ (۲۵ نوامبر ۲۰۲۶)  
**چارچوب مستندسازی:** قالب استاندارد **MADR (Markdown Architectural Decision Records)**.  
در این سند، **تصمیمات قطعی و تثبیت‌شده در کدبیس فعلی** (`ADR-EX-*`) از **تصمیمات پیشنهادی نیازمند تأیید تیم** (`ADR-001` تا `ADR-010`) کاملاً تفکیک شده‌اند.

---

## بخش اول: تصمیمات معماری قطعی موجود در مخزن (`Existing / Accepted`)

| شناسه | عنوان تصمیم | وضعیت | شواهد در مخزن | پیامد فنی |
| :--- | :--- | :---: | :--- | :--- |
| **`ADR-EX-01`** | معماری میکروسرویس با Eureka Discovery و Spring Cloud Gateway (WebFlux) بدون Discovery Locator خودکار | **Accepted (اجراشده)** | [gateway-service/application.yml](file:///d:/Zango/gateway-service/src/main/resources/application.yml#L54-L62), [docs/architecture.md](file:///d:/Zango/docs/architecture.md#L21-L24) | کنترل صریح روی Routeها و امنیت در Gateway؛ سرویس‌های جدید باید صراحتاً در Gateway Route شوند. |
| **`ADR-EX-02`** | احراز هویت نامتقارن RS256 JWT (کلید خصوصی در `auth-service` تکمیل‌شده، کلید عمومی در Gateway و سرویس‌های پایین‌دستی) + Defense in Depth | **Accepted (اجراشده)** | [JwtConfig.java](file:///d:/Zango/auth-service/src/main/java/ir/zango/auth/config/JwtConfig.java), [gateway SecurityConfig.java](file:///d:/Zango/gateway-service/src/main/java/ir/zango/gateway/config/SecurityConfig.java), [docs/security.md](file:///d:/Zango/docs/security.md) | بدون نیاز به فراخوانی شبکه به `auth-service` در هر درخواست؛ اما همه سرویس‌های جدید (مثل `consulting-service`) باید Resource Server JWT باشند. |
| **`ADR-EX-03`** | استاندارد یکپارچه خطاهای API بر مبنای RFC 7807 (`application/problem+json`) با i18n فارسی/انگلیسی و `correlationId` | **Accepted (اجراشده)** | [AuthExceptionHandler.java](file:///d:/Zango/auth-service/src/main/java/ir/zango/auth/exception/AuthExceptionHandler.java), [GatewayErrorWriter.java](file:///d:/Zango/gateway-service/src/main/java/ir/zango/gateway/exception/GatewayErrorWriter.java), [api-error.ts](file:///d:/Zango/frontend/src/services/api/api-error.ts) | فرانت‌اند از پیش با این قرارداد همگام است؛ `consulting-service` نیز باید دقیقاً از همین قرارداد پیروی کند. |
| **`ADR-EX-04`** | شالوده Frontend بر پایه React 19 + Vite 8 + TypeScript 6 + Tailwind v4 + Shadcn (Radix Nova) + Vertical Slice (`src/features/`) + Design-Agnostic Tokens | **Accepted (اجراشده)** | [docs/frontend-architecture.md](file:///d:/Zango/docs/frontend-architecture.md), [frontend/src/styles/tokens/index.css](file:///d:/Zango/frontend/src/styles/tokens/index.css) | تغییر کامل هویت بصری بعدی بدون بازنویسی کد از طریق CSS Tokens؛ الزام پیروی همه اسلایس‌های آینده از barrel exports. |

---

## بخش دوم: تصمیمات معماری پیشنهادی نیازمند تأیید تیم (`Proposed`)

---

### `ADR-001`: استک فنی موتور روان‌سنجی (CAT/IRT) و پایپلاین هوش مصنوعی (`consulting-service` جاوا در برابر سایدکار پایتون)
- **وضعیت:** `Proposed (نیازمند تأیید فوری تیم در TASK-P0-01)`
- **مسئله اصلی:** در کدبیس واقعی، `consulting-service` با **Java 24 / Spring Boot 4.1.0** روی پورت `8082` ایجاد شده است، در حالی که اسناد `analysis/` موتور CAT/IRT و پایپلاین LLM/LangGraph را به زبان **Python/FastAPI** طراحی کرده‌اند.
- **گزینه‌های موجود:**
  1. **گزینه A — پیاده‌سازی یکپارچه در جاوا (`consulting-service` خالص):** پیاده‌سازی فرمول‌های قطعی Rasch/EAP و کلاینت HTTP برای LLM (یا Spring AI) داخل خود `consulting-service`.
  2. **گزینه B — معماری ترکیبی جاوا + سایدکار داخلی پایتون (`psychometric-ai-worker`):** نگه داشتن `consulting-service` (جاوا) به عنوان مالک API عمومی، امنیت JWT، مدیریت پرونده، پرداخت و دیتابیس؛ و افزودن یک سرویس داخلی پایتون (بدون دسترسی عمومی از اینترنت، صرفاً پشت `consulting-service`) برای محاسبات آماری پیشرفته (`catsim`/`scipy`/`numpy`) و ارکستراسیون LLM/LangGraph.
  3. **گزینه C — حذف جاوا از `consulting-service` و بازنویسی کامل به پایتون FastAPI.**
- **مزایا و معایب هر گزینه:**
  - *گزینه A:* سادگی عملیات (فقط یک سرویس جاوا، یک CI، یک بیلد Maven، تاخیر صفر شبکه برای گام‌های CAT `<50ms`)؛ عیب: نبود کتابخانه‌های استاندارد IRT/کالیبراسیون آماری (`mirt`/`catsim`/`scipy`) و اکوسیستم سریع LLM/LangGraph در جاوا.
  - *گزینه B:* بهترین هر دو دنیا (حفظ یکپارچگی Spring Cloud/Security/Liquibase در جاوا + استفاده از پایتون برای کالیبراسیون آماری و LLM در فازهای بعدی)؛ عیب: پیچیدگی عملیاتی بیشتر (دو زبان، یک کانتینر اضافه، مدیریت قرارداد داخلی بین دو سرویس).
  - *گزینه C:* تضاد با سرمایه‌گذاری انجام‌شده روی پلتفرم یکپارچه Spring Boot 4 / Eureka / Docker Compose جاوایی و ایجاد دوپارگی امنیتی.
- **پیشنهاد نهایی:** **گزینه A برای فاز MVP (موتور CAT قطعی و کلاینت REST استاندارد به LLM در جاوا)** با طراحی یک اینترفیس تمیز (`PsychometricEnginePort` و `ReportDraftGeneratorPort`) که در موج ۴ (`TASK-P3-04`) در صورت نیاز به کالیبراسیون آماری پیچیده (`scipy`/`catsim`) یا ایجنت‌های پیچیده پایتون، امکان برون‌سپاری پشت یک سرویس داخلی پایتون (**تکامل به گزینه B**) بدون تغییر قرارداد کلاینت فراهم باشد. *(تبصره: اگر تیم از قبل کد پایتون آماده و تست‌شده در مخزن دیگری دارد که قرار است به سرعت منتقل شود، گزینه B به عنوان سایدکار داخلی پشت `consulting-service` ارجح است).*
- **دلیل انتخاب:** برای ارزیابی ۲ بعدی با مدل راش/EAP و تولید پیش‌نویس متنی از طریق فراخوانی استاندارد REST مدل‌های LLM، پیاده‌سازی مستقیم در جاوا ۲۴ سریع‌ترین مسیر با کمترین سربار RAM، بدون نیاز به مدیریت دو استک در موج ۱ و ۲ است؛ ضمن اینکه اینترفیس‌بندی از قفل شدن جلوگیری می‌کند.
- **پیامدهای فنی:** نیاز به تست واحد دقیق فرمول‌های ریاضی در جاوا؛ عدم تغییر `pom.xml` و `Dockerfile` تک‌الگویی موجود؛ حفظ کل منطق کسب‌وکار و امنیت در `consulting-service`.
- **سرویس‌های تحت تأثیر:** `consulting-service`, `docker-compose.yml`.

---

### `ADR-002`: مدل Multi-Tenancy و نقش‌های سازمانی B2B2C با حفظ کامل `auth-service`
- **وضعیت:** `Proposed (نیازمند تأیید تیم در TASK-P0-01)`
- **مسئله اصلی:** `auth-service` تکمیل‌شده فقط دارای جدول `users` و نقش‌های سراسری (`ROLE_USER`, `ROLE_ADMIN`) است و مفهومی از `Tenant / Clinic / School` یا نقش در سطح سازمان ندارد، اما مدل تجاری زانگو (B2B2C) به تفکیک کلینیک‌ها، مدارس، روانشناسان، والدین و دانش‌آموزان نیاز دارد.
- **گزینه‌های موجود:**
  1. **گزینه A — نگهداری `auth-service` برای هویت + نقش‌های پایه/درشت‌دانه و نگهداری Tenant/Membership در `consulting-service`:** تمام کاربران در `auth-service` ثبت‌نام می‌کنند (هویت واحد SSO-like)؛ نقش‌های سطح کلان در صورت نیاز از طریق API ادمین موجود در `auth-service` (`POST /api/v1/auth/admin/roles` و تخصیص نقش بدون تغییر کد `auth-service`) قابل تعریف هستند، اما جدول‌های `organizations` و `organization_members` (رابطه `user_id` ↔ `org_id` + `org_role`: `CLINIC_ADMIN`, `CLINICIAN`, `SCHOOL_COUNSELOR`, `PARENT`, `STUDENT`) منحصراً در دیتابیس `consulting-service` مدیریت می‌شوند.
  2. **گزینه B — انتقال Multi-Tenancy به داخل `auth-service` و درج `org_id` در JWT.**
- **مزایا و معایب:**
  - *گزینه A:* صفر تغییر در `auth-service` (احترام کامل به وضعیت تکمیل‌شده آن)؛ پشتیبانی طبیعی از کاربری که هم‌زمان در دو کلینیک یا یک کلینیک و یک مدرسه عضو باشد؛ جلوگیری از بزرگ شدن و کهنگی سریع ادعاهای JWT هنگام تغییر عضویت سازمانی. عیب: یک Query سبک (یا کش) برای بررسی عضویت در `consulting-service` در هر درخواست سازمانی.
  - *گزینه B:* نقض اصل تکمیل‌بودن `auth-service` و درهم‌تنیدگی دامنه مشاوره با سرویس احراز هویت.
- **پیشنهاد نهایی:** **گزینه A (هویت واحد در `auth-service` + مجوزدهی سازمانی و Tenant در `consulting-service`)**.
- **دلیل انتخاب:** حفظ Boundary تمیز DDD و عدم نیاز به تغییر در `auth-service` تکمیل‌شده.
- **پیامدهای فنی:** در `consulting-service` یک `TenantAuthorizationService` (قابل استفاده در `@PreAuthorize` یا Interceptor) نوشته می‌شود که `jwt.getSubject()` و هدر/مسیر `orgId` را با `organization_members` چک می‌کند.
- **سرویس‌های تحت تأثیر:** `consulting-service`, `frontend` (انتخاب سازمان فعال در UI)، `gateway-service` (قوانین مسیر).

---

### `ADR-003`: دامنه علمی و استراتژی محصول (۲ بعد پایه CHC + مدل B2B2C با HITL در برابر ۵ بعد و B2C)
- **وضعیت:** `Proposed (نیازمند تأیید تیم و مشاور بالینی در TASK-P0-01)`
- **مسئله اصلی:** تناقض شدید در گزارش‌های `analysis/` بین سنجش ۵ بعد در ۲۰ سؤال با نمودار راداری B2C (`01`, `03`, `05`) در برابر هشدار صریح علمی و حقوقی (`02`, `06`, `08_audit_report`, `08_final_synthesis`) مبنی بر خطای استاندارد بالای ۵ بعد در آزمون کوتاه و خطرات قانونی/تقلبی B2C مستقیم.
- **گزینه‌های موجود:**
  1. **گزینه A — هم‌راستا با سند ممیزی `08_audit_report.md` و `08_final_synthesis.md`:** تمرکز فاز MVP بر مدل **B2B2C** (کلینیک و مدرسه)، تفکیک ۲ بعد بنیادی CHC در آزمون انطباقی ۲۰ دقیقه‌ای ($G_f$ استدلال سیال/منطقی و $G_v$ پردازش دیداری-فضایی) به عنوان **دستیار غربالگری سبک تفکر تحلیلی (Co-Pilot)**، الزام گیت انسانی (`SIGNED_BY_CLINICIAN`)، و نمایش بازه عملکردی به جای نمره قطعی IQ/نابغگی.
  2. **گزینه B — اجرای ۵ بعد با آزمون ۷۵ سؤالی ۴۵–۶۰ دقیقه‌ای.**
  3. **گزینه C — عرضه مستقیم B2C با ۵ بعد در ۲۰ سؤال و نمودار راداری درصدی.**
- **مزایا و معایب:** گزینه C سریع اما از نظر علمی غیرمعتبر و از نظر رگولاتوری پرریسک است. گزینه B علمی است اما خستگی کودک و زمان آزمون را بیش از حد بالا می‌برد. گزینه A توازن بهینه علم روان‌سنجی، زمان ۲۰ دقیقه‌ای و امنیت قانونی را برقرار می‌کند.
- **پیشنهاد نهایی:** **گزینه A** (و افزودن ابعاد تکمیلی فقط در ماژول‌های طولانی‌تر نظارت‌شده در فازهای بعدی).
- **دلیل انتخاب:** اعتبار علمی (`SEM` قابل قبول با ۱۰ گویه به ازای هر بعد)، محافظت در برابر شکایات نظام روانشناسی و مهار تقلب والدین.
- **پیامدهای فنی:** مدل داده `assessment_items` در `consulting-service` بر پایه دسته‌بندی CHC انعطاف‌پذیر طراحی می‌شود، اما الگوریتم پیش‌فرض MVP روی ۲ بعد قفل می‌شود؛ UI کارنامه بر پایه بازه اطمینان پیاده می‌شود.
- **سرویس‌های تحت تأثیر:** `consulting-service`, `frontend`.

---

### `ADR-004`: تفکیک قطعی موتور ریاضی از LLM و الگوی پردازش ناهمزمان گزارش (HITL)
- **وضعیت:** `Proposed`
- **مسئله اصلی:** مدل‌های LLM در محاسبات عددی دچار خطا/توهم و چاپلوسی می‌شوند، زمان پاسخ ۲ تا ۸ ثانیه‌ای دارند (مغایر با Timeout ۵ ثانیه‌ای `gateway-service`) و ارسال PII کودک به LLM خارجی ریسک قانونی و امنیتی دارد.
- **گزینه‌های موجود:**
  1. **گزینه A:** محاسبه ۱۰۰٪ قطعی $\theta$, $SE$, صدک و پرچم‌های تقلب در کد؛ اجرای تولید متن پیش‌نویس توسط LLM در یک Job ناهمزمان پس‌زمینه (با Polling/SSE)، با لایه اجباری Strip PII و قفل وضعیت `SIGNED_BY_CLINICIAN` پیش از نمایش به کاربر نهایی.
  2. **گزینه B:** فراخوانی هم‌زمان LLM در درخواست `/complete` و ارسال مستقیم کارنامه به والد.
- **پیشنهاد نهایی:** **گزینه A**.
- **پیامدهای فنی:** نیاز به جدول `clinical_reports` با ماشین وضعیت دقیق و جاب ناهمزمان (`@Async` با Executor پایدار یا صف مبتنی بر DB/Outbox در فاز اول و پیام‌رسان در مقیاس بزرگ).
- **سرویس‌های تحت تأثیر:** `consulting-service`, `frontend`, `gateway-service`.

---

### `ADR-005`: استراتژی مدیریت کلیدهای RSA، متغیرهای محیطی و یکپارچه‌سازی Docker Compose
- **وضعیت:** `Proposed`
- **مسئله اصلی:** ناسازگاری نام متغیرها (`JWT_*_PATH` vs `JWT_*_FILE`) و پوشه‌های کلید (`gateway-service/keys/` vs `auth-service/keys/`) بین `.env.example`, `README.md` و `docker-compose.yml`، و شکست تست Gateway بدون کلید.
- **پیشنهاد نهایی:** استانداردسازی متغیرهای `JWT_PRIVATE_KEY_FILE` (مسیر روی هاست برای Compose) و `JWT_PRIVATE_KEY_PATH` (مسیر داخل کانتینر، ثابت `/run/secrets/private.pem`)، نگهداری کلیدهای توسعه محلی در یک مسیر مستند واحد (یا `secrets/` gitignored)، و استفاده از تولید کلید RSA در حافظه (`KeyPairGenerator`) در تست‌های خودکار `gateway-service` و `consulting-service` به جای تکیه بر فایل روی دیسک.
- **پیامدهای فنی:** تست‌های `./mvnw test` روی هر محیط کلین و CI بدون تنظیمات دستی پاس می‌شوند.
- **سرویس‌های تحت تأثیر:** `gateway-service`, `consulting-service`, `docker-compose.yml`, `.env.example`.

---

### `ADR-006`: یکپارچگی قرارداد خطا (`ProblemDetail`), i18n و `X-Correlation-ID`
- **وضعیت:** `Proposed`
- **مسئله اصلی:** `GatewayErrorWriter` از Jackson 2 `ObjectMapper` و basename اشتباه `i18n/messages` استفاده می‌کند و `CorrelationIdFilter` پس از لایه Security اجرا می‌شود.
- **پیشنهاد نهایی:** مهاجرت `GatewayErrorWriter` به Jackson 3 `JsonMapper`، اصلاح basename به `i18n/message` (و fallback ایمن)، تبدیل استخراج/تولید `X-Correlation-ID` به یک `WebFilter` با اولویت مقدم بر Spring Security در Gateway + فیلتر `OncePerRequestFilter` با MDC در `consulting-service`، و خواندن همان ID توسط `GatewayErrorWriter` و `ConsultingExceptionHandler`.
- **پیامدهای فنی:** ردیابی دقیق End-to-End از `ApiError` فرانت‌اند تا لاگ‌های تمام سرویس‌ها.
- **سرویس‌های تحت تأثیر:** `gateway-service`, `consulting-service`, `frontend`.

---

### `ADR-007`: الگوی Database-per-Service و تفکیک PII کودکان در `consulting-service`
- **وضعیت:** `Proposed`
- **مسئله اصلی:** `consulting-service` دیتابیس ندارد و داده‌های کودکان/روانشناسی از نظر امنیتی بسیار حساس هستند.
- **گزینه‌های موجود:**
  1. **گزینه A:** دیتابیس اختصاصی PostgreSQL 16 (`zango_consulting`) با Liquibase، استفاده از `pseudonym_id` در تمام جداول آزمون/پاسخ/گزارش، و ایزوله‌سازی کامل جدول `item_answer_keys` از کوئری‌های نمایش سؤال.
  2. **گزینه B:** اشتراک‌گذاری دیتابیس `zango_auth` با جداول مشاوره.
- **پیشنهاد نهایی:** **گزینه A**.
- **دلیل انتخاب:** پایبندی به اصل Database-per-Service، جلوگیری از کوپلینگ دیتابیسی با `auth-service` تکمیل‌شده، و رعایت Data Minimization برای حریم خصوصی کودکان.
- **سرویس‌های تحت تأثیر:** `consulting-service`, `docker-compose.yml`.

---

### `ADR-008`: استراتژی تاب‌آوری، Rate Limiting و امنیت Gateway
- **وضعیت:** `Proposed`
- **مسئله اصلی:** `CircuitBreaker` در Gateway غیرفعال است و هیچ Rate Limit توزیع‌شده‌ای برای محافظت از Login و endpointهای پرهزینه AI وجود ندارد.
- **پیشنهاد نهایی:** افزودن Redis به زیرساخت برای `RequestRateLimiter` در `gateway-service` (با سیاست مجزا برای Anonymous IP و Authenticated User `sub`)، فعال‌سازی Resilience4j `CircuitBreaker` روی Routeهای `auth-service` و `consulting-service` متصل به `/fallback`، و حفظ `Retry` فقط برای عملیات idempotent (`GET`).
- **سرویس‌های تحت تأثیر:** `gateway-service`, `docker-compose.yml`.

---

### `ADR-009`: معماری یکپارچه‌سازی پرداخت بومی و حاکمیت مدل LLM در ایران
- **وضعیت:** `Proposed (نیازمند تأیید تجاری-حقوقی)`
- **مسئله اصلی:** نیاز به درگاه پرداخت ریالی (اینماد/شاپرک/درگاه واسط)، ریسک تحریم/فیلترینگ روی APIهای LLM خارجی، و الزامات حفظ حاکمیت داده در ایران.
- **پیشنهاد نهایی:** طراحی لایه Abstraction برای پرداخت (`PaymentGatewayPort`) و لایه Abstraction برای LLM (`LlmProviderPort`) در `consulting-service` با پشتیبانی پیش‌فرض از endpointهای سازگار با OpenAI API (قابل اتصال به پروکسی امن یا مدل‌های مستقر روی کلادهای داخلی مانند ابرآروان/آفرانت) و انتقال داده صرفاً مستعارسازی‌شده (`pseudonym_id`).
- **سرویس‌های تحت تأثیر:** `consulting-service`, `frontend`.

---

### `ADR-010`: استراتژی نگهداری Access Token و مکانیزم Refresh در `frontend`
- **وضعیت:** `Proposed`
- **مسئله اصلی:** فایل [constants.ts](file:///d:/Zango/frontend/src/config/constants.ts#L27) کلید `STORAGE_KEYS.AUTH_TOKEN` را تعریف کرده است که خطر ذخیره JWT در `localStorage` (آسیب‌پذیری XSS) را به همراه دارد؛ در عین حال Access Token تنها ۱۵ دقیقه اعتبار دارد و آزمون ۲۰ دقیقه طول می‌کشد.
- **گزینه‌های موجود:**
  1. **گزینه A (ترجیحی با تغییر کوچک در BFF/Gateway یا Refresh در حافظه):** نگهداری Access Token **فقط در حافظه JavaScript (In-Memory State)** (و نه `localStorage`) + نگهداری Refresh Token یا در `sessionStorage` با سیاست CSP سخت‌گیرانه (موقت برای MVP بدون تغییر Gateway) یا ایده‌آل‌تر: افزودن یک لایه سبک Cookie-Session / BFF در Gateway که Refresh Token را در `HttpOnly; Secure; SameSite=Lax` Cookie قرار دهد.
  2. **گزینه B:** ذخیره Access Token و Refresh Token در `localStorage`.
- **پیشنهاد نهایی:** **نگهداری Access Token صرفاً در حافظه (In-Memory) همراه با پیاده‌سازی Silent Refresh Queue در `api-client.ts`**؛ و در فاز استقرار تجاری، انتقال Refresh Token به `HttpOnly` Cookie در Gateway/BFF (چون `auth-service` فعلی `refreshToken` را در JSON بدنه برمی‌گرداند و طبق اصل ۵ تغییر داده نمی‌شود، گزینه مدیریت امن در حافظه + کپسوله‌سازی در Gateway بهترین راهکار بدون دست زدن به `auth-service` است).
- **پیامدهای فنی:** حذف یا عدم استفاده از `STORAGE_KEYS.AUTH_TOKEN` برای JWT در `localStorage`؛ رفرش خودکار یک‌بار در صورت رفرش صفحه (در مدل کوکی) یا نگه‌داشتن نشست در کل آزمون ۲۰ دقیقه‌ای بدون قطع شدن.
- **سرویس‌های تحت تأثیر:** `frontend` (و اختیاری `gateway-service`).
