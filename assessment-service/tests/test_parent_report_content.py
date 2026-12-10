from app.application.dto import DimensionOverviewDTO
from app.application.services.parent_report_content import CONTENT, build_parent_content
from app.application.dto import AssessmentReportDTO
from scripts.generate_report_samples import sample_reports
from app.application.services.report_content_extensions import DIMENSION_EXAMPLES, NARRATIVE_VARIANTS
from app.application.services.narrative_bank import NARRATIVE_BANK
from app.application.services.interest_catalog import INTERESTS


def dimension(code, score, uncertainty=0.3, evidence=5, level="COMPETENT"):
    return DimensionOverviewDTO(
        dimension_code=code, dimension_name=code, ability_score=score,
        uncertainty=uncertainty, confidence_interval_low=score - 1.96 * uncertainty,
        confidence_interval_high=score + 1.96 * uncertainty, percentile_rank=50,
        evidence_count=evidence, interpretation_level=level,
    )


def test_content_is_stable_and_based_on_eligible_leader():
    overview = [dimension(code, 1.5 if index == 0 else -0.5, level="ADVANCED" if index == 0 else "DEVELOPING")
                for index, code in enumerate(CONTENT)]
    first = build_parent_content(overview, "INTERPRETABLE", "session-1", True)
    second = build_parent_content(overview, "INTERPRETABLE", "session-1", True)
    assert first == second
    assert len(first.dimensions) == 5
    assert len(first.activities) == 10
    assert first.strengths and first.careers and first.interests
    assert all(activity.dimension_code in CONTENT for activity in first.activities)


def test_low_quality_and_sparse_dimensions_do_not_generate_personalized_claims():
    overview = [dimension(code, 1.5, evidence=1, level="ADVANCED") for code in CONTENT]
    result = build_parent_content(overview, "CAUTION", "session-2", True)
    assert not result.strengths
    assert not result.growth_areas
    assert not result.activities
    assert not result.careers
    assert not result.interests
    assert all("احتیاط" in item.confidence for item in result.dimensions)


def test_tied_profile_has_no_career_or_fabricated_strength():
    overview = [dimension(code, 0.1) for code in CONTENT]
    result = build_parent_content(overview, "INTERPRETABLE", "session-3", False)
    assert not result.strengths
    assert not result.careers
    assert "غالب" in result.summary


def test_each_dimension_can_drive_its_own_content_and_exploration():
    for leader_code in CONTENT:
        overview = [
            dimension(code, 1.5 if code == leader_code else -0.5,
                      level="ADVANCED" if code == leader_code else "DEVELOPING")
            for code in CONTENT
        ]
        result = build_parent_content(overview, "INTERPRETABLE", "profile-" + leader_code, True)
        assert leader_code in result.strengths[0]
        assert len(result.careers) == 4
        assert len(result.interests) == 2
        assert result.careers[0].title == CONTENT[leader_code]["careers"][0][0]


def test_one_sparse_dimension_is_not_selected_for_targeted_practice():
    codes = list(CONTENT)
    overview = [dimension(code, -1.0 if index == 0 else 0.2,
                          evidence=1 if index == 0 else 5,
                          level="DEVELOPING" if index == 0 else "COMPETENT")
                for index, code in enumerate(codes)]
    result = build_parent_content(overview, "INTERPRETABLE", "partial", False)
    assert codes[0] not in [activity.dimension_code for activity in result.activities]
    assert not result.growth_areas


def test_generated_sample_profiles_are_coherent_and_match_contract():
    reports = {sample["key"]: sample["report"] for sample in sample_reports()}
    assert {"balanced", "leader", "multiple", "insufficient", "caution", "algorithm", "problem", "spatial", "computational"} <= set(reports)
    assert {item.title for report in reports.values() for item in AssessmentReportDTO.model_validate(report).parent_content.interests} == {item[0] for options in INTERESTS.values() for item in options}
    for key, report in reports.items():
        parsed = AssessmentReportDTO.model_validate(report)
        content = parsed.parent_content
        assert content is not None and len(content.dimensions) == 5
        assert len({item.dimension_code for item in content.dimensions}) == 5
        assert parsed.model_dump(mode="json")["parent_content"] == report["parent_content"]
        eligible = {item.dimension_code for item in parsed.ability_overview
                    if parsed.quality_status == "INTERPRETABLE" and item.evidence_count >= 3 and item.uncertainty <= 0.75}
        assert all(activity.dimension_code in eligible for activity in content.activities)
        assert parsed.quality_status == "INTERPRETABLE" or not (content.strengths or content.growth_areas or content.careers)
        if key in {"balanced", "multiple", "insufficient", "caution"}:
            assert not content.careers
    assert not reports["balanced"]["parent_content"]["strengths"]
    assert len(reports["leader"]["parent_content"]["careers"]) == 4
    assert len(reports["multiple"]["parent_content"]["strengths"]) == 2
    assert "غالب" in reports["multiple"]["parent_content"]["summary"]
    assert not reports["insufficient"]["parent_content"]["activities"]
    assert not reports["caution"]["parent_content"]["activities"]
    assert sample_reports() == sample_reports()


