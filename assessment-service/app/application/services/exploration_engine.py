"""Versioned exploratory technology pathways, not vocational predictions."""

from dataclasses import dataclass
from hashlib import sha256
from math import isfinite

VERSION = "tech-exploration-2.1.0"


@dataclass(frozen=True)
class Pathway:
    code: str
    title: str
    description: str
    dimensions: tuple[str, ...]
    interests: tuple[str, ...]
    child_example: str
    teen_example: str
    unmeasured: str


PATHWAYS = (
    Pathway("game", "طراحی بازی", "ساخت قوانین، چالش‌ها و تجربه بازی برای دیگران.", ("algorithmic_thinking", "spatial_reasoning"), ("game", "art"), "روی کاغذ یک بازی مسیری با دو قانون طراحی کنید و آن را امتحان کنید.", "یک نمونه کاغذی از بازی بسازید و از یک نفر بازخورد بگیرید.", "علاقه، خلاقیت، تجربه طراحی و همکاری سنجیده نشده‌اند."),
    Pathway("software", "توسعه نرم‌افزار", "طراحی راهکارهای دیجیتال با شکستن مسئله به گام‌های کوچک.", ("algorithmic_thinking", "computational_thinking"), ("coding",), "دستورهای مرتب‌کردن کتاب‌ها را بنویسید و با هم آزمایش کنید.", "برای یک مسئله روزمره طرح یک ابزار ساده و مراحل ساخت آن را بنویسید.", "تجربه برنامه‌نویسی، پشتکار و علاقه سنجیده نشده‌اند."),
    Pathway("data", "داده و تحلیل", "جمع‌آوری و بررسی اطلاعات برای پاسخ دادن به پرسش‌ها.", ("logical_reasoning", "computational_thinking"), ("data", "science"), "تعداد میوه‌های خانه را بشمارید و با شکل نشان دهید.", "یک پرسش ساده انتخاب و داده‌های ناشناس ساختگی را در جدول مقایسه کنید.", "مهارت آماری، تجربه کار با داده و علاقه سنجیده نشده‌اند."),
    Pathway("security", "امنیت دیجیتال", "شناخت خطرها و طراحی راه‌های ایمن برای محافظت از اطلاعات.", ("logical_reasoning", "problem_solving"), ("security",), "درباره اینکه کدام اطلاعات شخصی را نباید به غریبه داد گفت‌وگو کنید.", "برای یک حساب فرضی راه‌های محافظت از اطلاعات را بررسی کنید؛ از آزمایش روی حساب واقعی دیگران خودداری کنید.", "دانش امنیت، اخلاق حرفه‌ای و علاقه سنجیده نشده‌اند."),
    Pathway("ux", "طراحی تجربه کاربری", "بهبود تجربه افراد هنگام استفاده از ابزارها و خدمات.", ("problem_solving", "spatial_reasoning"), ("art", "design"), "صفحه یک برنامه خیالی را روی کاغذ بکشید و از خانواده بخواهید آن را امتحان کنند.", "طرح کاغذی یک خدمت ساده را بسازید و با رضایت یک نفر بازخورد بگیرید.", "همدلی، مهارت طراحی، تجربه کاربران و علاقه سنجیده نشده‌اند."),
    Pathway("database", "پایگاه داده", "سازمان‌دهی و نگهداری اطلاعات برای استفاده مطمئن و منظم.", ("computational_thinking", "logical_reasoning"), ("data",), "کتاب‌های خیالی را بر اساس نام و موضوع مرتب کنید.", "برای یک کتابخانه فرضی جدول کتاب‌ها و امانت‌ها را طراحی کنید.", "دانش پایگاه داده، دقت کاری و علاقه به این حوزه بررسی نشده‌اند."),
    Pathway("devops", "دواپس و زیرساخت", "هماهنگ‌کردن ساخت، استقرار و نگهداری سامانه‌ها.", ("algorithmic_thinking", "problem_solving"), ("coding",), "مراحل آماده‌سازی یک برنامه خیالی را به ترتیب بچینید.", "مراحل آزمودن و انتشار یک برنامه فرضی را به شکل فهرست طراحی کنید.", "تجربه زیرساخت، همکاری تیمی و علاقه به این حوزه بررسی نشده‌اند."),
    Pathway("cloud", "رایانش ابری", "برنامه‌ریزی منابع رایانشی برای اجرای خدمات دیجیتال.", ("computational_thinking", "problem_solving"), ("coding",), "برای چند کار خیالی منابع محدود را تقسیم کنید.", "برای یک سرویس فرضی درباره تقسیم منابع و پشتیبان‌گیری گفت‌وگو کنید.", "تجربه سامانه‌های ابری و علاقه به این حوزه بررسی نشده‌اند."),
    Pathway("network", "شبکه‌های رایانه‌ای", "طراحی و نگهداری راه‌های ارتباط میان دستگاه‌ها.", ("spatial_reasoning", "problem_solving"), ("security",), "راه ارتباط چند خانه خیالی را روی کاغذ رسم کنید.", "نقشه ساده شبکه یک کتابخانه فرضی را طراحی کنید.", "دانش شبکه، تجربه عملی و علاقه به این حوزه بررسی نشده‌اند."),
    Pathway("ai", "یادگیری ماشین و هوش مصنوعی", "طراحی روش‌هایی برای بررسی الگوهای داده و ساخت ابزارهای هوشمند.", ("logical_reasoning", "algorithmic_thinking"), ("data", "science"), "چند تصویر فرضی را بر اساس ویژگی‌های قابل مشاهده دسته‌بندی کنید.", "با داده ساختگی معیارهای یک دسته‌بندی ساده را طراحی و بررسی کنید.", "دانش ریاضی، تجربه برنامه‌نویسی و علاقه به این حوزه بررسی نشده‌اند."),
    Pathway("qa", "آزمون و کیفیت نرم‌افزار", "بررسی رفتار سامانه و پیدا کردن موقعیت‌هایی که به اصلاح نیاز دارند.", ("logical_reasoning", "problem_solving"), ("coding",), "برای یک بازی خیالی حالت‌های مختلف قوانین را امتحان کنید.", "برای یک فرم فرضی چند حالت معمول و حالت خطا بنویسید.", "دانش آزمون نرم‌افزار و علاقه به این حوزه بررسی نشده‌اند."),
    Pathway("mobile", "توسعه اپلیکیشن موبایل", "طراحی و ساخت تجربه‌های دیجیتال برای تلفن همراه.", ("algorithmic_thinking", "spatial_reasoning"), ("coding", "design"), "نمای یک برنامه خیالی را روی کاغذ طراحی کنید.", "جریان چند صفحه از یک برنامه مفید را ترسیم کنید.", "تجربه برنامه‌نویسی موبایل و علاقه به این حوزه بررسی نشده‌اند."),
    Pathway("embedded", "سیستم‌های نهفته و رباتیک", "ترکیب سخت‌افزار و دستورهای نرم‌افزاری برای انجام کارها.", ("spatial_reasoning", "algorithmic_thinking"), ("coding", "science"), "برای یک ربات خیالی دستور حرکت مرحله‌به‌مرحله بنویسید.", "ورودی‌ها و مراحل کار یک دستگاه خودکار فرضی را طراحی کنید.", "تجربه الکترونیک، مهارت عملی و علاقه به این حوزه بررسی نشده‌اند."),
    Pathway("digital-product", "مدیریت محصول دیجیتال", "شناخت مسئله کاربران و هماهنگی برای ساخت یک محصول.", ("computational_thinking", "problem_solving"), ("design",), "برای بهتر شدن یک وسیله آشنا ایده بگویید.", "برای یک محصول فرضی نیاز کاربران و چند راه‌حل را فهرست کنید.", "ارتباط، تجربه کار تیمی و علاقه به این حوزه بررسی نشده‌اند."),
    Pathway("accessibility", "دسترس‌پذیری دیجیتال", "بهبود استفاده افراد با نیازهای گوناگون از محصولات دیجیتال.", ("spatial_reasoning", "problem_solving"), ("design", "art"), "یک صفحه خیالی را با نوشته‌های خواناتر طراحی کنید.", "چیدمان یک صفحه فرضی را برای خوانایی و استفاده آسان بررسی کنید.", "دانش دسترس‌پذیری، تجربه کاربران و علاقه به این حوزه بررسی نشده‌اند."),
    Pathway("data-engineering", "مهندسی داده", "آماده‌سازی و جابه‌جایی منظم داده برای تحلیل و استفاده.", ("computational_thinking", "algorithmic_thinking"), ("data", "coding"), "مراحل مرتب‌کردن اطلاعات یک فهرست را بیان کنید.", "مسیر داده فرضی از جمع‌آوری تا بررسی کیفیت را ترسیم کنید.", "دانش مهندسی داده و علاقه به این حوزه بررسی نشده‌اند."),
    Pathway("visualization", "مصورسازی داده", "تبدیل داده‌ها به تصویرهایی برای توضیح و گفت‌وگو.", ("spatial_reasoning", "logical_reasoning"), ("data", "art"), "تعداد اشیای خیالی را با شکل‌های رنگی نشان دهید.", "برای یک مجموعه داده ساختگی دو نمودار متفاوت پیشنهاد دهید.", "مهارت طراحی بصری و علاقه به این حوزه بررسی نشده‌اند."),
    Pathway("frontend", "توسعه رابط کاربری", "ساخت بخش‌های دیداری و تعاملی محصولات دیجیتال.", ("spatial_reasoning", "algorithmic_thinking"), ("design", "coding"), "یک صفحه خیالی با دکمه و تصویر روی کاغذ طراحی کنید.", "برای یک خدمت فرضی مسیر حرکت میان چند صفحه را طراحی کنید.", "تجربه برنامه‌نویسی، طراحی و علاقه به این حوزه بررسی نشده‌اند."),
    Pathway("backend", "توسعه سامانه‌های پشتیبان", "طراحی منطق و پردازش اطلاعات پشت خدمات دیجیتال.", ("algorithmic_thinking", "computational_thinking"), ("coding", "data"), "مراحل ثبت یک کتاب در کتابخانه خیالی را توضیح دهید.", "ورودی، اعتبارسنجی و خروجی یک سرویس فرضی را مشخص کنید.", "دانش فنی، تجربه ساخت سامانه و علاقه بررسی نشده‌اند."),
    Pathway("privacy", "حریم خصوصی و حفاظت داده", "کمک به طراحی استفاده مسئولانه از اطلاعات در محصولات دیجیتال.", ("logical_reasoning", "problem_solving"), ("security", "data"), "مشخص کنید کدام اطلاعات را نباید با غریبه‌ها به اشتراک گذاشت.", "برای یک برنامه فرضی داده‌های ضروری و غیرضروری را مقایسه کنید.", "دانش حقوقی و فنی، قضاوت حرفه‌ای و علاقه بررسی نشده‌اند."),
    Pathway("research", "پژوهش تجربه کاربر", "شناخت نیازها و تجربه افراد برای بهبود محصولات.", ("logical_reasoning", "problem_solving"), ("design", "science"), "از اعضای خانواده بپرسید کدام بخش یک وسیله فرضی آسان‌تر است.", "پرسش‌های بدون جهت‌گیری برای بررسی یک محصول فرضی بنویسید.", "مهارت مصاحبه، همکاری و علاقه به پژوهش بررسی نشده‌اند."),
    Pathway("iot", "اینترنت اشیا", "طراحی ارتباط دستگاه‌ها و حسگرها برای انجام کارهای مشخص.", ("algorithmic_thinking", "spatial_reasoning"), ("science", "coding"), "برای یک چراغ خیالی قانون روشن و خاموش شدن بسازید.", "ورودی حسگر و واکنش یک سامانه فرضی را ترسیم کنید.", "دانش الکترونیک، تجربه عملی و علاقه بررسی نشده‌اند."),
    Pathway("technical-writing", "مستندسازی فنی", "توضیح مراحل و شیوه استفاده از ابزارهای فنی به زبانی روشن.", ("algorithmic_thinking", "computational_thinking"), ("coding", "design"), "روش انجام یک بازی را برای فردی ناآشنا توضیح دهید.", "برای یک ابزار فرضی راهنمای کوتاه و نمونه کاربرد بنویسید.", "مهارت نوشتن، دانش فنی و علاقه به آموزش بررسی نشده‌اند."),
)


