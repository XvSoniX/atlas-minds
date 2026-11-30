"""Deterministic, score-backed readings for the rule-based assessment report.

The family text and the technical audit use the same inputs: ability estimate,
standard error, the 95 percent interval, evidence count, and rank inside this
session. Nothing here is a population norm or a clinical label.
"""

from dataclasses import dataclass

from app.application.dto import (
    DimensionNarrativeDTO,
    DimensionOverviewDTO,
    TechnicalAuditDTO,
    TechnicalDimensionDTO,
    TechnicalStepDTO,
)

LEVEL_LABELS = {
    "EXEMPLARY": "برجسته در این نشست",
    "ADVANCED": "توانمندی روشن",
    "COMPETENT": "عملکرد متعادل",
    "DEVELOPING": "در حال شکل‌گیری",
    "BEGINNER": "نیاز به پایهٔ بیشتر",
}

DIMENSION_LENS = {
    "logical_reasoning": "کنار هم گذاشتن قاعده و نتیجه، و دیدن اینکه یک نتیجه واقعاً از مقدمه برمی‌آید یا نه",
    "algorithmic_thinking": "شکستن هدف به گام‌های مرتب، و ادامه دادن همان ترتیب تا آخر",
    "problem_solving": "امتحان کردن یک راه، دیدن جایی که راه می‌ایستد، و عوض کردن راه",
    "spatial_reasoning": "نگه داشتن یک شکل یا الگو در ذهن و جابه‌جا کردنش",
    "computational_thinking": "جدا کردن چیزی که در یک فرایند ثابت می‌ماند از چیزی که فقط ظاهرش عوض می‌شود",
}


@dataclass(frozen=True)
class ReportAnalysis:
    narratives: list[DimensionNarrativeDTO]
    technical_audit: TechnicalAuditDTO
    general_summary: str
    observed_highlights: list[str]
    next_experiments: list[str]
    recommendations: list[str]
    strength_text: dict[str, tuple[str, str]]
    growth_text: dict[str, tuple[str, str]]


