"""Age-appropriate activities with explicit constraints and traceable selection."""

from dataclasses import dataclass
from math import isfinite

VERSION = "family-activities-1.0.0"


@dataclass(frozen=True)
class Activity:
    code: str
    title: str
    min_age: int
    max_age: int
    dimension: str
    interest: str
    minutes: int
    materials: tuple[str, ...]
    goal: str
    instructions: str
    example: str
    question: str
    observe: str
    easier: str
    harder: str
    safety: str


ACTIVITIES = (
    Activity("pattern", "کارآگاه الگو", 8, 15, "logical_reasoning", "game", 10, (), "دیدن و توضیح یک قاعده", "با صدا یا حرکت یک الگو بسازید؛ نوبتی آن را ادامه دهید و قانون دیگری امتحان کنید.", "دو دست‌زدن و یک ضربه آرام را تکرار کنید.", "از کجا فهمیدی حرکت بعدی چیست؟", "به توضیح و علاقه توجه کنید، نه سرعت پاسخ.", "الگو را به دو حرکت کاهش دهید.", "از دو قانون پشت‌سرهم استفاده کنید.", "حرکت‌ها آرام و با رضایت کودک باشند."),
    Activity("instructions", "راهنمای قدم‌به‌قدم", 8, 15, "algorithmic_thinking", "coding", 15, (), "تمرین ترتیب و اصلاح دستورها", "برای رسیدن به یک جای امن خانه دستورهای کوتاه بدهید؛ نقش‌ها را عوض و دستورها را اصلاح کنید.", "دو قدم جلو، یک قدم به راست، توقف.", "کدام دستور نیاز به تغییر داشت؟", "ببینید چگونه ترتیب را تغییر می‌دهد.", "از دو دستور شروع کنید.", "یک مانع بی‌خطر و یک شرط اضافه کنید.", "مسیر بدون پله، مانع خطرناک و دویدن باشد."),
    Activity("solutions", "چند راه برای یک چالش", 8, 15, "problem_solving", "science", 10, (), "بررسی راه‌حل‌های گوناگون", "یک مسئله روزمره انتخاب کنید؛ هر نفر راهی پیشنهاد دهد و درباره مزایا صحبت کنید.", "اگر جای کتاب‌ها کم باشد چطور می‌توان آنها را مرتب کرد؟", "کدام راه را دوست داری امتحان کنیم؟", "برای ایده‌ها نمره نگذارید.", "بین دو راه انتخاب کنید.", "برای هر راه یک محدودیت پیدا کنید.", "راهکارهای خطرناک یا نیازمند جابه‌جایی سنگین را اجرا نکنید."),
    Activity("shapes", "شکل از زاویه دیگر", 8, 15, "spatial_reasoning", "art", 10, (), "تجربه شکل و جهت", "یک شیء سبک را از چند جهت ببینید؛ درباره تفاوت نماها صحبت کنید.", "یک جعبه سبک را از بالا و کنار مشاهده کنید.", "از این طرف چه چیزی عوض شد؟", "به جزئیاتی که انتخاب می‌کند گوش دهید.", "فقط دو جهت را مقایسه کنید.", "پیش از چرخاندن، نمای بعدی را حدس بزنید.", "از اشیای سبک و بدون لبه تیز استفاده کنید."),
    Activity("groups", "دسته‌بندی تازه", 8, 15, "computational_thinking", "data", 10, (), "ساخت و تغییر معیار دسته‌بندی", "چند شیء سبک را به روش دلخواه دسته‌بندی کنید و یک روش دیگر بسازید.", "جوراب‌ها را ابتدا بر اساس رنگ و بعد اندازه دسته‌بندی کنید.", "چرا این دو را کنار هم گذاشتی؟", "به انتخاب معیار توجه کنید، نه یک جواب درست.", "دو دسته ساده بسازید.", "دو معیار را هم‌زمان به کار ببرید.", "اشیای کوچک خطرناک یا شکستنی را کنار بگذارید."),
    Activity("teen-data", "پروژه داده کوچک", 16, 18, "logical_reasoning", "data", 20, (), "پرسیدن و بررسی یک پرسش با داده", "یک پرسش بی‌خطر انتخاب کنید؛ با داده ساختگی جدولی ذهنی بسازید و محدودیت آن را بگویید.", "سه عدد فرضی از زمان مطالعه را با هم مقایسه کنید.", "چه اطلاعاتی برای پاسخ بهتر کم است؟", "به پرسش‌ها و انتخاب خود نوجوان توجه کنید.", "فقط دو مقدار فرضی را مقایسه کنید.", "دو توضیح متفاوت برای الگوی مشاهده‌شده بنویسید.", "اطلاعات شخصی دیگران را جمع‌آوری یا منتشر نکنید."),
    Activity("teen-design", "بازطراحی یک خدمت", 16, 18, "problem_solving", "design", 20, (), "شناخت مسئله و آزمودن راه‌حل", "یک مشکل ساده در یک خدمت فرضی انتخاب کنید؛ دو راه پیشنهاد و با هم مقایسه کنید.", "چطور می‌توان یافتن کتاب در یک کتابخانه فرضی را ساده‌تر کرد؟", "کدام فرض را باید اول بررسی کنیم؟", "اجازه دهید نوجوان موضوع و میزان همراهی را انتخاب کند.", "فقط یک مشکل را شرح دهید.", "برای دو کاربر فرضی راه‌حل‌ها را مقایسه کنید.", "بدون رضایت افراد اطلاعات واقعی آنها را ثبت نکنید."),
    Activity("teen-algorithm", "طرح یک ابزار دیجیتال", 16, 18, "algorithmic_thinking", "coding", 20, (), "تبدیل مسئله به مراحل روشن", "برای یک ابزار فرضی ورودی، مراحل و خروجی را مشخص کنید؛ یک نمونه ذهنی را اجرا کنید.", "ابزاری که فهرستی از کارها را بر اساس زمان مرتب می‌کند.", "اگر ورودی خالی بود چه اتفاقی می‌افتد؟", "به شیوه اصلاح ایده، بدون قضاوت، توجه کنید.", "فقط سه مرحله اصلی را بگویید.", "یک حالت خطا و راه مدیریت آن اضافه کنید.", "به نرم‌افزار یا حساب واقعی نیازی نیست."),
    Activity("teen-space", "طرح رابط و چیدمان", 16, 18, "spatial_reasoning", "art", 15, (), "بررسی چیدمان و دسترس‌پذیری", "جای اجزای یک صفحه فرضی را توصیف کنید و چیدمان دیگری پیشنهاد دهید.", "جای دکمه جست‌وجو را در صفحه کتابخانه فرضی مشخص کنید.", "کاربر چطور دکمه را پیدا می‌کند؟", "درباره دلیل انتخاب‌ها گفت‌وگو کنید.", "فقط دو جزء صفحه را مشخص کنید.", "برای صفحه کوچک‌تر چیدمان دیگری پیشنهاد دهید.", "تصویر و داده شخصی افراد را استفاده نکنید."),
    Activity("teen-breakdown", "شکستن پروژه به بخش‌ها", 16, 18, "computational_thinking", "science", 15, (), "تفکیک بخش‌های یک پروژه", "یک پروژه دلخواه را به بخش‌های کوچک تقسیم و ترتیب انجام آنها را بررسی کنید.", "برای ساخت یک خبرنامه فرضی، انتخاب موضوع، تولید و بازبینی را جدا کنید.", "کدام بخش را می‌شود کوچک‌تر کرد؟", "به اولویت‌هایی که نوجوان انتخاب می‌کند توجه کنید.", "فقط دو بخش تعیین کنید.", "وابستگی میان بخش‌ها را مشخص کنید.", "پروژه نباید به انتشار اطلاعات شخصی نیاز داشته باشد."),
)