def recommend_pathways(overview, quality, age, interests=(), calibrated=False, allow_unverified_scores=False, seed=None):
    if age is None or not 8 <= age <= 18:
        return []
    usable = {item.dimension_code: item for item in overview if quality == "INTERPRETABLE"
              and (calibrated or allow_unverified_scores) and item.evidence_count >= 3 and isfinite(item.uncertainty)
              and 0 <= item.uncertainty <= 0.75 and isfinite(item.ability_score)}
    supplied_interests = set(interests) if quality == "INTERPRETABLE" else set()
    ranked = []
    for index, path in enumerate(PATHWAYS):
        matches = [usable[code] for code in path.dimensions if code in usable]
        interests_matched = sorted(supplied_interests.intersection(path.interests))
        reasons = [f"{item.dimension_name}: برآورد {item.ability_score:.2f}، {item.evidence_count} شاهد، خطای مدل {item.uncertainty:.2f}" for item in matches]
        if interests_matched:
            reasons.append("علایق ثبت‌شده: " + ", ".join(interests_matched))
        general = not matches and not interests_matched
        weights = (2, 1)
        weighted_matches = [(usable[code], weight) for code, weight in zip(path.dimensions, weights) if code in usable]
        relative_score = (sum(item.ability_score * weight for item, weight in weighted_matches)
                          / sum(weight for _, weight in weighted_matches)) if weighted_matches else 0
        tie_break = int.from_bytes(sha256(f"{VERSION}:{seed}:{path.code}".encode()).digest()[:8], "big") if seed is not None else index
        ranked.append((-len(interests_matched), -int(bool(matches)), -relative_score, tie_break, {
            "code": path.code, "title": path.title, "description": path.description,
            "reason": "؛ ".join(reasons) if reasons else "یک گزینه عمومی برای آشنایی و انتخاب آزادانه خانواده.",
            "activity": path.teen_example if age >= 16 else path.child_example,
            "unmeasured": path.unmeasured, "general": general,
            "limitation": "این پیشنهاد موفقیت شغلی، استعداد شغلی یا علاقه واقعی را ثابت نمی‌کند.",
        }))
    return [item for _, _, _, _, item in sorted(ranked)[:3]]
