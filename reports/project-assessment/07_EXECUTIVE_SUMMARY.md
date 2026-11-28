# خلاصه مدیریتی ارزیابی فنی و نقشه راه پروژه Zango (`07_EXECUTIVE_SUMMARY`)

**تاریخ:** ۵ آذر ۱۴۰۵ (۲۵ نوامبر ۲۰۲۶)  
**وضعیت پروژه در یک جمله:** شالوده زیرساختی پلتفرم (احراز هویت، دروازه API، کشف سرویس و اسکلت فرانت‌اند) با کیفیت فنی بالا ساخته شده است، اما **هسته اصلی کسب‌وکار (`consulting-service` و تمام صفحات محصول در `frontend`) هنوز در حد اسکلت اولیه است و تحلیل‌های پوشه `analysis/` به یک کدبیس متفاوت/فرضی اشاره دارند.**

---

## ۱. تصویر واقعی پروژه در برابر تصور مستندات قبلی

در بررسی جامع و کاملاً Read-Only مخزن `d:\Zango`، سه واقعیت کلیدی احراز شد:

1. **وضعیت سرویس‌های فعلی:**
   - **`auth-service` (تکمیل‌شده):** به عنوان سرویس احراز هویت و مدیریت نقش‌های پایه (`ROLE_USER`, `ROLE_ADMIN`) با PostgreSQL 16، Liquibase، Argon2id و RS256 JWT در مخزن موجود و عملیاتی است. مطابق اصل مأموریت، هیچ تسکی برای بازنویسی یا پیاده‌سازی مجدد آن تعریف نشده است.
   - **`discovery-service` (آماده/پایه):** سرویس رجیستری Eureka روی پورت `8761` فعال است.
   - **`gateway-service` (پیاده‌سازی‌شده با چند باگ مسدودکننده):** دروازه واکنشی WebFlux روی پورت `8080` آماده است، اما دارای باگ نام فایل i18n (`i18n/messages` در برابر `message.properties`)، استفاده از Jackson 2 `ObjectMapper` در محیط Boot 4.1.0، نقص `CorrelationId` در خطاها، غیرفعال بودن `CircuitBreaker` و نبود Route برای `consulting-service` است؛ همچنین تست آن به دلیل نبود فایل `public.pem` شکست می‌خورد.
   - **`consulting-service` (اسکلت خالی جاوا):** به تازگی در کامیت `8852dfb` با Java 24 / Spring Boot 4.1.0 ایجاد شده و فقط ۲ کلاس اسکلت دارد؛ هنوز بدون دیتابیس، بدون کنترلر/سرویس و با امنیت `.anyRequest().permitAll()` کاملاً باز است.
   - **`frontend` (شالوده آماده، بدون صفحات دامنه):** با React 19، Vite 8، TypeScript 6، Tailwind v4، Shadcn/Radix، کلاینت Axios منطبق با RFC 7807 و توکن‌های طراحی بی‌طرف آماده شده، اما `src/features/` کاملاً خالی است و هنوز هیچ صفحه ورود، آزمون یا پنل کلینیک ندارد.

2. **شکاف بنیادین در گزارش‌های `analysis/` (`01` تا `08`):**
   - تمام ۹ سند پوشه `analysis/` (حتی `08_audit_report.md` و `08_final_synthesis.md`) درباره کدبیسی با نام‌های `assessment-service/` (FastAPI پایتون، `heuristic.py`، ۵۰ سؤال `UNCALIBRATED`) و `assessment-frontend/` (`ReportPage.tsx`, `Recharts`) صحبت کرده‌اند که **در مخزن فعلی `d:\Zango` وجود ندارند**.
   - با این حال، یافته‌های علمی، اقتصادی و رگولاتوری `08_audit_report.md` و `08_final_synthesis.md` (اجتناب از ادعاهای تشخیصی/IQ، مدل B2B2C کلینیک/مدرسه، تفکیک قطعی نمره‌دهی از LLM و دروازه تایید روانشناس HITL) برای طراحی سرویس جدید `consulting-service` کاملاً ارزشمند و قابل اتکا هستند.

---

## ۲. بحرانی‌ترین ریسک‌ها و شکاف‌های فوری (Top Blockers)

| اولویت | عنوان مشکل / نیاز | تأثیر در صورت برطرف نکردن |
| :---: | :--- | :--- |
| **P0** | نبود تصمیم معماری درباره زبان موتور CAT/AI (`consulting-service` جاوا vs سایدکار پایتون) و مدل Multi-Tenancy | توقف یا دوباره‌کاری در توسعه هسته محصول |
| **P0** | باز بودن کامل امنیت `consulting-service` (`.anyRequest().permitAll()`) و نبود Route آن در Gateway | دسترسی غیرمجاز به داده‌های حساس و قطع ارتباط کلاینت |
| **P0** | باگ i18n (`messages` vs `message`) و Jackson 2 در `GatewayErrorWriter` | کرش پاسخ خطاهای Gateway در زمان اجرا |
| **P0** | ناهماهنگی مسیر و نام متغیر کلیدهای RSA در Compose/`.env.example` و شکست تست Gateway | ناتوانی در اجرای کانتینر و تست خودکار مخزن |
| **P1** | نبود دیتابیس و تفکیک PII کودکان، موتور CAT قطعی (۲ بعد CHC)، پایپلاین ناهمزمان LLM + گیت HITL | نبود محصول قابل ارائه و نقض حریم خصوصی/رگولاتوری کودک |
| **P1** | نبود صفحات کاربری آزمون، پنل روانشناس و جریان Refresh Token در Frontend | عدم امکان اجرای پایلوت ۵۰ نفره با کلینیک همکار |

