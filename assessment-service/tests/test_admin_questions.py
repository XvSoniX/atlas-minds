"""Admin question bank: students are forbidden, the list hides the answer key."""
import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.main import app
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
async def test_admin_creates_active_question_without_leaking_the_key(admin_client: AsyncClient):
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser("admin-1", ["ROLE_ADMIN"])
    created = await admin_client.post("/api/v1/assessments/admin/questions", json=_payload())
    assert created.status_code == 201
    body = created.json()
    assert body["is_active"] is True
    assert body["status"] == "PUBLISHED"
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
    assert activated.status_code == 200
    assert activated.json()["is_active"] is True
