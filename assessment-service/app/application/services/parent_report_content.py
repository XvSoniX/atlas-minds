"""Versioned, deterministic family-facing content based on the report snapshot."""

from hashlib import sha256
from math import isfinite

from app.application.services.narrative_bank import NARRATIVE_BANK
from app.application.services.interest_catalog import INTERESTS
from app.application.services.report_content_extensions import DIMENSION_EXAMPLES, NARRATIVE_VARIANTS

from app.application.dto import (
    DimensionOverviewDTO,
    ParentActivityDTO,
    ParentDimensionDTO,
    ParentExplorationDTO,
    ParentReportContentDTO,
)


CONTENT_VERSION = "3.2"

OBSERVATIONS = {
    "logical_reasoning": {
        "high": "در سؤال‌های مرتبط با رابطه و قاعده، برآورد این جلسه بالاتر است؛ می‌توان بررسی کرد او چگونه برای انتخاب یک پاسخ دلیل می‌آورد.",
        "middle": "در سؤال‌های رابطه و قاعده، نتیجه در محدوده میانی مقیاس مدل قرار گرفته است؛ این عدد به‌تنهایی روش استدلال او را نشان نمی‌دهد.",
        "growth": "در سؤال‌های رابطه و قاعده، برآورد این جلسه پایین‌تر است؛ کشف الگو با اشیای واقعی می‌تواند فرصت مشاهده بیشتری فراهم کند.",
    },
    "algorithmic_thinking": {
        "high": "پاسخ‌های مرتبط با ترتیب و مراحل، برآورد بالاتری در این جلسه دارند؛ طراحی دستور برای یک بازی می‌تواند این موضوع را بیشتر آشکار کند.",
        "middle": "در پرسش‌های مربوط به توالی و مراحل، برآورد در محدوده میانی مدل است؛ برای شناخت شیوه برنامه‌ریزی، مشاهده یک فعالیت مرحله‌ای هم مفید است.",
        "growth": "در پرسش‌های مربوط به ترتیب مراحل، برآورد پایین‌تر است؛ می‌توانید مراحل یک کار آشنا را با تصویر و بدون عجله کنار هم بچینید.",
    },
    "problem_solving": {
        "high": "در سؤال‌های مرتبط با پیدا کردن راه‌حل، برآورد این جلسه بالاتر است؛ گفت‌وگو درباره راه‌های جایگزین می‌تواند تصویر را کامل‌تر کند.",
        "middle": "در بخش مربوط به حل مسئله، برآورد در محدوده میانی مدل قرار دارد؛ پاسخ نهایی به‌تنهایی نشان نمی‌دهد چه راه‌هایی امتحان شده‌اند.",
        "growth": "در پرسش‌های حل مسئله، برآورد پایین‌تر است؛ امتحان کردن چند راه برای یک چالش کوچک، بدون تأکید بر جواب فوری، فرصت تمرین می‌دهد.",
    },
    "spatial_reasoning": {
        "high": "پرسش‌های مربوط به شکل و جهت در این جلسه برآورد بالاتری دارند؛ ساختن و نگاه کردن به شکل‌ها از زاویه‌های مختلف تجربه مرتبطی است.",
        "middle": "در سؤال‌های مربوط به شکل و جهت، نتیجه در محدوده میانی مدل است؛ پازل یا ساختنی می‌تواند فرصت دیدن رویکرد فرزندتان را فراهم کند.",
        "growth": "در سؤال‌های شکل و جهت، برآورد پایین‌تر است؛ چرخاندن قطعات واقعی و دیدن سازه از چند زاویه می‌تواند تجربه‌ای قابل لمس فراهم کند.",
    },
    "computational_thinking": {
        "high": "پرسش‌های مربوط به جدا کردن بخش‌های مهم و دسته‌بندی، برآورد بالاتری داشته‌اند؛ می‌توان این نگاه را در طراحی یک بازی ساده هم مشاهده کرد.",
        "middle": "در سؤال‌های مربوط به دسته‌بندی و بخش‌بندی مسئله، نتیجه در محدوده میانی مدل است؛ انتخاب معیارهای متفاوت برای دسته‌بندی فرصت مشاهده بیشتری می‌دهد.",
        "growth": "در پرسش‌های دسته‌بندی و ساده‌سازی، برآورد پایین‌تر است؛ تقسیم یک کار آشنا به چند بخش کوچک می‌تواند نقطه شروع مناسبی باشد.",
    },
}

