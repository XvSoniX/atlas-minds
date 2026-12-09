"""A flexible four-week exploration plan, not a treatment protocol."""

VERSION = "growth-plan-1.0.0"


def build_growth_plan(activities):
    goals = ("آشنایی و انتخاب", "امتحان یک روش تازه", "تغییر و مقایسه", "مرور تجربه و انتخاب قدم بعدی")
    weeks = []
    for index, goal in enumerate(goals):
        activity = activities[index % len(activities)] if activities else None
        weeks.append({"week": index + 1, "goal": goal, "activity": activity})
    return {"version": VERSION, "weeks": weeks,
            "notice": "برنامه اختیاری و منعطف است؛ هر فعالیت را می‌توانید جایگزین، رد یا متوقف کنید. نتیجه درمانی یا رشد قطعی تضمین نمی‌شود.",
            "reflection": "در پایان ماه بپرسید کدام تجربه جالب بود، چه چیزی دشوار بود و دوست دارید چه چیزی را با اختیار خودتان بعداً امتحان کنید."}
