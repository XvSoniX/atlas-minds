"""Admin question bank: students are forbidden, the list hides the answer key."""
import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.main import app
from app.config import settings
from app.infrastructure.persistence.base import Base
from app.infrastructure.persistence.database import get_db_session
from app.infrastructure.security.jwt import get_current_user, AuthenticatedUser


@pytest_asyncio.fixture
async def admin_client():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)

    async def override_db():
        async with factory() as session:
            yield session

    app.dependency_overrides[get_db_session] = override_db
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        yield client
    app.dependency_overrides.clear()
    await engine.dispose()


def _payload(code: str = "Q-ADMIN-001") -> dict:
    return {
        "code": code,
        "content": "کدام کارت بعد از دو گام است؟",
        "options": [
            {"key": "A", "text": "خانه"},
            {"key": "B", "text": "توپ"},
        ],
        "correct_answer": "B",
        "dimensions": {"logical_reasoning": 1.0},
        "difficulty": 0.1,
        "discrimination": 1.0,
        "min_age": 8,
        "max_age": 12,
    }


@pytest.mark.asyncio
async def test_student_cannot_list_or_create_questions(admin_client: AsyncClient):
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser("student-1", ["ROLE_USER"])
    listed = await admin_client.get("/api/v1/assessments/admin/questions")
    created = await admin_client.post("/api/v1/assessments/admin/questions", json=_payload())
    assert listed.status_code == 403
    assert created.status_code == 403
    assert "correct_answer" not in listed.text


@pytest.mark.asyncio
async def test_admin_creates_pending_question_without_leaking_the_key(admin_client: AsyncClient):
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser("admin-1", ["ROLE_ADMIN"])
    created = await admin_client.post("/api/v1/assessments/admin/questions", json=_payload())
    assert created.status_code == 201
    body = created.json()
    assert body["is_active"] is False
    assert body["review_status"] == "PENDING"
    assert body["status"] == "DRAFT"
    assert body["content"] == "کدام کارت بعد از دو گام است؟"
    assert body["min_age"] == 8
    assert body["max_age"] == 12
    assert "correct_answer" not in body

    listed = await admin_client.get("/api/v1/assessments/admin/questions")
    assert listed.status_code == 200
    rows = listed.json()
    assert len(rows) == 1
    assert rows[0]["code"] == "Q-ADMIN-001"
    assert "correct_answer" not in listed.text

    inactive = rows[0]["id"]
    activated = await admin_client.post(f"/api/v1/assessments/admin/questions/{inactive}/activate")
    assert activated.status_code == 409


@pytest.mark.asyncio
async def test_admin_updates_version_and_toggles_active_without_leaking_answer(admin_client: AsyncClient):
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser("admin-1", ["ROLE_ADMIN"])
    created = await admin_client.post("/api/v1/assessments/admin/questions", json=_payload())
    assert created.status_code == 201
    question_id = created.json()["id"]
    update = _payload()
    update.pop("correct_answer")
    update["content"] = "متن بازبینی‌شده"
    edited = await admin_client.put(f"/api/v1/assessments/admin/questions/{question_id}", json=update)
    assert edited.status_code == 200
    assert edited.json()["version"] == 2
    assert edited.json()["content"] == "متن بازبینی‌شده"
    assert edited.json()["review_status"] == "PENDING"
    assert "correct_answer" not in edited.text

    disabled = await admin_client.put(f"/api/v1/assessments/admin/questions/{question_id}/active", json={"active": False})
    assert disabled.status_code == 200
    assert disabled.json()["is_active"] is False
    listed = await admin_client.get("/api/v1/assessments/admin/questions")
    assert listed.json()[0]["version"] == 2
    assert listed.json()[0]["is_active"] is False
    assert "correct_answer" not in listed.text


@pytest.mark.asyncio
async def test_age_band_filter_and_review_sync_transitions(admin_client: AsyncClient, monkeypatch):
    monkeypatch.setattr(settings, "INTERNAL_SERVICE_TOKEN", "atlasminds-internal-sync-token")
    async def allow_clinician(user, credentials):
        return None
    monkeypatch.setattr("app.api.v1.endpoints.admin_questions.require_current_clinical_role", allow_clinician)
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser("admin-1", ["ROLE_ADMIN"])
    p1 = _payload("Q-BAND-A")
    p1["min_age"], p1["max_age"] = 8, 12
    p2 = _payload("Q-BAND-B")
    p2["min_age"], p2["max_age"] = 12, 14
    p3 = _payload("Q-BAND-C")
    p3["min_age"], p3["max_age"] = 14, 18

    assert (await admin_client.post("/api/v1/assessments/admin/questions", json=p1)).status_code == 201
    assert (await admin_client.post("/api/v1/assessments/admin/questions", json=p2)).status_code == 201
    assert (await admin_client.post("/api/v1/assessments/admin/questions", json=p3)).status_code == 201

    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser("clinician-1", ["ROLE_COUNSELOR"])
    band_a = await admin_client.get("/api/v1/assessments/admin/questions?min_age=8&max_age=12")
    assert band_a.status_code == 200
    assert [row["code"] for row in band_a.json()] == ["Q-BAND-A"]

    band_b = await admin_client.get("/api/v1/assessments/admin/questions?min_age=12&max_age=14")
    assert band_b.status_code == 200
    assert [row["code"] for row in band_b.json()] == ["Q-BAND-B"]

    # Sync REJECTED -> inactive + ARCHIVED
    rej = await admin_client.post(
        "/api/v1/assessments/admin/questions/review-sync",
        headers={"X-Internal-Service-Token": "atlasminds-internal-sync-token"},
        json={"question_code": "Q-BAND-A", "decision": "REJECTED", "comment": "Out of scope"},
    )
    assert rej.status_code == 200
    assert rej.json()["is_active"] is False
    assert rej.json()["status"] == "ARCHIVED"

    mismatch = await admin_client.post(
        "/api/v1/assessments/admin/questions/review-sync",
        headers={"X-Internal-Service-Token": "atlasminds-internal-sync-token"},
        json={"question_code": "Q-BAND-A", "decision": "ACCEPTED", "target_version": "2.0"},
    )
    assert mismatch.status_code == 409

    # Sync NEEDS_REVISION -> inactive + DRAFT
    rev = await admin_client.post(
        "/api/v1/assessments/admin/questions/review-sync",
        headers={"X-Internal-Service-Token": "atlasminds-internal-sync-token"},
        json={"question_code": "Q-BAND-B", "decision": "NEEDS_REVISION", "comment": "Fix wording"},
    )
    assert rev.status_code == 200
    assert rev.json()["is_active"] is False
    assert rev.json()["status"] == "DRAFT"
    assert rev.json()["review_status"] == "NEEDS_REVISION"

    # Sync ACCEPTED -> active + PUBLISHED
    acc = await admin_client.post(
        "/api/v1/assessments/admin/questions/review-sync",
        headers={"X-Internal-Service-Token": "atlasminds-internal-sync-token"},
        json={"question_code": "Q-BAND-A", "decision": "ACCEPTED", "target_version": "1.0"},
    )
    assert acc.status_code == 200
    assert acc.json()["is_active"] is True
    assert acc.json()["status"] == "PUBLISHED"
    assert acc.json()["review_status"] == "ACCEPTED"