NARRATIVE_LENSES = {
    "logical_reasoning": ("بررسی رابطه‌ها و رسیدن از قاعده به نتیجه", "پیدا کردن قانون یک الگو و توضیح دلیل انتخاب"),
    "algorithmic_thinking": ("چیدن گام‌ها و دنبال کردن ترتیب آن‌ها", "ساختن دستور مرحله‌به‌مرحله برای یک بازی"),
    "problem_solving": ("بررسی راه‌های رسیدن به پاسخ در برابر یک چالش", "فکر کردن به چند راه برای ساختن یک سازه"),
    "spatial_reasoning": ("درک شکل، جهت و نسبت اجزای یک تصویر", "دیدن یک سازه از زاویه‌های مختلف"),
    "computational_thinking": ("تفکیک بخش‌های مهم و ساده‌سازی مسئله", "دسته‌بندی وسایل با معیارهای متفاوت"),
}


def _family_dimension_paragraph(item: DimensionOverviewDTO, quality: str, seed: str) -> str:
    lens, example = NARRATIVE_LENSES.get(item.dimension_code, ("پاسخ به پرسش‌های این بُعد", "یک فعالیت مرتبط"))
    if not _usable(item, quality):
        return (f"در {item.dimension_name} که به {lens} مربوط است، {item.evidence_count} شاهد ثبت شده است. "
                "با توجه به کیفیت جلسه یا میزان عدم‌قطعیت، این شواهد برای تفسیر قابل اتکا کافی نیستند؛ "
                f"می‌توانید بدون نتیجه‌گیری درباره توانایی، در فرصتی دیگر {example} را با او تجربه کنید.")
    score = item.ability_score
    band = 4 if score >= 1.5 else 3 if score >= 0.5 else 2 if score >= -0.5 else 1 if score >= -1.5 else 0
    readings = NARRATIVE_BANK.get(item.dimension_code)
    if not readings:
        return f"در {item.dimension_name}، {item.evidence_count} شاهد مرتبط با {lens} ثبت شده است. {example} را با هم تجربه کنید."
    reading, invitation = _choose([readings[band], NARRATIVE_VARIANTS[item.dimension_code][band]], seed, item.dimension_code + f":band:{band}")
    evidence = _choose([
        f"این تصویر بر اساس {item.evidence_count} شاهد مرتبط شکل گرفته است.",
        f"برای این بُعد {item.evidence_count} شاهد در نشست ثبت شده است.",
        f"پاسخ‌های این جلسه {item.evidence_count} شاهد مرتبط با این بُعد فراهم کرده‌اند.",
    ], seed, item.dimension_code + ":narrative-evidence")
    return f"{item.dimension_name} به {lens} مربوط است. {reading}؛ {invitation}. {evidence}"

