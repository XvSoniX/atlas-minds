from app.application.dto import DimensionOverviewDTO
from app.application.services.report_analysis import build_report_analysis


def _item(code: str, name: str, score: float, uncertainty: float, evidence: int, level: str) -> DimensionOverviewDTO:
    return DimensionOverviewDTO(
        dimension_code=code,
        dimension_name=name,
        ability_score=score,
        uncertainty=uncertainty,
        confidence_interval_low=round(max(-3.0, score - 1.96 * uncertainty), 2),
        confidence_interval_high=round(min(3.0, score + 1.96 * uncertainty), 2),
        percentile_rank=60,
        evidence_count=evidence,
        interpretation_level=level,
    )


def test_stable_gap_explains_the_leading_dimension_without_clinical_labels():
    overview = [
        _item("logical_reasoning", "استدلال منطقی", 1.4, 0.3, 5, "ADVANCED"),
        _item("algorithmic_thinking", "تفکر الگوریتمی", 0.2, 0.4, 4, "COMPETENT"),
        _item("problem_solving", "حل مسئله", -0.4, 0.4, 4, "COMPETENT"),
        _item("spatial_reasoning", "استدلال فضایی", -0.8, 0.5, 3, "DEVELOPING"),
        _item("computational_thinking", "تفکر رایانشی", 0.1, 0.4, 4, "COMPETENT"),
    ]
    analysis = build_report_analysis(
        overview,
        answered=18,
        duration_seconds=640,
        average_uncertainty=0.4,
        quality_status="INTERPRETABLE",
        rapid_count=0,
    )
    blob = analysis.general_summary + analysis.technical_audit.ranking_explanation
    assert analysis.technical_audit.claim_allowed is True
    assert "استدلال منطقی" in analysis.technical_audit.claim_title
    assert "1.96" in analysis.technical_audit.dimensions[0].steps[2].detail
    for banned in ("IQ", "ADHD", "ضریب هوش", "correct_answer"):
        assert banned not in blob


def test_overlapping_interval_does_not_claim_a_stable_strength():
    overview = [
        _item("logical_reasoning", "استدلال منطقی", 0.4, 0.9, 2, "COMPETENT"),
        _item("algorithmic_thinking", "تفکر الگوریتمی", 0.2, 0.9, 2, "COMPETENT"),
    ]
    analysis = build_report_analysis(
        overview,
        answered=4,
        duration_seconds=80,
        average_uncertainty=0.9,
        quality_status="CAUTION",
        rapid_count=2,
    )
    assert analysis.technical_audit.claim_allowed is False
    assert "صادر نشد" in analysis.technical_audit.ranking_explanation