def build_report_analysis(
    overview: list[DimensionOverviewDTO],
    *,
    answered: int,
    duration_seconds: float,
    average_uncertainty: float,
    quality_status: str,
    rapid_count: int,
) -> ReportAnalysis:
    ranked = sorted(overview, key=lambda item: item.ability_score, reverse=True)
    leader = ranked[0] if ranked else None
    runner = ranked[1] if len(ranked) > 1 else None
    claim_allowed = _claim_allowed(leader, runner, quality_status)

    narratives = [_narrative(item, ranked) for item in overview]
    technical_dimensions = [_technical_dimension(item, ranked) for item in ranked]
    claim_title, ranking_explanation = _ranking_text(leader, runner, claim_allowed, quality_status)

    session_steps = [
        TechnicalStepDTO(
            step="حجم شواهد نشست",
            detail=(
                f"{answered} پاسخ در {int(round(duration_seconds))} ثانیه ثبت شد. "
                "هر پاسخ فقط همان بُعدهایی را جابه‌جا می‌کند که گویه به آن‌ها وزن داده است."
            ),
        ),
        TechnicalStepDTO(
            step="برآورد توانایی",
            detail=(
                "برای هر بُعد یک عدد توانایی روی مقیاس مدل نگه داشته می‌شود. "
                "صفر یعنی عملکرد نزدیک گویهٔ متوسط همین بانک؛ مثبت یعنی پاسخ‌های درست به گویه‌های سخت‌تر، "
                "و منفی یعنی افت در گویه‌هایی که از متوسط آسان‌تر بوده‌اند."
            ),
        ),
        TechnicalStepDTO(
            step="خطا و بازه",
            detail=(
                f"میانگین خطای استاندارد ابعاد {average_uncertainty} است. "
                "بازهٔ ۹۵ درصد هر بُعد برابر است با توانایی به‌علاوه و منهای ۱٫۹۶ برابر خطای همان بُعد، "
                "و بیرون از بازهٔ منفی ۳ تا مثبت ۳ بریده می‌شود."
            ),
        ),
        TechnicalStepDTO(
            step="رتبهٔ مدل",
            detail=(
                "عدد «رتبهٔ مدل» جای توانایی را روی منحنی نرمال استاندارد همین مقیاس نشان می‌دهد. "
                "این عدد هنجار یک مدرسه یا یک گروه سنی واقعی نیست."
            ),
        ),
        TechnicalStepDTO(
            step="کیفیت نشست",
            detail=_quality_step(quality_status, rapid_count, average_uncertainty),
        ),
    ]

    audit = TechnicalAuditDTO(
        method_summary=(
            "کارنامه قاعده‌محور است. جملهٔ توانمندی فقط وقتی ساخته می‌شود که برآورد بُعد بالا، "
            "خطای آن کوچک، تعداد گویهٔ مؤثرش کافی، و کران پایین بازه‌اش بالاتر از برآورد بُعد بعدی باشد."
        ),
        session_steps=session_steps,
        dimensions=technical_dimensions,
        ranking_explanation=ranking_explanation,
        claim_allowed=claim_allowed,
        claim_title=claim_title,
        caveats=[
            "مقایسه فقط میان پنج بُعد همین نشست است، نه میان این دانش‌آموز و همسالان.",
            "بازهٔ پهن یعنی شواهد هنوز کم است؛ در آن حالت اختلاف عددها استعداد نامیده نمی‌شود.",
            "این متن برچسب توانایی، پیش‌بینی تحصیل، یا جایگزین گفتگوی مشاور نیست.",
            "پاسخ خیلی سریع در برآورد نهایی کم‌اثر شده و در کیفیت نشست جداگانه دیده می‌شود.",
        ],
    )

    return ReportAnalysis(
        narratives=narratives,
        technical_audit=audit,
        general_summary=_summary(ranked, claim_allowed, answered, duration_seconds, quality_status),
        observed_highlights=_highlights(ranked, average_uncertainty, quality_status, claim_allowed),
        next_experiments=_experiments(ranked),
        recommendations=_recommendations(ranked, claim_allowed),
        strength_text=_strength_text(ranked),
        growth_text=_growth_text(ranked),
    )


def _claim_allowed(
    leader: DimensionOverviewDTO | None,
    runner: DimensionOverviewDTO | None,
    quality_status: str,
) -> bool:
    if quality_status != "INTERPRETABLE" or leader is None or runner is None:
        return False
    return (
        leader.ability_score >= 0.5
        and leader.evidence_count >= 3
        and leader.uncertainty <= 0.75
        and leader.confidence_interval_low >= 0.0
        and leader.confidence_interval_low > runner.ability_score
    )


def _narrative(item: DimensionOverviewDTO, ranked: list[DimensionOverviewDTO]) -> DimensionNarrativeDTO:
    place = next((index for index, candidate in enumerate(ranked) if candidate.dimension_code == item.dimension_code), 0)
    lens = DIMENSION_LENS.get(item.dimension_code, "عملکرد مشاهده‌شده در گویه‌های مرتبط با این بُعد")
    level = LEVEL_LABELS.get(item.interpretation_level, item.interpretation_level)
    return DimensionNarrativeDTO(
        dimension_code=item.dimension_code,
        dimension_name=item.dimension_name,
        interpretation_level=item.interpretation_level,
        level_label=level,
        lens=lens,
        family_reading=(
            f"در {item.dimension_name} برآورد توانایی { _signed(item.ability_score) } است و بازهٔ محتمل "
            f"از { _signed(item.confidence_interval_low) } تا { _signed(item.confidence_interval_high) } قرار دارد. "
            f"این خوانش با {item.evidence_count} گویهٔ مؤثر ساخته شده و سطح آن «{level}» است. "
            f"منظور از این بُعد: {lens}."
        ),
        relative_note=_relative_note(item, place, len(ranked)),
    )


