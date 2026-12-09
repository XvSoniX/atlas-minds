"""Read-only inventory of eligible assessment items; no item contents are exported."""

import argparse
import asyncio
import json
from collections import Counter
from pathlib import Path

from sqlalchemy import select

from app.domain.dimensions import DIMENSION_REGISTRY


def audit_items(items, source, target_coverage=17, planned_sessions=2):
    if target_coverage < 1 or planned_sessions < 1:
        raise ValueError("coverage and planned sessions must be positive")
    counts = Counter()
    cells = {}
    for item in items:
        counts[f"publication:{item['status']}"] += 1
        counts[f"calibration:{item['calibration_status']}"] += 1
        counts[f"review:{item.get('review_status', 'UNKNOWN')}"] += 1
        if not item["is_active"] or item["status"] != "PUBLISHED":
            continue
        difficulty = item["difficulty"]
        band = "low" if difficulty < -0.5 else "high" if difficulty > 0.5 else "middle"
        for age in range(max(8, item["min_age"]), min(18, item["max_age"]) + 1):
            for dimension in DIMENSION_REGISTRY:
                weight = float(item["dimensions"].get(dimension, 0))
                if weight < 0.1:
                    continue
                key = (age, dimension, band, item["calibration_status"])
                cell = cells.setdefault(key, {"items": 0, "weight_sum": 0.0})
                cell["items"] += 1
                cell["weight_sum"] += weight
    inventory = []
    totals = Counter()
    for (age, dimension, band, calibration), value in sorted(cells.items()):
        totals[(age, dimension)] += value["items"]
        inventory.append({"age": age, "dimension": dimension, "difficulty_band": band,
                          "calibration_status": calibration, "items": value["items"],
                          "weight_sum": round(value["weight_sum"], 3)})
    planning_minimum = target_coverage * planned_sessions
    planning = [{"age": age, "dimension": dimension, "eligible_items": totals[(age, dimension)],
                 "illustrative_minimum": planning_minimum,
                 "shortfall": max(0, planning_minimum - totals[(age, dimension)])}
                for age in range(8, 19) for dimension in DIMENSION_REGISTRY]
    return {"source": source, "scope": "inventory, not psychometric validation", "total_records": len(items),
            "counts": dict(sorted(counts.items())), "coverage_threshold": 0.1,
            "planning_assumptions": {"coverage_per_dimension": target_coverage, "nonoverlapping_sessions": planned_sessions,
                                     "warning": "illustrative lower bound only; multidimensional overlap, exposure and calibration require separate validation"},
            "inventory": inventory, "planning": planning}


def seed_items(path, assume_eligible=False):
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    return [{**item, "is_active": item.get("is_active", assume_eligible),
             "status": item.get("status", "PUBLISHED" if assume_eligible else "DRAFT"),
             "calibration_status": item.get("calibration_status", "UNCALIBRATED")}
            for item in data["questions"]]


async def database_items(profile_id):
    from app.infrastructure.persistence.database import AsyncSessionLocal, engine
    from app.infrastructure.persistence.models.profile import ProfileQuestionAssociationModel
    from app.infrastructure.persistence.models.question import QuestionModel

    try:
        async with AsyncSessionLocal() as session:
            query = select(QuestionModel).join(ProfileQuestionAssociationModel).where(
                ProfileQuestionAssociationModel.profile_id == profile_id,
                ProfileQuestionAssociationModel.is_active.is_(True),
            )
            questions = (await session.scalars(query)).unique().all()
            items = []
            for question in questions:
                version = question.get_active_version() or question.get_latest_version()
                if version is None:
                    continue
                items.append({"is_active": question.is_active, "status": version.status, "review_status": question.review_status,
                              "calibration_status": version.calibration_status, "difficulty": version.difficulty,
                              "min_age": version.min_age, "max_age": version.max_age,
                              "dimensions": version.dimensions or {}})
            return items
    finally:
        await engine.dispose()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--seed", type=Path)
    source.add_argument("--profile-id", type=int)
    parser.add_argument("--coverage", type=int, default=17)
    parser.add_argument("--sessions", type=int, default=2)
    args = parser.parse_args()
    items = seed_items(args.seed) if args.seed else asyncio.run(database_items(args.profile_id))
    label = "seed file (not live database)" if args.seed else f"database profile {args.profile_id}"
    print(json.dumps(audit_items(items, label, args.coverage, args.sessions), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
