"""Exploratory synthetic length comparison using the actual selector and estimator."""

import argparse
import json
import random
import statistics
from pathlib import Path

from app.domain.dimensions import DIMENSION_REGISTRY
from app.engine.estimator import BaselineMultidimensionalEstimator, create_initial_ability_state
from app.engine.protocols import AssessmentContext, EvaluationResult, ItemParameterSnapshot
from app.engine.selector import CompositeHeuristicSelector
from app.engine.uncertainty import probability_3pl
from scripts.audit_question_bank import seed_items


def simulate(items, age, cap, seed, target_coverage=None):
    dimensions = list(DIMENSION_REGISTRY)
    pool = [ItemParameterSnapshot(question_id=index + 1, version=item.get("version", 1),
            dimensions=item["dimensions"], difficulty=item["difficulty"],
            discrimination=item.get("discrimination", 1.0), guessing=item.get("guessing", 0.25),
            min_age=item["min_age"], max_age=item["max_age"], exposure_limit=1000,
            exposure_count=0, is_active=item["is_active"] and item["status"] == "PUBLISHED",
            calibration_status=item["calibration_status"]) for index, item in enumerate(items)]
    rng = random.Random(seed)
    truth = {dimension: rng.uniform(-1.5, 1.5) for dimension in dimensions}
    state = create_initial_ability_state(target_dimensions=dimensions)
    selector = CompositeHeuristicSelector()
    estimator = BaselineMultidimensionalEstimator()
    answered = []
    reason = "MAX_QUESTIONS"
    while len(answered) < cap:
        context = AssessmentContext(session_id=f"synthetic-{seed}", student_id="synthetic", student_age=age,
            profile_code="simulation", target_dimensions=dimensions, current_ability=state,
            answered_question_ids=answered, response_history=[], elapsed_time_seconds=0,
            max_duration_seconds=0, min_questions=0, max_questions=cap, random_seed=seed)
        selection = selector.select(pool, context)
        if selection.selected_question_id is None:
            reason = "NO_ELIGIBLE_ITEMS"
            break
        item = pool[selection.selected_question_id - 1]
        weights = {dimension: max(0.0, float(item.dimensions.get(dimension, 0))) for dimension in dimensions}
        effective = sum(weights[dimension] * truth[dimension] for dimension in dimensions) / max(sum(weights.values()), 1e-9)
        probability = probability_3pl(effective, item.difficulty, item.discrimination, item.guessing)
        correct = rng.random() < probability
        response = EvaluationResult(is_correct=correct, score=float(correct), response_time_ms=30000,
                                    raw_answer={}, evaluator_version="synthetic")
        state = estimator.estimate(state, response, item, context)
        answered.append(item.question_id)
        if target_coverage and all(state.dimension_coverage.get(dim, 0) >= target_coverage for dim in dimensions):
            reason = "TARGET_COVERAGE_REACHED"
            break
    return {"age": age, "cap": cap, "target_coverage": target_coverage, "reason": reason,
            "answered": len(answered), "coverage": state.dimension_coverage, "uncertainty": state.uncertainty,
            "mean_absolute_error": round(statistics.mean(abs(state.dimension_scores[dim] - truth[dim]) for dim in dimensions), 4)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seed-file", type=Path, required=True)
    parser.add_argument("--replicates", type=int, default=3)
    args = parser.parse_args()
    if args.replicates < 1:
        parser.error("replicates must be positive")
    items = seed_items(args.seed_file, assume_eligible=True)
    scenarios = [(20, None), (30, None), (40, None), (85, 17)]
    runs = [simulate(items, age, cap, 1000 + replicate, target)
            for age in (8, 13, 18) for cap, target in scenarios for replicate in range(args.replicates)]
    print(json.dumps({"source": "seed file; synthetic responses; items assumed eligible", "warning": "not validation; actual publication, time, fatigue, exposure, real response distributions and calibration uncertainty are not simulated", "runs": runs}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
