"""Build the versioned, conservative exploration snapshot for a report."""

from app.application.services.activity_engine import recommend_activities, VERSION as ACTIVITY_VERSION
from app.application.services.exploration_engine import recommend_pathways, VERSION as EXPLORATION_VERSION
from app.application.services.growth_plan import build_growth_plan


def build_exploration_bundle(overview, quality, age, interests=(), practice_dimensions=(), max_minutes=None, available_materials=None, seed=None):
    activities = recommend_activities(overview, quality, age, interests=interests,
                                      practice_dimensions=practice_dimensions, max_minutes=max_minutes,
                                      available_materials=available_materials, allow_unverified_scores=True, seed=seed)
    return {
        "activity_version": ACTIVITY_VERSION,
        "pathway_version": EXPLORATION_VERSION,
        "activities": activities,
        "pathways": recommend_pathways(overview, quality, age, interests=interests, allow_unverified_scores=True, seed=seed),
        "plan": build_growth_plan(activities),
        "input_notice": "اطلاعات اختیاری خانواده فقط در صورت ارائه برای همین پیشنهاد استفاده می‌شوند. ارتباط‌های احتمالی با نمره صرفاً برای انتخاب تجربه هستند؛ کالیبراسیون و قدرت پیش‌بینی این پیشنهادها تأیید نشده است.",
    }