CONTENT = {
    "logical_reasoning": {
        "meaning": "پیدا کردن رابطه‌ها و بررسی این است که آیا یک نتیجه از یک قاعده به دست می‌آید.",
        "examples": ["پیدا کردن قانون یک الگوی رنگی", "توضیح اینکه چرا یک دسته‌بندی درست است"],
        "activities": [
            ("الگوهای رنگی", "چند مداد رنگی", "۵ تا ۱۰ دقیقه", "با دو رنگ الگویی بسازید و از فرزندتان بخواهید آن را ادامه دهد؛ سپس نوبت اوست الگویی طراحی کند.", "به راهی که برای پیدا کردن قاعده انتخاب می‌کند توجه کنید."),
            ("دسته‌بندی رازآلود", "چند وسیله کوچک خانه", "۵ تا ۱۰ دقیقه", "وسایل را با یک ویژگی مشترک دسته‌بندی کنید و از او بخواهید قاعده را پیدا کند.", "ببینید برای توضیح انتخابش به چه ویژگی‌هایی اشاره می‌کند."),
        ],
        "careers": [("پژوهش علمی", "در برخی پژوهش‌ها بررسی رابطه‌ها و دلیل آوردن کاربرد دارد.", "درباره یک پرسش ساده با هم حدس بزنید و مشاهده کنید."), ("حقوق", "در برخی فعالیت‌های حقوقی بررسی رابطه دلیل و نتیجه مهم است.", "در یک داستان درباره دلیل تصمیم شخصیت‌ها گفت‌وگو کنید."), ("ریاضیات", "در بخشی از ریاضیات بررسی الگو و دلیل اهمیت دارد.", "یک الگوی عددی ساده بسازید."), ("تحلیل داده", "در برخی تحلیل‌ها پیدا کردن رابطه بین اطلاعات اهمیت دارد.", "وسایل را بشمارید و درباره تفاوت دسته‌ها صحبت کنید.")],
        "interests": [("بازی‌های فکری", "برخی بازی‌ها فرصت پیدا کردن قاعده دارند.", "یک بازی الگو یا معمای ساده را با هم امتحان کنید."), ("بازی با ریتم", "در برخی ریتم‌ها می‌توان الگوها را کشف کرد.", "چند ضربه بسازید و الگو را ادامه دهید.")],
    },
    "algorithmic_thinking": {
        "meaning": "فکر کردن به ترتیب گام‌های لازم برای رسیدن به یک هدف است.",
        "examples": ["مرتب کردن مراحل یک کاردستی", "دنبال کردن دستور یک بازی"],
        "activities": [
            ("نقشه کاردستی", "کاغذ و مداد", "۱۰ دقیقه", "مراحل ساخت یک کاردستی ساده را با هم روی کاغذ بکشید و به ترتیب انجام دهید.", "توجه کنید چگونه ترتیب مراحل را انتخاب یا اصلاح می‌کند."),
            ("راهنمای گنج", "چند وسیله کوچک", "۱۰ دقیقه", "چند دستور مرحله‌به‌مرحله برای پیدا کردن یک وسیله بنویسید و جای نقش‌ها را عوض کنید.", "ببینید آیا ترتیب یا روش گفتن دستورها را تغییر می‌دهد."),
        ],
        "careers": [("برنامه‌نویسی", "در بعضی پروژه‌ها مسئله به گام‌های مشخص تقسیم می‌شود.", "دستورهای یک بازی ساده را مرحله‌به‌مرحله بنویسید."), ("آشپزی", "در برخی دستورها ترتیب گام‌ها اهمیت دارد.", "با همراهی بزرگ‌تر مراحل یک میان‌وعده را مرور کنید."), ("مهندسی", "در بعضی پروژه‌های مهندسی ترتیب مراحل ساخت مهم است.", "برای ساخت یک پل کاغذی مراحل را فهرست کنید."), ("طراحی بازی", "برای اجرای بعضی بازی‌ها ترتیب قوانین مهم است.", "دستورهای یک بازی کوتاه را بنویسید.")],
        "interests": [("بازی با ریتم", "در برخی الگوهای ریتم، ترتیب صداها مهم است.", "چند ضربه ساده بسازید و به نوبت آن را ادامه دهید."), ("کاردستی", "برخی کاردستی‌ها از چند گام پی‌درپی ساخته می‌شوند.", "مراحل یک کاردستی را با هم بچینید.")],
    },
    "problem_solving": {
        "meaning": "امتحان کردن راه‌ها و تغییر مسیر هنگام روبه‌رو شدن با یک مانع است.",
        "examples": ["پیدا کردن راهی دیگر برای ساخت یک برج", "انتخاب راه‌حل برای یک چالش روزمره"],
        "activities": [
            ("برج پایدار", "لیوان یا قطعات سبک", "۱۰ دقیقه", "با هم برجی بسازید و اگر افتاد، راه دیگری برای چیدن قطعات امتحان کنید.", "به راه‌های مختلفی که پیشنهاد می‌کند توجه کنید."),
            ("چند راه برای یک مسئله", "کاغذ و مداد", "۵ تا ۱۰ دقیقه", "یک چالش ساده و بی‌خطر انتخاب کنید و تا جایی که می‌توانید برایش راه پیشنهاد دهید.", "ببینید درباره مزیت هر راه چه توضیحی می‌دهد."),
        ],
        "careers": [("طراحی محصول", "در طراحی برخی محصولات، پیدا کردن راه‌حل برای نیازها مهم است.", "برای بهتر شدن یک وسیله ساده طرح بکشید."), ("مهندسی", "در بسیاری از پروژه‌های مهندسی راه‌حل‌ها آزمایش می‌شوند.", "با وسایل سبک یک پل کوچک بسازید و تغییرش دهید."), ("پژوهش علمی", "پژوهشگران برای برخی پرسش‌ها راه‌های مختلف بررسی می‌کنند.", "برای یک پرسش ساده چند حدس بنویسید."), ("طراحی بازی", "در بعضی بازی‌ها چالش‌ها با آزمودن راه‌حل‌های مختلف طراحی می‌شوند.", "یک چالش ساده برای بازی بسازید.")],
        "interests": [("ساخت‌وساز", "ساختن با قطعات فرصتی برای آزمایش راه‌های مختلف است.", "با قطعات موجود چیزی بسازید و شکل دیگری هم امتحان کنید."), ("بازی‌های معمایی", "برخی معماها راه‌های گوناگونی برای حل دارند.", "یک معمای مناسب را با هم بررسی کنید.")],
    },
    "spatial_reasoning": {
        "meaning": "فکر کردن درباره شکل‌ها، جهت‌ها و رابطه جای آن‌ها با هم است.",
        "examples": ["چرخاندن قطعه پازل برای پیدا کردن جای آن", "تصور شکل یک سازه از زاویه دیگر"],
        "activities": [
            ("پازل چرخان", "پازل یا شکل‌های کاغذی", "۵ تا ۱۰ دقیقه", "چند قطعه را بچرخانید و با هم جای مناسبشان را پیدا کنید.", "به روش امتحان کردن جهت‌های مختلف توجه کنید."),
            ("سازه از زاویه دیگر", "چند قطعه ساختمانی", "۱۰ دقیقه", "یک سازه کوچک بسازید و از چند طرف نگاه کنید؛ سپس با هم آن را بکشید.", "ببینید از هر زاویه به چه جزئیاتی توجه می‌کند."),
        ],
        "careers": [("معماری", "در بعضی بخش‌های معماری، فکر کردن درباره فضا کاربرد دارد.", "نقشه ساده یک اتاق خیالی را بکشید."), ("طراحی صنعتی", "در طراحی برخی اشیا به شکل و جای قطعات توجه می‌شود.", "یک وسیله خیالی را از چند طرف نقاشی کنید."), ("نقشه‌کشی", "در برخی نقشه‌ها نمایش موقعیت و شکل اهمیت دارد.", "مسیر یک اتاق تا اتاق دیگر را بکشید."), ("طراحی صحنه", "در طراحی بعضی صحنه‌ها چیدمان فضا بررسی می‌شود.", "برای یک نمایش خیالی چیدمان ساده‌ای بسازید.")],
        "interests": [("هنرهای تجسمی", "برخی فعالیت‌های تصویری فرصت بازی با شکل و فضا دارند.", "با کاغذهای رنگی یک تصویر یا سازه بسازید."), ("پازل و ساختنی", "چیدن قطعات فرصتی برای تجربه شکل و جهت است.", "یک شکل را با قطعات متفاوت بسازید.")],
    },
    "computational_thinking": {
        "meaning": "ساده کردن مسئله و جدا کردن بخش‌های مهم از جزئیات است.",
        "examples": ["دسته‌بندی وسایل با یک ویژگی مشترک", "شکستن یک کار بزرگ به چند بخش"],
        "activities": [
            ("دسته‌بندی وسایل", "چند وسیله متفاوت", "۵ تا ۱۰ دقیقه", "وسایل را با یک ویژگی مشترک دسته‌بندی کنید و بعد روش دیگری برای دسته‌بندی پیدا کنید.", "به ویژگی‌هایی که برای گروه‌بندی انتخاب می‌کند توجه کنید."),
            ("بخش‌های یک کار", "کاغذ و مداد", "۱۰ دقیقه", "یک کار روزمره را انتخاب و بخش‌های مهم آن را با هم ترسیم کنید.", "ببینید کدام بخش‌ها را مهم‌تر می‌بیند."),
        ],
        "careers": [("تحلیل داده", "در برخی کارهای داده‌ای دسته‌بندی اطلاعات کاربرد دارد.", "چند شیء را با معیارهای گوناگون دسته‌بندی کنید."), ("طراحی بازی", "در طراحی بعضی بازی‌ها قانون‌ها و بخش‌های مسئله جدا می‌شوند.", "برای یک بازی ساده چند قانون پیشنهاد دهید."), ("برنامه‌نویسی", "در برخی پروژه‌ها مسئله به بخش‌های کوچک‌تر تقسیم می‌شود.", "مراحل یک فعالیت را به بخش‌های کوچک تقسیم کنید."), ("پژوهش علمی", "در پژوهش می‌توان اطلاعات مهم را از جزئیات جدا کرد.", "در یک مشاهده ساده چیزهایی را که تغییر می‌کنند فهرست کنید.")],
        "interests": [("طراحی بازی", "ساخت یک بازی فرصتی برای انتخاب قانون‌ها و بخش‌های مهم است.", "با هم یک بازی کوتاه با چند قانون بسازید."), ("جمع‌آوری و دسته‌بندی", "دسته‌بندی فرصتی برای انتخاب ویژگی‌های مشترک است.", "چند وسیله را با روش‌های مختلف گروه‌بندی کنید.")],
    },
}