def _relative_note(item: DimensionOverviewDTO, place: int, total: int) -> str:
    if item.evidence_count < 3 or item.uncertainty > 0.75:
        return (
            f"جای این بُعد در پروفایل {place + 1} از {total} است، ولی خطا هنوز پهن است "
            "و همین جایگاه را استعداد پایدار نمی‌نامیم."
        )
    if place == 0:
        return "این بُعد بالاترین برآورد را در پروفایل همین نشست دارد."
    if place == total - 1:
        return "این بُعد پایین‌ترین برآورد را در پروفایل همین نشست دارد و اولویت تمرین است."
    return f"این بُعد در میانهٔ پروفایل است؛ جایگاه {place + 1} از {total}."


def _technical_dimension(
    item: DimensionOverviewDTO,
    ranked: list[DimensionOverviewDTO],
) -> TechnicalDimensionDTO:
    place = next(index for index, candidate in enumerate(ranked) if candidate.dimension_code == item.dimension_code)
    width = round(item.confidence_interval_high - item.confidence_interval_low, 2)
    return TechnicalDimensionDTO(
        dimension_code=item.dimension_code,
        dimension_name=item.dimension_name,
        ability_score=item.ability_score,
        uncertainty=item.uncertainty,
        confidence_interval_low=item.confidence_interval_low,
        confidence_interval_high=item.confidence_interval_high,
        percentile_rank=item.percentile_rank,
        evidence_count=item.evidence_count,
        steps=[
            TechnicalStepDTO(
                step="توانایی",
                detail=f"θ = { _signed(item.ability_score) } روی مقیاس مدل.",
            ),
            TechnicalStepDTO(
                step="خطای استاندارد",
                detail=f"SE = {item.uncertainty}. پهنای بازهٔ ۹۵ درصد حدود {width} واحد است.",
            ),
            TechnicalStepDTO(
                step="بازهٔ ۹۵ درصد",
                detail=(
                    f"[{ _signed(item.confidence_interval_low) } ، { _signed(item.confidence_interval_high) }] "
                    "= θ ± 1.96 × SE، محدود به بازهٔ منفی ۳ تا مثبت ۳."
                ),
            ),
            TechnicalStepDTO(
                step="شواهد",
                detail=f"{item.evidence_count} گویهٔ مؤثر. زیر ۳ گویه، حکم توانمندی صادر نمی‌شود.",
            ),
            TechnicalStepDTO(
                step="رتبهٔ مدل",
                detail=(
                    f"{item.percentile_rank} از ۱۰۰ روی منحنی نرمال همین مقیاس. "
                    "معنی‌اش جایگاه جمعیت مدرسه نیست."
                ),
            ),
            TechnicalStepDTO(
                step="جایگاه داخل پروفایل",
                detail=f"رتبهٔ {place + 1} از {len(ranked)} بعد از مرتب کردن توانایی‌ها از زیاد به کم.",
            ),
        ],
        verdict=_relative_note(item, place, len(ranked)),
    )


