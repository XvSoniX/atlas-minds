from app.application.dto import DimensionOverviewDTO
from app.application.services.activity_engine import ACTIVITIES, recommend_activities
from app.application.services.exploration_engine import PATHWAYS, recommend_pathways
from app.application.services.growth_plan import build_growth_plan
from scripts.generate_report_samples import sample_reports


def overview(score=1.2, evidence=6, uncertainty=0.3):
    return [DimensionOverviewDTO(dimension_code="logical_reasoning", dimension_name="استدلال منطقی",
                                 ability_score=score, uncertainty=uncertainty,
                                 evidence_count=evidence, interpretation_level="ADVANCED")]


def test_unvalidated_and_poor_quality_are_general():
    assert all(path["general"] for path in recommend_pathways(overview(), "INTERPRETABLE", 10))
    assert all(path["general"] for path in recommend_pathways(overview(), "CAUTION", 10, interests=("data",), calibrated=True))
    assert all(not item["personalized"] for item in recommend_activities(overview(), "INSUFFICIENT", 10, interests=("data",), calibrated=True))


def test_catalog_entries_are_unique_and_cover_dimensions_by_age():
    assert len({activity.code for activity in ACTIVITIES}) == len(ACTIVITIES)
    assert len({path.code for path in PATHWAYS}) == len(PATHWAYS)
    dimensions = {"logical_reasoning", "algorithmic_thinking", "problem_solving", "spatial_reasoning", "computational_thinking"}
    for age in range(8, 19):
        for dimension in dimensions:
            choices = [activity for activity in ACTIVITIES if activity.min_age <= age <= activity.max_age and activity.dimension == dimension]
            assert len(choices) >= 2
            assert all(activity.example and activity.question and activity.safety for activity in choices)


def test_every_pathway_is_reachable_in_a_valid_scenario():
    reached = set()
    dimensions = [DimensionOverviewDTO(dimension_code=code, dimension_name=code, ability_score=0.5,
                                       uncertainty=0.3, evidence_count=6, interpretation_level="COMPETENT")
                  for code in ("logical_reasoning", "algorithmic_thinking", "problem_solving", "spatial_reasoning", "computational_thinking")]
    for index in range(500):
        paths = recommend_pathways(dimensions, "INTERPRETABLE", 12, calibrated=True, seed=f"session-{index}")
        reached.update(path["code"] for path in paths if not path["general"])
    assert reached == {path.code for path in PATHWAYS}


def test_every_activity_is_reachable_with_a_valid_age():
    reached = set()
    for age in range(8, 19):
        reached.update(item["code"] for item in recommend_activities([], "INSUFFICIENT", age, seed="session"))
    assert reached == {activity.code for activity in ACTIVITIES}
    assert len(ACTIVITIES) >= 40


def test_seeded_tie_break_is_stable_but_varies_across_sessions():
    first = recommend_pathways([], "INSUFFICIENT", 12, seed="first")
    assert first == recommend_pathways([], "INSUFFICIENT", 12, seed="first")
    assert len({tuple(item["code"] for item in recommend_pathways([], "INSUFFICIENT", 12, seed=str(index))) for index in range(20)}) > 1


def test_calibrated_results_and_explicit_preferences_are_explainable():
    paths = recommend_pathways(overview(), "INTERPRETABLE", 10, interests=("data",), calibrated=True)
    assert paths[0]["code"] == "data"
    assert "۶" in paths[0]["reason"] or "6" in paths[0]["reason"]
    assert "data" in paths[0]["reason"]
    assert all(path["limitation"] and path["unmeasured"] for path in paths)


def test_age_time_and_material_constraints_and_unknown_age():
    assert not recommend_pathways(overview(), "INTERPRETABLE", None)
    assert not recommend_activities(overview(), "INTERPRETABLE", 7)
    teens = recommend_activities(overview(), "INTERPRETABLE", 17, max_minutes=15, available_materials=set())
    assert teens and all(item["code"].startswith("teen-") and item["minutes"] <= 15 for item in teens)
    assert not recommend_activities(overview(), "INTERPRETABLE", 17, max_minutes=1)
    assert all(item["example"] and item["question"] and item["safety"] for item in teens)


