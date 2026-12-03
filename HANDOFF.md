# Zango — راهنمای تحویل به ایجنت جدید

این فایل خلاصه‌ی وضعیت فعلی، معماری، منطق کسب‌وکار و کارهای باقی‌مانده است تا یک ایجنت جدید بتواند بدون خواندن کل تاریخچه ادامه دهد. جزئیات تاریخی و شواهد مهاجرت در `AGENT-README.md` است.

## ۱. خلاصه‌ی پروژه

- بک‌اند جاوایی که قبلاً پنج میکروسرویس جدا بود، به یک **ماژولار مونولیت** تبدیل شده است: `modular-monolith/`.
- سرویس Assessment همچنان **پایتون (FastAPI)** است: `assessment-service/`.
- فرانت‌اند React/Vite در `frontend/` و پروکسی Nginx در `modular-monolith/infrastructure/dev-nginx-entrypoint.sh`.
- کل استک توسعه‌ای با `docker-compose.yml` بالا می‌آید. این Compose **فقط لوکال** است و به دیتابیس/کانتینر تولیدی دست نمی‌زند.
- شاخه‌ی فعال: `business-new-features`.

## ۲. اجرا و پورت‌ها

```sh
docker compose up -d --build
```

- اپ: `https://localhost:18443` (گواهی خودکششی؛ هشدار مرورگر عادی است)
- HTTP: `http://localhost:18080` → ریدایرکت به HTTPS
- Swagger جاوـا: `https://localhost:18443/swagger-ui/index.html`
- Swagger پایتون: `https://localhost:18443/assessment-docs` و OpenAPI: `https://localhost:18443/openapi.json`
- پورت‌های داخلی: `modular-monolith:8090`، `assessment:8000`، `frontend:3000`, `nginx` فقط روی loopback (18080/18443) باز است.

### روتینگ Nginx (منبع حقیقت)

| مسیر | مقصد |
| --- | --- |
| `/api/v1/(auth\|users\|admin\|consulting)/**` | `modular-monolith` |
| `/api/v1/assessments/**` | `assessment` |
| `/api/v1/internal/simulations/selection-trace` | `assessment` |
| بقیه‌ی `/api/**` | `404` |
| بقیه | `frontend` |

## ۳. ماژول‌های بک‌اند جاوـا

زیر `modular-monolith/src/main/java/ir/atlasminds/monolith/modules/`:

- `auth` — حساب، نقش، تأیید هویت، سازمان‌ها (مدرسه/کلینیک)، مشاور، دانش‌آموز/والد، تیکت پشتیبانی.
- `user` — ماژول کاربر (فازهای قبلی).
- `admin` — انتساب نقش و مدیریت.
- `consulting` — پروفایل کاری مشاور و پروجکشن سازمان.
- `platform` — اینترفیس‌های بین‌ماژولی (`BusinessOrganizationAccess`, `AssessmentReviewClient` و ...).

مهاجرت‌های Liquibase جاوـا در `modular-monolith/src/main/resources/db/changelog/` و `consulting-db/changelog/` هستند.

## ۴. منطق کسب‌وکار

پنج نقش: **ادمین، مدیر مدرسه، مدیر کلینیک، مشاور، والد**. دانش‌آموز حساب مستقل ندارد.