def _ranking_text(
    leader: DimensionOverviewDTO | None,
    runner: DimensionOverviewDTO | None,
    claim_allowed: bool,
    quality_status: str,
) -> tuple[str, str]:
    if leader is None or runner is None:
        return (
            "شواهد برای مقایسهٔ ابعاد کافی نیست",
            "بدون دست‌کم دو بُعد، جملهٔ توانمندی ساخته نمی‌شود.",
        )
    checks = (
        f"بالاترین بُعد «{leader.dimension_name}» با θ = { _signed(leader.ability_score) }، "
        f"SE = {leader.uncertainty}، کران پایین { _signed(leader.confidence_interval_low) } "
        f"و {leader.evidence_count} گویه است. بُعد بعدی «{runner.dimension_name}» "
        f"θ = { _signed(runner.ability_score) } دارد."
    )
    if claim_allowed:
        return (
            f"توانمندی نسبی این نشست در {leader.dimension_name}",
            (
                f"{checks} هر چهار شرط برقرار است: توانایی حداقل مثبت ۰٫۵، "
                "حداقل ۳ گویه، خطای حداکثر ۰٫۷۵، و کران پایین بازه هم نامنفی است "
                "و هم از توانایی بُعد بعدی بالاتر است. برای همین اختلاف را نویز اندازه‌گیری نمی‌دانیم."
            ),
        )
    failed = []
    if quality_status != "INTERPRETABLE":
        failed.append(f"کیفیت نشست «{quality_status}» است و حکم توانمندی فقط روی نشست قابل‌تفسیر صادر می‌شود")
    if leader.ability_score < 0.5:
        failed.append("توانایی به مثبت ۰٫۵ نرسیده")
    if leader.evidence_count < 3:
        failed.append("گویهٔ مؤثر کمتر از ۳ است")
    if leader.uncertainty > 0.75:
        failed.append("خطا از ۰٫۷۵ بزرگ‌تر است")
    if leader.confidence_interval_low < 0.0:
        failed.append("کران پایین بازه هنوز منفی است")
    if leader.confidence_interval_low <= runner.ability_score:
        failed.append("کران پایین از توانایی بُعد بعدی بالاتر نیست و بازه‌ها از هم جدا نشده‌اند")
    reason = "؛ ".join(failed) if failed else "شرط جدا بودن بازه‌ها برقرار نیست"
    return (
        f"تمایل عددی در {leader.dimension_name}، بدون حکم توانمندی پایدار",
        f"{checks} حکم توانمندی صادر نشد چون {reason}.",
    )


def _summary(
    ranked: list[DimensionOverviewDTO],
    claim_allowed: bool,
    answered: int,
    duration_seconds: float,
    quality_status: str,
) -> str:
    if not ranked:
        return "برای این نشست برآورد بعدی ثبت نشده است."
    leader = ranked[0]
    lowest = ranked[-1]
    claim = (
        f"با قاعدهٔ بازهٔ خطا، توانمندی نسبی این نشست در «{leader.dimension_name}» قابل گفتن است."
        if claim_allowed
        else (
            f"عدد «{leader.dimension_name}» از بقیه بالاتر است، "
            "ولی پهنای خطا هنوز اجازه نمی‌دهد آن را توانمندی پایدار بنامیم."
        )
    )
    return (
        f"در این نشست {answered} گویه در {int(round(duration_seconds))} ثانیه پاسخ داده شد "
        f"و کیفیت شواهد «{quality_status}» است. {claim} "
        f"پایین‌ترین برآورد مربوط به «{lowest.dimension_name}» با توانایی { _signed(lowest.ability_score) } "
        f"و بازهٔ { _signed(lowest.confidence_interval_low) } تا { _signed(lowest.confidence_interval_high) } است. "
        "هر پنج بُعد جدا خوانده شده‌اند: استدلال منطقی، تفکر الگوریتمی، حل مسئله، استدلال فضایی و تفکر رایانشی. "
        "مقایسه داخل همین پروفایل است و جای یک هنجار گروهی را نمی‌گیرد."
    )


def _highlights(
    ranked: list[DimensionOverviewDTO],
    average_uncertainty: float,
    quality_status: str,
    claim_allowed: bool,
) -> list[str]:
    if not ranked:
        return ["دادهٔ کافی برای برجسته‌کردن یک بُعد ثبت نشد."]
    leader = ranked[0]
    lowest = ranked[-1]
    claim = (
        "قاعدهٔ توانمندی نسبی برای بُعد بالا برقرار بود."
        if claim_allowed
        else "قاعدهٔ توانمندی نسبی برای بُعد بالا برقرار نبود و فقط تمایل عددی گزارش شد."
    )
    return [
        (
            f"بالاترین توانایی در «{leader.dimension_name}»: { _signed(leader.ability_score) }، "
            f"بازهٔ { _signed(leader.confidence_interval_low) } تا { _signed(leader.confidence_interval_high) }، "
            f"رتبهٔ مدل {leader.percentile_rank} از ۱۰۰، {leader.evidence_count} گویه."
        ),
        (
            f"بیشترین فاصله تا بالای پروفایل در «{lowest.dimension_name}» است؛ "
            f"{lowest.evidence_count} گویه و خطای {lowest.uncertainty}."
        ),
        f"میانگین خطا {average_uncertainty} و وضعیت نشست «{quality_status}». {claim}",
    ]