def recommend_activities(overview, quality, age, interests=(), practice_dimensions=(), max_minutes=None, available_materials=None, calibrated=False, allow_unverified_scores=False):
    if age is None or not 8 <= age <= 18:
        return []
    if quality != "INTERPRETABLE":
        interests = ()
        practice_dimensions = ()
    usable = {item.dimension_code: item for item in overview if quality == "INTERPRETABLE" and (calibrated or allow_unverified_scores)
              and item.evidence_count >= 3 and isfinite(item.uncertainty) and 0 <= item.uncertainty <= 0.75
              and isfinite(item.ability_score)}
    ranked = []
    for index, activity in enumerate(ACTIVITIES):
        if not activity.min_age <= age <= activity.max_age or (max_minutes is not None and activity.minutes > max_minutes):
            continue
        if available_materials is not None and not set(activity.materials).issubset(available_materials):
            continue
        reasons = []
        if activity.dimension in usable:
            item = usable[activity.dimension]
            reasons.append(f"مرتبط با {item.dimension_name}؛ {item.evidence_count} شاهد، خطای مدل {item.uncertainty:.2f}")
        if activity.interest in interests:
            reasons.append("هم‌راستا با علاقه ثبت‌شده")
        if activity.dimension in practice_dimensions:
            reasons.append("متناسب با هدف تمرین انتخاب‌شده")
        practice_priority = 1 if activity.dimension in usable and usable[activity.dimension].ability_score < -0.5 else 0
        ranked.append((-(len(reasons) + practice_priority), index, {
            "code": activity.code, "title": activity.title, "dimension": activity.dimension,
            "goal": activity.goal, "minutes": activity.minutes, "difficulty": "قابل تنظیم",
            "materials": list(activity.materials), "materials_description": "بدون ابزار ویژه؛ استفاده از وسایل سبک موجود اختیاری است.",
            "instructions": activity.instructions, "example": activity.example, "question": activity.question,
            "observe": activity.observe, "easier": activity.easier, "harder": activity.harder,
            "safety": activity.safety, "reason": "؛ ".join(reasons) if reasons else "انتخاب عمومی متناسب با سن، نه نتیجه‌گیری از نمره.",
            "personalized": bool(reasons), "confidence": "تناسب نیازمند بازخورد خانواده است؛ میزان اطمینان آماری محاسبه نشده است.",
        }))
    return [item for _, _, item in sorted(ranked)]