def _choose(options: list, seed: str, key: str):
    digest = sha256(f"{CONTENT_VERSION}:{seed}:{key}".encode()).digest()
    return options[int.from_bytes(digest[:4], "big") % len(options)]


def _usable(item: DimensionOverviewDTO, quality: str) -> bool:
    return (quality == "INTERPRETABLE" and item.evidence_count >= 3 and isfinite(item.ability_score)
            and isfinite(item.uncertainty) and 0 <= item.uncertainty <= 0.75)


def build_parent_content(
    overview: list[DimensionOverviewDTO], quality: str, seed: str, claim_allowed: bool,
) -> ParentReportContentDTO:
    ranked = sorted(overview, key=lambda item: (-item.ability_score, item.dimension_code))
    eligible = [item for item in ranked if item.dimension_code in CONTENT and _usable(item, quality)]
    leader = ranked[0] if ranked else None
    claim = bool(claim_allowed and leader and leader in eligible and len(ranked) > 1)
    if quality != "INTERPRETABLE" or not eligible:
        summary = "این جلسه نشانه‌های اولیه‌ای از پاسخ‌های فرزند شما نشان می‌دهد، اما شواهد برای نتیجه‌گیری دقیق کافی نیست. پیشنهادها را فرصتی برای بازی و مشاهده ببینید و برای تفسیر بیشتر با مشاور گفت‌وگو کنید."
    elif claim:
        summary = _choose([
            f"در این جلسه، پاسخ‌های مربوط به {leader.dimension_name} نسبت به بخش‌های دیگر روشن‌تر بود. در ادامه چند ایده برای بازی و مشاهده بیشتر آورده‌ایم.",
            f"در میان پاسخ‌های این جلسه، {leader.dimension_name} شواهد روشن‌تری داشت. این تصویر مربوط به همین جلسه است و می‌تواند با تجربه و تمرین تغییر کند.",
        ], seed, "summary")
    else:
        summary = "نتایج این جلسه برای معرفی یک بُعد به‌عنوان توانمندی غالب به اندازه کافی از هم متمایز نیستند. فعالیت‌های گوناگون را با هم تجربه کنید و به علاقه فرزندتان توجه داشته باشید."

    dimensions = []
    for item in overview:
        content = CONTENT.get(item.dimension_code)
        if not content:
            continue
        usable = _usable(item, quality)
        if not usable:
            observation = "شواهد این بُعد هنوز برای تفسیر دقیق کافی نیست؛ بهتر است با احتیاط به آن نگاه کنیم."
        else:
            level = ("high" if item.interpretation_level in ("EXEMPLARY", "ADVANCED")
                     else "growth" if item.interpretation_level in ("BEGINNER", "DEVELOPING") else "middle")
            observation = OBSERVATIONS[item.dimension_code][level]
        dimensions.append(ParentDimensionDTO(
            dimension_code=item.dimension_code, dimension_name=item.dimension_name,
            explanation=content["meaning"], observation=observation,
            daily_example=_choose(content["examples"] + DIMENSION_EXAMPLES.get(item.dimension_code, []), seed, item.dimension_code + ":example"),
            confidence="شواهد قابل تفسیر در این جلسه" if usable else "شواهد محدود؛ تفسیر با احتیاط",
        ))

    if claim:
        strengths = [f"در این جلسه، شواهد {leader.dimension_name} نسبت به بخش بعدی روشن‌تر بود."]
    else:
        strengths = [
            f"در این جلسه، برآورد {item.dimension_name} نشانه‌های امیدوارکننده‌ای داشت."
            for item in eligible
            if item.ability_score >= 0.5 and item.confidence_interval_low > 0
        ][:2]
    growth = [
        f"{item.dimension_name} می‌تواند فرصتی برای تمرین بدون فشار باشد."
        for item in reversed(eligible) if item.interpretation_level in ("BEGINNER", "DEVELOPING")
    ][:2]
    selected = list(reversed([item for item in eligible if item.interpretation_level in ("BEGINNER", "DEVELOPING")]))
    selected += [item for item in eligible if item not in selected]
    activities = []
    for item in selected:
        options = CONTENT[item.dimension_code]["activities"]
        start = 0 if item.ability_score < 0 else 1
        count = 2 if item.evidence_count >= 5 else 1
        for offset in range(count):
            title, materials, duration, instructions, observe = options[(start + offset) % len(options)]
            activities.append(ParentActivityDTO(dimension_code=item.dimension_code, title=title, materials=materials, duration=duration, instructions=instructions, observe=observe))

    exploration_content = CONTENT[leader.dimension_code] if claim else None
    careers = [ParentExplorationDTO(title=title, connection=connection, try_it=try_it)
               for title, connection, try_it in exploration_content["careers"]] if exploration_content else []
    interest_options = INTERESTS.get(leader.dimension_code, ()) if claim else ()
    if interest_options:
        start = int.from_bytes(sha256(f"{CONTENT_VERSION}:{seed}:{leader.dimension_code}:interests".encode()).digest()[:4], "big") % len(interest_options)
        interest_options = [interest_options[start], interest_options[(start + 1) % len(interest_options)]]
    interests = [ParentExplorationDTO(title=title, connection=f"ارتباط با این بُعد: {connection}. این فعالیت فرصتی برای تجربه است و علاقه یا استعداد را نمی‌سنجد.", try_it=try_it)
                 for title, connection, try_it in interest_options]
    decision = "شرایط معرفی بُعد نسبی برقرار بود." if claim else "شرایط معرفی بُعد نسبی برقرار نبود."
    if quality != "INTERPRETABLE":
        opening = "این آزمون با انتخاب انطباقی پرسش‌ها تلاش می‌کند از پاسخ‌های هر کودک تصویری چندبعدی بسازد؛ با این حال کیفیت یا مقدار داده‌های این جلسه نتیجه‌گیری مطمئن را محدود می‌کند."
    else:
        opening = "این آزمون پرسش‌های بعدی را با توجه به پاسخ‌های ثبت‌شده و پوشش ابعاد انتخاب می‌کند؛ حاصل آن تصویری از پنج جنبه فکر کردن در همین جلسه است، نه اندازه‌گیری همه استعدادهای کودک."
    ending = ("قدم بعدی، تبدیل این تصویر به تجربه است: فعالیت‌های کوتاه و دلخواه فرزندتان را امتحان کنید، "
              "به علاقه و توضیح‌های او گوش دهید و تجربه‌ها را همراه مشاور مرور کنید. شرایط روز آزمون و فرصت‌های یادگیری نیز در تفسیر اهمیت دارند.")
    narrative = [opening, summary] + [_family_dimension_paragraph(item, quality, seed) for item in overview] + [ending]
    return ParentReportContentDTO(
        version=CONTENT_VERSION, summary=summary, narrative=narrative, strengths=strengths, growth_areas=growth,
        dimensions=dimensions, activities=activities, careers=careers, interests=interests,
        selection_explanation=(
            "برای معرفی بُعد نسبی، کیفیت جلسه باید قابل تفسیر باشد؛ امتیاز بالاترین بُعد دست‌کم ۰٫۵، "
            "تعداد شواهد آن حداقل ۳ و خطای آن حداکثر ۰٫۷۵ باشد. کران پایین بازه نیز باید نامنفی و "
            "بالاتر از برآورد بُعد بعدی باشد. " + decision
            + " پیشنهادهای اکتشافی فقط هنگام برقرار بودن این شرایط نمایش داده می‌شوند."
        ),
    )