def _experiments(ranked: list[DimensionOverviewDTO]) -> list[str]:
    if not ranked:
        return ["بعد از تکمیل گویه‌های بیشتر، تمرین هدفمند پیشنهاد می‌شود."]
    leader = ranked[0]
    lowest = ranked[-1]
    return [
        f"در «{leader.dimension_name}» یک مسئله را تا آخر با صدای بلند گام‌بندی کند تا راهبرد دیده‌شده تثبیت شود.",
        f"در «{lowest.dimension_name}» تمرین کوتاه و بدون زمان باشد؛ هدف تمام کردن راه است، نه سرعت.",
        "بعد از تمرین، همان نوع گویه یک‌بار دیگر دیده شود تا معلوم شود تغییر از خطا بزرگ‌تر شده یا نه.",
    ]


def _recommendations(ranked: list[DimensionOverviewDTO], claim_allowed: bool) -> list[str]:
    if not ranked:
        return ["تا تکمیل شواهد، از جمع‌بندی توانایی خودداری شود."]
    leader = ranked[0]
    lowest = ranked[-1]
    claim = (
        f"مسیر تمرین پیشرفته را موقتاً روی «{leader.dimension_name}» بگذارید، چون قاعدهٔ بازه این تفاوت را پشتیبانی کرد."
        if claim_allowed
        else f"هنوز مسیر ویژه برای «{leader.dimension_name}» نسازید؛ اول شواهد همان بُعد باید تنگ‌تر شود."
    )
    return [
        claim,
        f"تمرین «{lowest.dimension_name}» را با گام‌های کوتاه و بازخورد فوری شروع کنید.",
        "قبل از هر تصمیم آموزشی، این اعداد را با مشاهدهٔ کلاس و گفتگوی مشاور کنار هم بگذارید.",
    ]


def _strength_text(ranked: list[DimensionOverviewDTO]) -> dict[str, tuple[str, str]]:
    texts: dict[str, tuple[str, str]] = {}
    for item in ranked:
        if item.ability_score < 0.0:
            continue
        texts[item.dimension_code] = (
            f"برآورد مثبت در {item.dimension_name}",
            (
                f"توانایی { _signed(item.ability_score) } با بازهٔ "
                f"{ _signed(item.confidence_interval_low) } تا { _signed(item.confidence_interval_high) } "
                f"و {item.evidence_count} گویه. {DIMENSION_LENS.get(item.dimension_code, '')}"
            ),
        )
    return texts


def _growth_text(ranked: list[DimensionOverviewDTO]) -> dict[str, tuple[str, str]]:
    texts: dict[str, tuple[str, str]] = {}
    for item in ranked:
        if item.ability_score >= 0.0:
            continue
        texts[item.dimension_code] = (
            f"اولویت تمرین در {item.dimension_name}",
            (
                f"توانایی { _signed(item.ability_score) } هنوز زیر صفر مدل است و بازه تا "
                f"{ _signed(item.confidence_interval_high) } ادامه دارد. "
                "این فاصله تکلیف تمرین است، نه برچسب ناتوانی."
            ),
        )
    return texts


def _quality_step(quality_status: str, rapid_count: int, average_uncertainty: float) -> str:
    return (
        f"وضعیت «{quality_status}». پاسخ‌های زیر ۱٫۵ ثانیه: {rapid_count}. "
        f"میانگین خطا: {average_uncertainty}. "
        "اگر وضعیت ناکافی یا احتیاط باشد، جملهٔ توانمندی حتی با عدد بالا هم محافظه‌کار می‌ماند."
    )


def _signed(value: float) -> str:
    rounded = round(float(value), 2)
    if rounded > 0:
        return f"+{rounded:.2f}"
    return f"{rounded:.2f}"