def test_interpretations_are_dimension_specific_and_follow_level():
    codes = list(CONTENT)
    for level in ("ADVANCED", "COMPETENT", "DEVELOPING"):
        result = build_parent_content([dimension(code, 0.2, level=level) for code in codes],
                                      "INTERPRETABLE", "specific", False)
        assert len({item.observation for item in result.dimensions}) == len(codes)
    high = build_parent_content([dimension(codes[0], 1.0, level="ADVANCED")], "INTERPRETABLE", "specific", False)
    low = build_parent_content([dimension(codes[0], -1.0, level="DEVELOPING")], "INTERPRETABLE", "specific", False)
    assert high.dimensions[0].observation != low.dimensions[0].observation


def test_family_narrative_covers_each_dimension_and_score_band():
    code = list(CONTENT)[0]
    readings = []
    for score in (-2.0, -1.0, 0.0, 1.0, 2.0):
        content = build_parent_content([dimension(code, score)], "INTERPRETABLE", "narrative", False)
        readings.append(content.narrative[2])
    assert len(set(readings)) == 5
    for sample in sample_reports():
        report = sample["report"]
        paragraphs = report["parent_content"]["narrative"]
        assert len(paragraphs) == 8
        for item in report["ability_overview"]:
            assert any(item["dimension_name"] in paragraph for paragraph in paragraphs)
        if report["quality_status"] != "INTERPRETABLE":
            assert all("کافی نیست" in paragraph for paragraph in paragraphs[2:7])


def test_activity_count_and_order_follow_evidence_and_score():
    code = list(CONTENT)[0]
    sparse = build_parent_content([dimension(code, -0.5, evidence=2)], "INTERPRETABLE", "activities", False)
    modest = build_parent_content([dimension(code, -0.5, evidence=3)], "INTERPRETABLE", "activities", False)
    negative = build_parent_content([dimension(code, -0.5, evidence=5)], "INTERPRETABLE", "activities", False)
    positive = build_parent_content([dimension(code, 0.5, evidence=5)], "INTERPRETABLE", "activities", False)
    assert len(sparse.activities) == 0
    assert len(modest.activities) == 1
    assert len(negative.activities) == len(positive.activities) == 2
    assert negative.activities[0].title != positive.activities[0].title
    assert not build_parent_content([dimension(code, 1.0)], "CAUTION", "activities", False).activities


def test_all_dimensions_have_distinct_five_band_narratives():
    for code in CONTENT:
        paragraphs = [build_parent_content([dimension(code, score)], "INTERPRETABLE", "same-session", False).narrative[2]
                      for score in (-2.0, -1.0, 0.0, 1.0, 2.0)]
        assert len(set(paragraphs)) == 5
        assert all(code in paragraph for paragraph in paragraphs)


def test_extended_content_covers_all_dimensions_and_score_bands():
    assert set(DIMENSION_EXAMPLES) == set(NARRATIVE_VARIANTS) == set(CONTENT)
    for code in CONTENT:
        assert len(DIMENSION_EXAMPLES[code]) >= 5
        assert len(NARRATIVE_VARIANTS[code]) == len(NARRATIVE_BANK[code]) == 5
        assert all(len(reading) == 2 and all(reading) for reading in NARRATIVE_VARIANTS[code])
        assert all(new != old for new, old in zip(NARRATIVE_VARIANTS[code], NARRATIVE_BANK[code]))


def test_narrative_variants_are_stable_and_both_reachable():
    for code in CONTENT:
        item = dimension(code, 1.0)
        readings = {build_parent_content([item], "INTERPRETABLE", f"session-{index}", False).narrative[2]
                    for index in range(30)}
        assert any(NARRATIVE_BANK[code][3][0] in reading for reading in readings)
        assert any(NARRATIVE_VARIANTS[code][3][0] in reading for reading in readings)


def test_all_non_vocational_interests_are_reachable():
    assert sum(len(items) for items in INTERESTS.values()) >= 40
    for code, options in INTERESTS.items():
        overview = [dimension(item, 2.0 if item == code else -1.0,
                              level="ADVANCED" if item == code else "DEVELOPING") for item in CONTENT]
        selected = set()
        for index in range(100):
            content = build_parent_content(overview, "INTERPRETABLE", f"session-{index}", True)
            selected.update(item.title for item in content.interests)
        assert selected == {item[0] for item in options}
