"""Validation tests for the AtlasMinds question bank in data/sample_questions.json."""

import json
from collections import Counter, defaultdict
from pathlib import Path

import pytest

from app.domain.dimensions import DIMENSION_REGISTRY, DimensionsVector

DATA_FILE = Path(__file__).resolve().parent.parent / "data" / "sample_questions.json"
AGE_BANDS = [(8, 12), (12, 14), (14, 18)]


@pytest.fixture(scope="module")
def question_bank():
    with open(DATA_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


def test_question_bank_total_matches_count(question_bank):
    questions = question_bank["questions"]
    assert question_bank["total"] == len(questions)
    assert len(questions) >= 300


def test_no_duplicate_codes_or_contents(question_bank):
    questions = question_bank["questions"]
    codes = [q["code"] for q in questions]
    assert len(codes) == len(set(codes)), "Duplicate question codes found"

    contents = [q["content"].strip() for q in questions]
    assert len(contents) == len(set(contents)), "Duplicate question contents found"


def test_question_schema_and_irt_parameters(question_bank):
    expected_dims = set(DIMENSION_REGISTRY.keys())
    for q in question_bank["questions"]:
        code = q["code"]
        assert q["question_type"] == "MULTIPLE_CHOICE", code
        assert q["version"] == 1, code
        assert q["status"] == "PUBLISHED", code
        assert q["calibration_status"] == "UNCALIBRATED", code
        assert q["exposure_limit"] == 100, code

        options = q["options"]
        assert len(options) == 4, code
        assert [o["key"] for o in options] == ["A", "B", "C", "D"], code
        assert [o["order"] for o in options] == [1, 2, 3, 4], code
        texts = [o["text"].strip() for o in options]
        assert all(texts) and len(set(texts)) == 4, code
        assert q["correct_answer"] in {"A", "B", "C", "D"}, code

        assert -2.2 <= q["difficulty"] <= 2.2, code
        assert 0.85 <= q["discrimination"] <= 1.85, code
        assert q["guessing"] == 0.25, code
        assert 30 <= q["estimated_time"] <= 90, code
        assert (q["min_age"], q["max_age"]) in AGE_BANDS, code
        assert q.get("explanation", "").strip(), code

        dims = q["dimensions"]
        assert set(dims.keys()) == expected_dims, code
        vec = DimensionsVector.model_validate(dims)
        dom_dim = vec.dominant_dimension()
        assert dom_dim is not None and vec.get_weight(dom_dim) >= 0.70, code

        if dom_dim == "spatial_reasoning":
            assert q.get("diagram", "").strip(), f"{code}: spatial question missing diagram"


def test_age_band_and_dimension_balance(question_bank):
    counts = defaultdict(Counter)
    levels = defaultdict(lambda: defaultdict(set))

    for q in question_bank["questions"]:
        band = (q["min_age"], q["max_age"])
        dom = max(q["dimensions"].items(), key=lambda x: x[1])[0]
        counts[band][dom] += 1
        b = q["difficulty"]
        lvl = "easy" if b < -0.5 else ("medium" if b <= 0.5 else "hard")
        levels[band][dom].add(lvl)

    for band in AGE_BANDS:
        for dim in DIMENSION_REGISTRY:
            assert counts[band][dim] >= 20, f"Low count for {band} x {dim}: {counts[band][dim]}"
            assert levels[band][dim] == {"easy", "medium", "hard"}, (
                f"Missing difficulty tier for {band} x {dim}: {levels[band][dim]}"
            )


def test_correct_answer_distribution_is_balanced(question_bank):
    ans_counts = Counter(q["correct_answer"] for q in question_bank["questions"])
    total = len(question_bank["questions"])
    for key in ["A", "B", "C", "D"]:
        ratio = ans_counts[key] / total
        assert 0.20 <= ratio <= 0.30, f"Imbalanced answer key {key}: {ans_counts[key]}/{total}"