---

## ۳. نقشه راه و مسیر پیشنهادی اجرا (خلاصه ۲۹ تسک)

برای رساندن پروژه از وضعیت اسکلت فعلی به یک محصول پایلوت‌پذیر و سپس تجاری، نقشه راه در **۴ سطح اولویت** و **۵ موج اجرایی** تدوین شده است:

- **موج ۰ (`P0`: ۸ تسک — `TASK-P0-01` تا `TASK-P0-08`):**
  تصویب ۳ ADR مبنایی (استک جاوا/پایتون، Multi-Tenancy با `auth-service` تکمیل‌شده، دامنه ۲ بعد CHC + B2B2C)، رفع باگ‌های Gateway و کلیدهای RSA، ایمن‌سازی JWT در `consulting-service`، اتصال Postgres/Liquibase و راه‌اندازی CI پایه.
- **موج ۱ (`P1`: ۶ تسک — `P1-01..04, P1-06, P1-09`):**
  طراحی Schema با تفکیک PII، مدیریت سازمان و رضایت والدین، پیاده‌سازی موتور CAT قطعی، API چرخه آزمون با `Idempotency-Key`، لایه احراز هویت و Refresh در Frontend، و Rate Limiting توزیع‌شده با Redis در Gateway.
- **موج ۲ (`P1`: ۴ تسک — `P1-05, P1-07, P1-08, P1-10` — تحویل MVP):**
  پایپلاین ناهمزمان تولید پیش‌نویس LLM بدون PII و گیت امضای روانشناس (`SIGNED_BY_CLINICIAN`)، رابط آزمون انطباقی، پنل بالینی Co-Pilot و کارنامه باند اطمینان، به همراه تست‌های E2E بین‌سرویسی.
- **موج ۳ (`P2`: ۷ تسک — `TASK-P2-01` تا `TASK-P2-07`):**
  فعال‌سازی Circuit Breaker، پورتال B2B2C کلینیک/مدرسه، درگاه پرداخت بومی و اعلان SMS/Email، رفع بدهی‌های فنی Frontend و تست‌های Vitest/Playwright، پشتیبانی کامل RTL و TTS صوتی کودکان، Audit Log بالینی و Observability.
- **موج ۴ (`P3`: ۴ تسک — `TASK-P3-01` تا `TASK-P3-04`):**
  B2B Headless AaaS API، تجمیع OpenAPI + Codegen، تست‌های معماری ArchUnit و ماژول کالیبراسیون طولی پس از گردآوری داده‌های پایلوت.

---

## ۴. اولین گام‌های پیشنهادی برای شروع فوری

1. **تأیید و امضای `ADR-001` (موتور جاوا در `consulting-service` برای MVP با اینترفیس قابل تفکیک به سایدکار پایتون)، `ADR-002` (Multi-Tenancy بدون تغییر `auth-service`) و `ADR-003` (۲ بعد CHC + HITL)** در جلسه فنی-بالینی تیم.
2. **اجرای موازی تسک‌های موج ۰ (`TASK-P0-02` تا `TASK-P0-08`)** جهت سبز شدن کل بیلد، تست‌ها، امنیت اولیه `consulting-service` و `docker-compose.yml`.
3. **بازبینی واقع‌بینانه تعهدات تجاری:** شروع پایلوت ۵۰ نفره با کلینیک همکار را منوط به تکمیل **موج ۲ (Exit Gate 2)** و آماده شدن بانک سؤالات پارامتریک اولیه قرار دهید تا از آسیب اعتباری جلوگیری شود.

---

## ۵. فهرست مستندات تولیدشده در این ارزیابی
- [01_CURRENT_STATE.md](file:///d:/Zango/reports/project-assessment/01_CURRENT_STATE.md) — وضعیت واقعی کدبیس، سرویس‌ها، دیتابیس، امنیت و تست‌ها
- [02_EXISTING_REPORTS_REVIEW.md](file:///d:/Zango/reports/project-assessment/02_EXISTING_REPORTS_REVIEW.md) — اعتبارسنجی ۹ سند `analysis/`, `docs/` و `reports/`
- [03_TECHNICAL_GAP_ANALYSIS.md](file:///d:/Zango/reports/project-assessment/03_TECHNICAL_GAP_ANALYSIS.md) — تحلیل ۳۹ شکاف و بدهی فنی در ۹ دسته‌بندی
- [04_FUTURE_ROADMAP.md](file:///d:/Zango/reports/project-assessment/04_FUTURE_ROADMAP.md) — نقشه راه ۲۹ تسک اولویت‌بندی‌شده (P0 تا P3)
- [05_EXECUTION_PLAN.md](file:///d:/Zango/reports/project-assessment/05_EXECUTION_PLAN.md) — برنامه اجرای ۵ موجی، موازی‌سازی، نقش‌ها و Exit Gateها
- [06_ARCHITECTURAL_DECISIONS.md](file:///d:/Zango/reports/project-assessment/06_ARCHITECTURAL_DECISIONS.md) — ۴ تصمیم قطعی موجود و ۱۰ ADR پیشنهادی
- [07_EXECUTIVE_SUMMARY.md](file:///d:/Zango/reports/project-assessment/07_EXECUTIVE_SUMMARY.md) — خلاصه مدیریتی