def test_plan_never_invents_an_activity_and_is_deterministic():
    activities = recommend_activities(overview(), "INTERPRETABLE", 12)
    plan = build_growth_plan(activities)
    assert plan == build_growth_plan(activities)
    assert len(plan["weeks"]) == 4
    assert all(week["activity"] in activities for week in plan["weeks"])
    assert all(week["activity"] is None for week in build_growth_plan([])["weeks"])


def test_unreliable_values_do_not_personalize():
    for item in (overview(evidence=1), overview(uncertainty=float("nan")), overview(score=float("nan"))):
        assert all(path["general"] for path in recommend_pathways(item, "INTERPRETABLE", 12, calibrated=True))


def test_unverified_score_opt_in_is_exploratory_and_quality_gated():
    paths = recommend_pathways(overview(), "INTERPRETABLE", 12, allow_unverified_scores=True)
    assert any(not path["general"] for path in paths)
    assert all(path["limitation"] for path in paths)
    assert all(path["general"] for path in recommend_pathways(overview(), "CAUTION", 12, allow_unverified_scores=True))
    growth = overview(score=-1.0)
    activities = recommend_activities(growth, "INTERPRETABLE", 12, allow_unverified_scores=True)
    assert activities[0]["dimension"] == "logical_reasoning"


def test_pathways_are_bounded_traceable_and_not_exclusionary():
    assert len(PATHWAYS) >= 15
    for score in (-2.0, 0.0, 2.0):
        paths = recommend_pathways(overview(score=score), "INTERPRETABLE", 12, allow_unverified_scores=True)
        assert len(paths) == 3
        assert all("استدلال منطقی" in path["reason"] for path in paths if not path["general"])
        assert all("برآورد" in path["reason"] for path in paths if not path["general"])
    assert len(recommend_pathways(overview(), "INSUFFICIENT", 12)) == 3


def test_different_dimension_profiles_can_produce_different_pathways():
    logical = overview()
    spatial = [DimensionOverviewDTO(dimension_code="spatial_reasoning", dimension_name="استدلال فضایی",
                                    ability_score=1.2, uncertainty=0.3,
                                    evidence_count=6, interpretation_level="ADVANCED")]
    logical_paths = recommend_pathways(logical, "INTERPRETABLE", 12, allow_unverified_scores=True)
    spatial_paths = recommend_pathways(spatial, "INTERPRETABLE", 12, allow_unverified_scores=True)
    assert [path["code"] for path in logical_paths] != [path["code"] for path in spatial_paths]


def test_all_supported_ages_and_session_quality_combinations():
    for age in range(8, 19):
        for quality in ("INTERPRETABLE", "CAUTION", "INSUFFICIENT"):
            activities = recommend_activities(overview(), quality, age, max_minutes=15, available_materials=set(), allow_unverified_scores=True)
            paths = recommend_pathways(overview(), quality, age, interests=("data",), allow_unverified_scores=True)
            assert activities and all(item["minutes"] <= 15 for item in activities)
            assert all(item["code"].startswith("teen-") == (age >= 16) for item in activities)
            assert all(item["safety"] and item["example"] and item["question"] for item in activities)
            assert all(path["limitation"] and path["unmeasured"] for path in paths)
            if quality != "INTERPRETABLE":
                assert all(path["general"] for path in paths)
                assert all(not item["personalized"] for item in activities)


def test_five_fictional_samples_include_age_and_conservative_confidence():
    samples = sample_reports()
    assert len(samples) == 9 + 40 + len(PATHWAYS)
    assert {sample["report"]["student_age_at_assessment"] for sample in samples} == set(range(8, 19))
    assert all(sample["report"]["confidence_audit"]["overall_confidence"] == "PRELIMINARY" for sample in samples)
    for sample in samples:
        report = sample["report"]
        assert len(report["exploration"]["plan"]["weeks"]) == 4
        if report["quality_status"] != "INTERPRETABLE":
            assert all(path["general"] for path in report["exploration"]["pathways"])
    assert {path["code"] for sample in samples for path in sample["report"]["exploration"]["pathways"]} == {path.code for path in PATHWAYS}
    assert {activity["code"] for sample in samples for activity in sample["report"]["exploration"]["activities"]} == {activity.code for activity in ACTIVITIES}
