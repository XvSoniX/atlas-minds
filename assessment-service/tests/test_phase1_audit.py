import json

from scripts.audit_question_bank import audit_items, seed_items
from scripts.simulate_length_scenarios import simulate


def item(status="PUBLISHED", active=True, minimum=8, maximum=12):
    return {"status": status, "is_active": active, "calibration_status": "UNCALIBRATED",
            "difficulty": 0.0, "min_age": minimum, "max_age": maximum,
            "dimensions": {"logical_reasoning": 0.8, "algorithmic_thinking": 0.05}}


def test_inventory_excludes_unpublished_inactive_and_low_weight():
    result = audit_items([item(), item(status="DRAFT"), item(active=False)], "test")
    cell = next(entry for entry in result["inventory"] if entry["age"] == 8)
    assert cell["dimension"] == "logical_reasoning"
    assert cell["items"] == 1 and cell["weight_sum"] == 0.8
    assert not any(entry["age"] == 13 for entry in result["inventory"])
    assert result["counts"]["publication:DRAFT"] == 1
    assert next(entry for entry in result["planning"] if entry["age"] == 8 and entry["dimension"] == "logical_reasoning")["shortfall"] == 33


def test_simulation_is_deterministic_and_exposes_pool_exhaustion():
    first = simulate([item()], 8, 20, 42, 17)
    assert first == simulate([item()], 8, 20, 42, 17)
    assert first["reason"] == "NO_ELIGIBLE_ITEMS"
    assert first["answered"] == 1
    assert first["coverage"]["logical_reasoning"] == 1


def test_seed_does_not_assume_drafts_are_published(tmp_path):
    path = tmp_path / "questions.json"
    path.write_text(json.dumps({"questions": [{"dimensions": {}}]}), encoding="utf-8")
    assert seed_items(path)[0]["status"] == "DRAFT"
    assert seed_items(path)[0]["is_active"] is False
    assert seed_items(path, assume_eligible=True)[0]["status"] == "PUBLISHED"