- ثبت‌نام آزاد است؛ انتخاب نقش به‌تنهایی دسترسی نمی‌دهد. هر نقش درخواست و وضعیت مستقل دارد (`DRAFT/PENDING/CHANGES_REQUESTED/APPROVED/REJECTED`).
- تأیید موبایل با OTP؛ در محیط توسعه کد ثابت `12345` فعال است (`ATLASMINDS_AUTH_OTP_DEVELOPMENT_*`).
- مدیر مدرسه → ثبت مدرسه → تأیید ادمین → «مدارس من» → پنل مدیریت مدرسه (ثبت دانش‌آموز با کد ملی + موبایل والد).
- مدیر کلینیک → ثبت کلینیک (مجوز/نشانی/تلفن) → تأیید ادمین → پنل کلینیک.
- **جریان مشاور: مشاور ثبت‌نام می‌کند، کلینیک تأییدشده را معرفی می‌کند (POST `auth/role-applications/{id}/clinic-request`)، و مدیر کلینیک درخواست را تأیید/رد می‌کند (POST `auth/clinics/{clinicId}/counselors/{id}/decision`).** بدون عضویت فعال، مشاور به بررسی سؤال و کارنامه دسترسی ندارد.
- والد → افزودن فرزند با کد ملی + تاریخ تولد **شمسی** → تطبیق با رکورد مدرسه → حداکثر دو والد متصل.
- انتقال مدرسه: والد درخواست می‌دهد → مدیر مدرسه‌ی مبدأ → تأیید مدرسه‌ی مقصد. آزمون‌های قبلی نام مدرسه‌ی زمان آزمون را نگه می‌دارند.
- آزمون/کارنامه/پرداخت: قیمت و کد تخفیف درصدیِ مدرسه‌ای با انقضا توسط ادمین؛ هر دانش‌آموز هر کد را یک‌بار؛ پرداخت آزمایشی؛ آزمون بعد از پرداخت موفق فعال می‌شود.

## ۵. کارهایی که در این نشست انجام شد

1. **آزمایشگاه انتخاب سؤال (۵۰۰/۴۰۰ خطا):** ریشه‌ی مشکل stale بودن باندل فرانت بود؛ نسخه‌ی سروشده بدنه‌ی قدیمی (`seed` رشته + `age_band`/`max_items`) می‌فرستاد، ولی `assessment-service` بدنه‌ی جدید (`seed: int`, `student_age`, `max_questions`) می‌خواهد. فرانت با `npm run build` (Node 22) ریبیلد شد و اکنون بدنه‌ی درست را می‌فرستد.
2. **`/admin/questions` بالا نمی‌آمد:** همان stale باندل + اختلاف نسخه؛ باندل بازسازی‌شده `dimensionLabel` و مدل جدید را دارد. عملاً با ریبیلد فرانت رفع می‌شود.
3. **پشتیبانی:** دکمه‌ی متنی داخل صفحه حذف شد و به یک **آیکون کوچک** در نوار بالای پروفایل تبدیل شد که **مودال** باز می‌کند (`frontend/src/features/profile/profile-view.tsx`, `frontend/src/styles/profile.css`).

## ۶. نکته‌ی مهم برای ایجنت جدید

اکثر باگ‌هایی که کاربر گزارش می‌کند در سورس **اصلاح‌شده‌اند** ولی کانتینر فرانت قدیمی سرو می‌شود. Dockerfile فرانت داخل کانتینر `npm run build` می‌زند، پس حتماً بعد از تغییر:

```sh
# فقط فرانت
docker compose build frontend && docker compose up -d frontend

# فقط بک‌اند جاوـا
docker compose build modular-monolith && docker compose up -d modular-monolith

# همه
docker compose up -d --build
```

## ۷. کارهای باقی‌مانده / نامطمئن

- اگر حساب ادمین نقش `ROLE_ADMIN` ندارد، `/admin/**` صفحه‌ی Forbidden نشان می‌دهد. نقش‌های سیستم در `007-seed-system-roles.yaml` و `008-role-onboarding.yaml` تعریف شده‌اند؛ انتساب نقش ادمین در محیط لوکال نیاز به تأیید/گرفتن نقش دارد.
- `GET /api/v1/auth/organization-applications` وقتی مونولیت هنوز healthy نشده باشد 502 می‌دهد؛ بعد از بالا آمدن کامل تست شود.
- تعریف کامل پنل پشتیبانی (نمایش/پاسخ) بین کاربر و ادمین باید end-to-end تست شود.
- تست‌های واقعی با `docker compose` هنوز توسط این نشست اجرا نشده‌اند (فقط بیلد فرانت و `tsc`).

## ۸. تست

```sh
./mvnw test                       # بک‌اند جاوـا
cd assessment-service && python -m pytest -q
cd frontend && npm test && npm run build   # نیاز به Node 22
```
