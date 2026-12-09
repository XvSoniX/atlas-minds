"""Generate fictional, reproducible report samples for local review."""

import json
import math
from pathlib import Path

from app.application.dto import DimensionOverviewDTO
from app.application.services.parent_report_content import build_parent_content
from app.application.services.exploration_bundle import build_exploration_bundle
from app.application.services.report_analysis import build_report_analysis
from app.domain.dimensions import DIMENSION_REGISTRY


SCENARIOS = [
    ("balanced", "متعادل، ۸ ساله", [0.2, 0.15, 0.1, 0.05, 0.0], 0.3, 5, "INTERPRETABLE", 30, 0, 8),
    ("leader", "یک بُعد برجسته، ۱۲ ساله", [1.5, 0.3, 0.1, -0.6, -0.8], 0.25, 5, "INTERPRETABLE", 30, 0, 12),
    ("multiple", "چند بُعد بالا، ۱۶ ساله", [1.3, 1.1, 0.9, 0.0, -0.6], 0.3, 5, "INTERPRETABLE", 30, 0, 16),
    ("insufficient", "شواهد ناکافی، ۱۸ ساله", [1.0, 0.2, -0.2, 0.4, 0.0], 0.9, 1, "INSUFFICIENT", 4, 0, 18),
    ("caution", "کیفیت پایین، ۱۴ ساله", [1.5, 0.2, -0.5, 0.0, 0.3], 0.4, 4, "CAUTION", 16, 3, 14),
    ("algorithm", "ترتیب و مراحل برجسته، ۱۰ ساله", [0.0, 1.8, -0.8, -0.4, -0.2], 0.25, 6, "INTERPRETABLE", 30, 0, 10),
    ("problem", "حل مسئله برجسته، ۱۳ ساله", [-0.6, -0.2, 1.8, 0.0, -0.4], 0.25, 6, "INTERPRETABLE", 30, 0, 13),
    ("spatial", "درک فضایی برجسته، ۱۵ ساله", [-0.5, -0.2, 0.0, 1.8, -0.6], 0.25, 6, "INTERPRETABLE", 30, 0, 15),
    ("computational", "تفکر رایانشی برجسته، ۱۷ ساله", [-0.3, 0.0, -0.5, -0.2, 1.8], 0.25, 6, "INTERPRETABLE", 30, 0, 17),
]


def sample_reports():
    reports = []
    for key, title, scores, uncertainty, evidence, quality, answered, rapid, age in SCENARIOS:
        overview = []
        for (code, definition), score in zip(DIMENSION_REGISTRY.items(), scores):
            level = ("EXEMPLARY" if score >= 1.5 else "ADVANCED" if score >= 0.5
                     else "COMPETENT" if score >= -0.5 else "DEVELOPING" if score >= -1.5 else "BEGINNER")
            overview.append(DimensionOverviewDTO(
                dimension_code=code, dimension_name=definition.display_name_fa,
                ability_score=score, uncertainty=uncertainty,
                confidence_interval_low=round(max(-3, score - 1.96 * uncertainty), 2),
                confidence_interval_high=round(min(3, score + 1.96 * uncertainty), 2),
                percentile_rank=max(1, min(99, round((1 + math.erf(score / math.sqrt(2))) * 50))),
                evidence_count=evidence, interpretation_level=level,
            ))
        analysis = build_report_analysis(
            overview, answered=answered, duration_seconds=600, average_uncertainty=uncertainty,
            quality_status=quality, rapid_count=rapid,
        )
        content = build_parent_content(overview, quality, f"sample-{key}", analysis.technical_audit.claim_allowed)
        report = {
            "report_id": f"sample-{key}", "user_id": "fictional-student",
            "assessment_session_id": f"sample-{key}", "school_id": None, "school_name": None,
            "assessment_profile_id": 1, "completed_at": "2026-12-09T08:00:00Z",
            "total_answered_questions": answered, "total_duration_seconds": 600,
            "algorithm_version": "sample", "report_version": "2.2.0-parent-narrative",
            "report_mode": "RULE_BASED_ANALYTICAL", "clinician_review_status": "APPROVED",
            "reviewed_at": "2026-12-09T09:00:00Z", "clinician_notes": None,
            "quality_status": quality, "quality_reasons": [
                "نمونه آزمایشی؛ داده‌های این کارنامه واقعی نیستند."
            ],
            "ability_overview": [item.model_dump(mode="json") for item in overview],
            "strengths": [], "growth_areas": [],
            "confidence_audit": {
                "overall_confidence": "PRELIMINARY",
                "average_uncertainty": uncertainty, "coverage_summary": "نمونه آزمایشی",
                "limitations_notice": "این مقیاس هنجار جمعیتی یا تشخیص بالینی نیست.",
            },
            "dimension_narratives": [item.model_dump(mode="json") for item in analysis.narratives],
            "technical_audit": analysis.technical_audit.model_dump(mode="json"), "parent_content": content.model_dump(mode="json"),
            "student_name": "آرمان (نمونه ساختگی)",
            "student_age_at_assessment": age,
            "exploration": build_exploration_bundle(overview, quality, age),
            "general_summary": analysis.general_summary, "observed_highlights": [],
            "next_experiments": [], "recommendations": [], "anomaly_flags": [],
            "generated_at": "2026-12-09T09:00:00Z",
        }
        reports.append({"key": key, "title": title, "report": report})
    return reports


if __name__ == "__main__":
    project_root = Path(__file__).resolve().parents[2]
    output_path = project_root / "frontend/src/app/dev-panels/report-samples-phase3.json"
    output_path.write_text(json.dumps(sample_reports(), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Generated {len(SCENARIOS)} fictional reports: {output_path}")
