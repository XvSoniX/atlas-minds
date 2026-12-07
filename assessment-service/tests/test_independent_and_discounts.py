"""Tests for independent (school-less) students and 3-scope flexible discounts."""

from datetime import datetime, timedelta, timezone
from uuid import uuid4
import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.main import app
from app.domain.enums import QuestionVersionStatus
from app.infrastructure.persistence.base import Base
from app.infrastructure.persistence.database import get_db_session
from app.infrastructure.persistence.models.profile import AssessmentProfileModel, ProfileQuestionAssociationModel
from app.infrastructure.persistence.models.question import QuestionModel, QuestionVersionModel
from app.infrastructure.security.jwt import AuthenticatedUser, get_current_user
from app.api.v1.endpoints import assessments as assessments_ep
from app.api.v1.endpoints import payments as payments_ep


@pytest_asyncio.fixture
async def payment_client(monkeypatch):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)

    async with factory() as session:
        profile = AssessmentProfileModel(
            code="TECHNICAL_TALENT_V1",
            title="Technical Talent",
            version=1,
            dimensions=["logical_reasoning"],
            min_age=8,
            max_age=18,
            is_active=True,
        )
        session.add(profile)
        await session.flush()
        q = QuestionModel(code="Q-IND-01", question_type="MULTIPLE_CHOICE", is_active=True, review_status="ACCEPTED")
        session.add(q)
        await session.flush()
        v = QuestionVersionModel(
            question_id=q.id,
            version=1,
            status=QuestionVersionStatus.PUBLISHED.value,
            content="Test?",
            question_type="MULTIPLE_CHOICE",
            options=[{"key": "A", "text": "1"}, {"key": "B", "text": "2"}],
            correct_answer="A",
            difficulty=0.0,
            discrimination=1.0,
            guessing=0.25,
            min_age=8,
            max_age=12,
            estimated_time=45,
            dimensions={"logical_reasoning": 1.0},
        )
        session.add(v)
        await session.flush()
        session.add(ProfileQuestionAssociationModel(profile_id=profile.id, question_id=q.id, is_active=True))
        await session.commit()

    async def override_db():
        async with factory() as session:
            yield session

    current_user = {"id": "admin-1", "roles": ["ROLE_ADMIN"]}
    app.dependency_overrides[get_db_session] = override_db
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(current_user["id"], current_user["roles"])

    school_id = str(uuid4())
    ind_student_id = str(uuid4())
    sch_student_id = str(uuid4())

    async def fake_auth_get(path, credentials):
        del credentials
        if "/organization-applications/all" in path:
            return [{"id": school_id, "kind": "SCHOOL", "status": "APPROVED", "name": "Test School"}]
        if ind_student_id in path:
            return {
                "studentId": ind_student_id,
                "age": 10,
                "status": "PAYMENT_MANAGED_BY_ASSESSMENT",
                "schoolId": None,
                "schoolName": "مستقل / آزاد",
                "nationalId": "0000000019",
                "parentMobile": "09120001122",
            }
        return {
            "studentId": sch_student_id,
            "age": 10,
            "status": "PAYMENT_MANAGED_BY_ASSESSMENT",
            "schoolId": school_id,
            "schoolName": "Test School",
            "nationalId": "0012345679",
            "parentMobile": "09123456781",
        }

    monkeypatch.setattr(assessments_ep, "auth_get", fake_auth_get)
    monkeypatch.setattr(payments_ep, "auth_get", fake_auth_get)
    monkeypatch.setattr(payments_ep.settings, "MOCK_PAYMENT_GATEWAY_ENABLED", True)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield client, current_user, school_id, ind_student_id, sch_student_id

    app.dependency_overrides.clear()
    await engine.dispose()


@pytest.mark.asyncio
async def test_independent_student_and_three_discount_scopes(payment_client):
    client, user, school_id, ind_student_id, sch_student_id = payment_client
    future = (datetime.now(timezone.utc) + timedelta(days=10)).isoformat()

    # Admin configures price & 3 discount types
    assert (await client.put("/api/v1/assessments/payments/admin/price", json={"amount": 1000000})).status_code == 200

    d_school = await client.post("/api/v1/assessments/payments/admin/discounts", json={
        "code": "SCH50", "scope": "SCHOOL", "school_id": school_id, "percent": 50, "expires_at": future
    })
    assert d_school.status_code == 201

    d_ind = await client.post("/api/v1/assessments/payments/admin/discounts", json={
        "code": "IND100", "scope": "INDIVIDUAL", "target_national_id": "0000000019", "percent": 100, "expires_at": future
    })
    assert d_ind.status_code == 201
    ind_discount_id = d_ind.json()["id"]

    d_glob = await client.post("/api/v1/assessments/payments/admin/discounts", json={
        "code": "GLOB20", "scope": "GLOBAL", "max_uses": 1, "percent": 20, "expires_at": future
    })
    assert d_glob.status_code == 201

    # Admin modifies & toggles a discount
    upd = await client.put(f"/api/v1/assessments/payments/admin/discounts/{ind_discount_id}", json={
        "scope": "INDIVIDUAL", "target_national_id": "0000000019", "percent": 80, "expires_at": future, "active": True
    })
    assert upd.status_code == 200
    assert upd.json()["percent"] == 80

    # Parent pays for independent student
    user["id"] = "parent-1"
    user["roles"] = ["ROLE_PARENT"]

    # School discount must fail for independent student
    fail_sch = await client.post("/api/v1/assessments/payments", json={"student_id": ind_student_id, "discount_code": "SCH50"})
    assert fail_sch.status_code == 422

    # Individual discount succeeds for matching national_id
    ok_ind = await client.post("/api/v1/assessments/payments", json={"student_id": ind_student_id, "discount_code": "IND100"})
    assert ok_ind.status_code == 201
    assert ok_ind.json()["amount"] == 200000
    assert ok_ind.json()["school_id"] is None
    assert ok_ind.json()["school_name"] == "مستقل / آزاد"
    payment_id = ok_ind.json()["id"]

    # Complete mock payment & start assessment for independent student
    assert (await client.post(f"/api/v1/assessments/payments/{payment_id}/mock-result", json={"success": True})).status_code == 200
    started = await client.post("/api/v1/assessments/start", json={
        "student_id": ind_student_id, "payment_id": payment_id, "profile_code": "TECHNICAL_TALENT_V1"
    })
    assert started.status_code == 201

    # Individual discount fails for another student
    fail_other = await client.post("/api/v1/assessments/payments", json={"student_id": sch_student_id, "discount_code": "IND100"})
    assert fail_other.status_code == 422

    # Global discount works for school student & enforces max_uses=1 after payment
    ok_glob = await client.post("/api/v1/assessments/payments", json={"student_id": sch_student_id, "discount_code": "GLOB20"})
    assert ok_glob.status_code == 201
    assert ok_glob.json()["amount"] == 800000
    assert (await client.post(f"/api/v1/assessments/payments/{ok_glob.json()['id']}/mock-result", json={"success": True})).status_code == 200

    exhausted = await client.post("/api/v1/assessments/payments", json={"student_id": ind_student_id, "discount_code": "GLOB20"})
    assert exhausted.status_code == 422
