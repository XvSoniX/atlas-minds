# اعتبارسنجی گزارش‌ها و تحلیل‌های قبلی (`02_EXISTING_REPORTS_REVIEW`)

**تاریخ بررسی:** ۵ آذر ۱۴۰۵ (۲۵ نوامبر ۲۰۲۶)  
**دامنه:** تمام فایل‌های پوشه `analysis/` (۹ سند)، گزارش `reports/frontend_infrastructure_audit.md`، و مستندات `docs/` (۷ سند) + `README.md`.

---

## ۱. مهم‌ترین یافته بنیادین اعتبارسنجی (The Core Discrepancy)

در بررسی متقابل تمام ۹ فایل پوشه `analysis/` (`01_market_intelligence.md` تا `08_final_synthesis.md`) با کدبیس واقعی موجود در `d:\Zango` یک **شکاف ساختاری بنیادین** کشف شد:

> [!WARNING]
> **تقریباً تمام ادعاهای فنی گزارش‌های `analysis/` درباره «کدبیس فعلی زانگو» به یک مخزن یا پروتوتایپ قبلی/متفاوت (احتمالاً با مسیر `assessment-project/` شامل `assessment-service/` به زبان Python/FastAPI و `assessment-frontend/` با Recharts) اشاره دارند که در مخزن فعلی `d:\Zango` وجود ندارد.**

شواهد قطعی:
1. در [analysis/04_ai_automation.md](file:///d:/Zango/analysis/04_ai_automation.md#L272) لینک مستندات با مسیر لوکال `file:///c:/Users/eternalask/Desktop/assessment-project/Zango/docs/...` ثبت شده است و به فایل‌های `EVALUATION_AND_ESTIMATION.md`, `SELECTION_AND_STOPPING.md`, `MVP_SCOPE.md` ارجاع می‌دهد که هیچ‌کدام در `d:\Zango\docs\` نیستند.
2. در [analysis/08_audit_report.md](file:///d:/Zango/analysis/08_audit_report.md#L509-L550) به فایل‌های `assessment-service/app/engine/heuristic.py` (`TASK-023`), `sample_questions.json` (۵۰ سؤال)، `docs/QUESTION_BANK.md`, `docs/API_CONTRACT.md` و `assessment-frontend/src/` (دارای `Recharts`، مسیرهای `/assessment`, `/login`, `/results`) ارجاع داده شده است؛ در حالی که در `d:\Zango`:
   - Backend از جاوا ۲۴ و Spring Boot 4.1.0 تشکیل شده و سرویس جدید به نام **`consulting-service`** (پورت ۸۰۸۲) یک اسکلت خالی جاوا است (نه FastAPI پایتون).
   - Frontend در `d:\Zango\frontend\` یک شالوده **Design-Agnostic** بدون `Recharts` و بدون هیچ صفحه دامنه (`/assessment`, `/login`, `/results`, `ReportPage.tsx`) است.

---

## ۲. جدول اعتبارسنجی مستند به مستند

### ۲.۱. مستندات فنی موجود در `docs/`، `README.md` و `reports/`

| سند | ادعای کلیدی | وضعیت | شواهد و توضیح فنی |
| :--- | :--- | :---: | :--- |
| [README.md](file:///d:/Zango/README.md#L5-L14) | «مخزن شامل ۳ سرویس Gateway, Auth, Discovery است» | `OUTDATED` | با افزوده شدن `consulting-service` (کامیت `8852dfb`) و `frontend/` (کامیت `e5878d9`) اکنون ۴ سرویس در `pom.xml` و یک اپلیکیشن فرانت‌اند در مخزن وجود دارد. |
| [README.md](file:///d:/Zango/README.md#L32-L34) و [.env.example](file:///d:/Zango/.env.example#L14-L17) | مسیر تولید و خواندن کلید خصوصی `gateway-service/keys/private.pem` و نام متغیر `JWT_PRIVATE_KEY_PATH` / `JWT_PUBLIC_KEY_PATH` | `INCORRECT` | در [docker-compose.yml](file:///d:/Zango/docker-compose.yml#L50-L116) نام متغیرها `JWT_PUBLIC_KEY_FILE` و `JWT_PRIVATE_KEY_FILE` است و مسیر پیش‌فرض کلید خصوصی `./auth-service/keys/private.pem` تنظیم شده است. |
| [docs/architecture.md](file:///d:/Zango/docs/architecture.md#L3-L34) | معماری ۳ سرویس Spring Boot با یک Route برای Auth و ۵ جدول + ۶ جدول دیتابیس | `PARTIALLY_VERIFIED` | ۶ جدول دیتابیس `auth-service` (`users`, `credentials`, `roles`, `user_roles`, `refresh_tokens`, `password_reset_tokens`) و Route مربوط به `/api/v1/auth/**` کاملاً `VERIFIED` است؛ اما تعداد سرویس‌ها و نبود `consulting-service` و `frontend` اکنون `OUTDATED` است. |
| [docs/auth-api.md](file:///d:/Zango/docs/auth-api.md) | مستندات ۱۲ Endpoint عمومی، احراز هویت‌شده و ادمین، DTOها و کدهای خطا | `VERIFIED` | با کنترلرهای `LoginController`, `RegistrationController`, `RefreshTokenController`, `PasswordController`, `RoleController` و `AuthErrorCode` در `auth-service` مطابقت کامل دارد. |
| [docs/security.md](file:///d:/Zango/docs/security.md) | RS256، Argon2id، چرخش Refresh Token، قوانین Gateway و نبود provider ایمیل | `VERIFIED` | در `JwtConfig.java`, `SecurityConfig.java` و `UnconfiguredPasswordResetNotifier.java` تأیید شد. |
| [docs/deployment.md](file:///d:/Zango/docs/deployment.md) | Dockerfile تک‌سرویسی و Compose چهار سرویس (`discovery`, `gateway`, `auth-db`, `auth`) | `PARTIALLY_VERIFIED` | برای سه سرویس پایه صحیح است، اما در `Dockerfile` (خط ۱۹) `consulting-service/pom.xml` نیز اضافه شده و `docker-compose.yml` هنوز آن را پوشش نمی‌دهد (`OUTDATED`). |
| [docs/frontend-architecture.md](file:///d:/Zango/docs/frontend-architecture.md) و [docs/frontend-skills.md](file:///d:/Zango/docs/frontend-skills.md) | معماری `src/app`, `services/api`, `styles/tokens`, ۷ اسکیل فرانت‌اند و `verify-*.mjs` | `VERIFIED` | تمام مسیرها، `ApiError`, `createAppRouter`, توکن‌های OKLCH و ۷ اسکیل `.agents/skills/` در مخزن تأیید شدند. |
| [reports/frontend_infrastructure_audit.md](file:///d:/Zango/reports/frontend_infrastructure_audit.md) | وضعیت آماده فرانت‌اند با ۱۱ یافته جزئی (تداخل `react-router-dom`، خطای Prettier در ۶ فایل، `bg-black/10` در `dialog.tsx`، مغایرت `cn` و انحراف متن Skillها) | `VERIFIED` | یافته‌های کلیدی در [frontend/package.json](file:///d:/Zango/frontend/package.json#L24-L26)، [dialog.tsx](file:///d:/Zango/frontend/src/components/ui/dialog.tsx#L2-L32) و [routes.tsx](file:///d:/Zango/frontend/src/app/routes.tsx) مستقیماً تأیید شدند. (`MISSING`: در آن گزارش یکپارچه‌سازی با Gateway CORS، جریان Refresh Token و صفحات دامنه بررسی نشده بود که خارج از اسکوپ وقت خودش بوده است). |

---

### ۲.۲. اعتبارسنجی گزارش‌های پوشه `analysis/` (`01` تا `08`)

| سند | ادعای اصلی در سند | وضعیت نسبت به ریپازیتوری واقعی | وضعیت از نظر تناقض بین‌سندی / علمی | شواهد و توضیح فنی |
| :--- | :--- | :---: | :---: | :--- |
| [01_market_intelligence.md](file:///d:/Zango/analysis/01_market_intelligence.md#L27-L33) | وجود ماژول `assessment-engine` با ۵۰ سؤال `UNCALIBRATED`، الگوریتم شبه‌راش $\eta=0.5$، نمودار راداری ۵ بعدی و ادعای «3PL MIRT» در فرانت‌اند | `INCORRECT` (در `d:\Zango` موجود نیست) | `PARTIALLY_VERIFIED` (از نظر نقد بازار) | هیچ کد CAT/Rasch، بانک ۵۰ تایی یا نمودار راداری در `d:\Zango` وجود ندارد. از نظر کسب‌وکار نیز پیشنهاد قیف بوت‌کمپ با کمیسیون ۲۰–۳۰٪ با سند `03` و `08` در تضاد مستقیم است. |
| [02_clinical_psychometrics.md](file:///d:/Zango/analysis/02_clinical_psychometrics.md#L38-L59) | وجود فایل‌های `MVP_SCOPE.md`, `EVALUATION_AND_ESTIMATION.md`, `sample_questions.json`، ابعاد ۵ گانه (`logical_reasoning`...) و فرمول واریانس $1/\sqrt{1+\kappa E_d}$ در کدبیس فعلی | `INCORRECT` (در `d:\Zango` موجود نیست) | `VERIFIED` (از نظر استاندارد روان‌سنجی CHC/IRT) | فایل‌های ارجاع‌داده‌شده در `d:\Zango` وجود ندارند. با این حال تحلیل علمی آن (ناممکن بودن سنجش دقیق ۵ بعد در ۱۰–۲۰ سؤال، خطای استاندارد بالا، ضرورت کالیبراسیون $N \ge 500$ و جایگزینی با ۲–۳ عامل CHC) از نظر فنی-علمی معتبر و راهنمای طراحی آینده `consulting-service` است. |
| [03_product_strategy.md](file:///d:/Zango/analysis/03_product_strategy.md#L14-L16) | وجود موتور FastAPI بی‌حالت `app/engine/estimator.py` و `ReportPage.tsx` در `assessment-frontend`؛ و ادعای مدل «3PL Rasch/MIRT با Fisher Info» | `INCORRECT` | `INCORRECT` (در ادعای فنی فعلی) | نه FastAPI در `d:\Zango` هست و نه `ReportPage.tsx`. حتی در مقایسه با اسناد `01` و `02` نیز ادعای وجود «3PL MIRT» نادرست بود و حفظ ۵ بعد در فاز ۱–۳ با یافته سند `02` در تعارض است. |
| [04_ai_automation.md](file:///d:/Zango/analysis/04_ai_automation.md#L52-L62) | وجود `assessment-service` پایتون (`app/engine/`)، کلاس‌های `BaselineAnswerEvaluator` و ... و قابلیت رسیدن به دقت ۹۹.۴٪ LLM و اتصال هم‌زمان چند ایجنت در حلقه زنده | `INCORRECT` | `PARTIALLY_VERIFIED` (اصل تفکیک scoring از LLM صحیح؛ ادعاهای دقیق/سرعت/کالیبراسیون AI نادرست) | نه `app/engine/` در `d:\Zango` هست و نه کد AI. ادعای کالیبراسیون IRT با LLM و حلقه بلادرنگ `<100ms` برای LLM در سند `08_audit_report.md` رد شده است. رعایت GDPR-K/COPPA و EU AI Act برای سن زیر ۱۸ سال معتبر و ضروری است. |
| [05_business_financial_model.md](file:///d:/Zango/analysis/05_business_financial_model.md#L135-L210) | مدل مالی بر پایه ۵ بعد موجود، هزینه‌های سربار ۳۵–۷۰ میلیون تومانی، نرخ‌های ارز متناقض و قابلیت «مصاحبه ویدیویی AI» | `INCORRECT` (در بخش کدبیس و ارقام مالی) | `INCORRECT` (نقدشده و مردود در `08_audit_report.md`) | علاوه‌بر نبود موتور فعلی در `d:\Zango`، محاسبات مالی دارای تناقض نرخ ارز (۸ تا ۹۰ هزار تومان)، حذف CAC در EBITDA و تناقض با ممنوعیت ویدیو/صوت کودک در سند `04` است. |
| [06_iran_market.md](file:///d:/Zango/analysis/06_iran_market.md#L16-L46) | تحلیل قوانین ایران (سازمان نظام روانشناسی، اینماد، شاپرک، مجوز رشد آموزش‌وپرورش، TTS فارسی برای ۸–۱۲ سال، فیلتر کلمات پزشکی) | `UNVERIFIED` (از نظر حقوقی نیازمند مشاوره وکیل؛ در کد پیاده نشده) | `PARTIALLY_VERIFIED` | وجود ریسک نظام روانشناسی، اینماد/شاپرک و نیاز به درگاه بومی + TTS فارسی معتبر است؛ اما رویکرد «دور زدن لفظی قانون» در `08_audit_report.md` (بند ۲.۷.۱) خطرناک و رد شده، و تعرفه‌های اعلامی آن با سند `05` تناقض دارد. |
| [07_expert_interview.md](file:///d:/Zango/analysis/07_expert_interview.md#L51-L63) | ادعای داشتن مدل «3PL Rasch & MIRT»، مسیرهای فرانت‌اند `/admin/eval-estimation` و `ReportPage.tsx` در ارائه به مدیر کلینیک | `INCORRECT` (در `d:\Zango` موجود نیست) | `PARTIALLY_VERIFIED` | مسیرهای فرانت‌اند و موتور ذکرشده در `d:\Zango` نیستند و ادعای 3PL MIRT در جلسه متخصص ریسک اعتبار دارد؛ اما ساختار سوالات بالینی و مسیرهای pivot آن بسیار ارزشمند است. |
| [08_audit_report.md](file:///d:/Zango/analysis/08_audit_report.md#L509-L550) | گزارش ممیزی تناقضات `01`–`07`، ارجاع به `Zango/` (Eureka, Gateway 8080, Auth) در کنار `assessment-service/` (FastAPI 8082) و `assessment-frontend/` | `PARTIALLY_VERIFIED` | `VERIFIED` (نقد علمی، مالی و رگولاتوری آن دقیق است) | بخش مربوط به زیرساخت `Zango/` (Eureka، Gateway 8080، Auth، Docker Compose، مصرف RAM بالا) `VERIFIED` است؛ اما بخش‌های مربوط به `assessment-service/` FastAPI پورت ۸۰۸۲، `heuristic.py`, `sample_questions.json` و `assessment-frontend/` (`Recharts`) با وضعیت کنونی `d:\Zango` هم‌خوانی ندارد (`OUTDATED` / مربوط به مخزن پروتوتایپ قبلی؛ اکنون در `d:\Zango` سرویس پورت ۸۰۸۲ همان `consulting-service` جاواست). |
| [08_final_synthesis.md](file:///d:/Zango/analysis/08_final_synthesis.md#L119-L135) | ادعای وجود «کدبیس فعلی با ۵ بعد شناختی» و «بانک ۵۰ سؤالی» و «محاسبات قطعی در کدهای پایتون» و نقشه راه اجرای پایلوت از آذر ۱۴۰۵ | `INCORRECT` (در مورد وضعیت فعلی کدبیس) | `PARTIALLY_VERIFIED` (از نظر استراتژی محصول B2B2C و HITL) | در `d:\Zango` هنوز هیچ کد پایتون، ۵ بعد یا ۵۰ سؤال پیاده نشده است؛ تنها پوسته احراز هویت/دروازه، شالوده فرانت‌اند و اسکلت خالی `consulting-service` آماده است. بنابراین زمان‌بندی شروع پایلوت کلینیکی از ۱ ماه بعد (فصل زمستان ۱۴۰۵) بدون ساخت `consulting-service` و UI غیرواقع‌بینانه است. |

---

## ۳. موارد مهمِ بررسی‌نشده در تحلیل‌های قبلی (`MISSING`)

موارد فنی زیر در هیچ‌یک از گزارش‌های `analysis/` و `reports/` به عنوان شکاف واقعی پروژه کنونی `d:\Zango` بررسی نشده‌اند:

1. **تضاد فناوری سرویس ۸۰۸۲ (`consulting-service` جاوا در برابر `assessment-service` پایتون):** تمام اسناد `analysis/` فرض کرده‌اند هسته ارزیابی روی پایتون/FastAPI (پورت ۸۰۸۲) است، در حالی که کامیت `8852dfb` سرویس `consulting-service` را با **Java 24 / Spring Boot 4.1.0** روی همین پورت `8082` راه‌اندازی کرده است. هیچ تصمیمی درباره معماری جاوا vs سایدکار پایتون برای موتور IRT و AI وجود ندارد.
2. **نواقص اجرایی `gateway-service`:** باگ نام فایل i18n (`messages` vs `message`)، تولید `UUID` تصادفی در `GatewayErrorWriter` به جای انتشار `X-Correlation-ID`، غیرفعال بودن `CircuitBreaker` و بلااستفاده ماندن `FallbackController`، نبود کلید عمومی برای تست کانتکست، و نقص هدرهای CORS (`Accept-Language`, `X-Correlation-ID`).
3. **ناامنی کامل `consulting-service` فعلی:** وجود `.anyRequest().permitAll()` و نبود `oauth2-resource-server` در `consulting-service` و نبود Route آن در Gateway.
4. **مدل چندمستاجری (Multi-Tenancy) و نقش‌های سازمانی B2B2C:** `auth-service` تکمیل‌شده تنها دارای نقش‌های `ROLE_USER` و `ROLE_ADMIN` است و هیچ مدل `Organization / Clinic / School` یا نگاشت Parent-Child ندارد؛ چگونگی اتصال این نیازهای B2B2C بدون بازنویسی `auth-service` بررسی نشده است.
5. **عدم وجود زیرساخت دیتابیس و مهاجرت برای `consulting-service`:** چگونگی جداسازی PII کودکان از داده‌های شناختی (توصیه Zero-Knowledge در سند `02`) در معماری PostgreSQL کنونی دیده نشده است.
6. **وضعیت `UnconfiguredPasswordResetNotifier` و `PasswordResetRateLimiter` درون‌حافظه‌ای در `auth-service`:** در اسناد فنی `docs/` به آن اشاره شده اما در پلن اجرایی محصول برای مقیاس‌پذیری افقی (Multi-instance) و ارسال واقعی ایمیل/پیامک در ایران لحاظ نشده است.
7. **نحوه نگهداری توکن در Frontend:** در `frontend/src/config/constants.ts` کلید `STORAGE_KEYS.AUTH_TOKEN` تعریف شده که نشان‌دهنده گرایش احتمالی به ذخیره JWT در Web Storage است و تحلیل ریسک XSS/Refresh Flow برای کاربران زیر ۱۸ سال انجام نشده است.
8. **ناهمخوانی `.env.example`, `README.md` و `docker-compose.yml` در مسیر و نام متغیر کلیدهای RSA.**
