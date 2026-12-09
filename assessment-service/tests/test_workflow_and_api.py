import pytest
import pytest_asyncio
from datetime import datetime, timezone
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession

from app.main import app
from app.infrastructure.persistence.base import Base
from app.infrastructure.persistence.database import get_db_session
from app.infrastructure.security.jwt import get_current_user, AuthenticatedUser
from app.infrastructure.persistence.models.profile import (
    AssessmentProfileModel,
    ProfileQuestionAssociationModel,
)
from app.infrastructure.persistence.models.question import (
    QuestionModel,
    QuestionVersionModel,
)
from app.infrastructure.persistence.models.session import (
    AssessmentSessionModel,
    AssessmentResponseModel,
)
from app.infrastructure.persistence.repositories import (
    AssessmentSessionRepository,
    AssessmentProfileRepository,
    QuestionRepository,
    AssessmentResponseRepository,
)
from app.domain.enums import SessionStatus, QuestionVersionStatus
from app.application.workflow import AssessmentWorkflowOrchestrator
from app.application.dto import (
    StartAssessmentCommand,
    NextQuestionQuery,
    SubmitAnswerCommand,
)
from app.application.exceptions import (
    SessionNotFoundError,
    SessionAccessForbiddenError,
    SessionNotActiveError,
    ProfileNotFoundError,
    QuestionNotOfferedError,
    DuplicateAnswerError,
    IdempotencyConflictError,
)


# ---------------------------------------------------------------------------
# FIXTURES
# ---------------------------------------------------------------------------

@pytest_asyncio.fixture
async def db_session():
    """In-memory SQLite database session fixture."""
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    session_factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
    async with session_factory() as session:
        yield session

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()


@pytest_asyncio.fixture
async def seeded_data(db_session: AsyncSession):
    """Creates a sample profile and 3 questions for testing."""
    profile = AssessmentProfileModel(
        code="TECHNICAL_TALENT_V1",
        title="Technical Talent Profile",
        version=1,
        dimensions=["logical_reasoning", "algorithmic_thinking", "spatial_reasoning"],
        min_age=10,
        max_age=18,
        is_active=True,
    )
    db_session.add(profile)
    await db_session.flush()

    questions = []
    for i in range(1, 4):
        dim = profile.dimensions[(i - 1) % len(profile.dimensions)]
        q = QuestionModel(code=f"Q-TEST-{i:03d}", question_type="MULTIPLE_CHOICE", is_active=True, review_status="ACCEPTED")
        db_session.add(q)
        await db_session.flush()

        v = QuestionVersionModel(
            question_id=q.id,
            version=1,
            status=QuestionVersionStatus.PUBLISHED.value,
            content=f"Sample question {i} content text",
            question_type="MULTIPLE_CHOICE",
            options=[
                {"key": "A", "text": "Alpha"},
                {"key": "B", "text": "Beta"},
                {"key": "C", "text": "Gamma"},
                {"key": "D", "text": "Delta"},
            ],
            correct_answer="B",
            difficulty=0.2 * i,
            discrimination=1.0,
            guessing=0.25,
            min_age=10,
            max_age=18,
            estimated_time=60,
            dimensions={dim: 1.0},
        )
        db_session.add(v)
        await db_session.flush()

        assoc = ProfileQuestionAssociationModel(
            profile_id=profile.id,
            question_id=q.id,
            is_active=True,
        )
        db_session.add(assoc)
        questions.append((q, v))

    await db_session.flush()
    return profile, questions


# ---------------------------------------------------------------------------
# TASK-028: WORKFLOW ORCHESTRATION TESTS
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_only_review_approved_questions_are_candidates(db_session: AsyncSession, seeded_data):
    profile, questions = seeded_data
    repo = QuestionRepository(db_session)
    assert len(await repo.get_active_questions_for_profile(profile.id)) == 3
    questions[0][0].review_status = "NEEDS_REVISION"
    questions[1][0].review_status = "REJECTED"
    await db_session.flush()
    candidates = await repo.get_active_questions_for_profile(profile.id)
    assert [question.code for question in candidates] == [questions[2][0].code]


@pytest.mark.asyncio
async def test_workflow_orchestrator_full_cycle_and_completion(
    db_session: AsyncSession,
    seeded_data,
):
    profile, questions = seeded_data
    orchestrator = AssessmentWorkflowOrchestrator(db_session)

    # 1. Start Assessment
    start_res = await orchestrator.start_assessment(StartAssessmentCommand(
        student_id="student-orch-01",
        student_age=14,
        profile_code=profile.code,
    ))
    session_id = start_res.session_id
    assert start_res.status == SessionStatus.IN_PROGRESS.value

    # 2. Get initial question
    q1 = await orchestrator.get_next_question(NextQuestionQuery(
        session_id=session_id,
        student_id="student-orch-01",
    ))
    assert not q1.should_stop
    assert q1.question is not None

    # 3. Submit Answer 1
    sub1 = await orchestrator.submit_answer(SubmitAnswerCommand(
        session_id=session_id,
        student_id="student-orch-01",
        question_version_id=q1.question.question_version_id,
        answer={"selected_option": "B"},
        response_time_ms=10000,
        idempotency_key="key-orch-01",
    ))
    assert sub1.is_correct is True

    # 4. Check session summary
    summary = await orchestrator.get_session_summary(session_id, "student-orch-01")
    assert summary.status == SessionStatus.IN_PROGRESS.value
    assert summary.response_count == 1
    assert summary.student_id == "student-orch-01"

    # 5. Answer remaining 2 questions
    q2 = await orchestrator.get_next_question(NextQuestionQuery(session_id=session_id, student_id="student-orch-01"))
    assert not q2.should_stop
    await orchestrator.submit_answer(SubmitAnswerCommand(
        session_id=session_id,
        student_id="student-orch-01",
        question_version_id=q2.question.question_version_id,
        answer={"selected_option": "B"},
        response_time_ms=10000,
        idempotency_key="key-orch-02",
    ))

    q3 = await orchestrator.get_next_question(NextQuestionQuery(session_id=session_id, student_id="student-orch-01"))
    assert not q3.should_stop
    await orchestrator.submit_answer(SubmitAnswerCommand(
        session_id=session_id,
        student_id="student-orch-01",
        question_version_id=q3.question.question_version_id,
        answer={"selected_option": "A"},
        response_time_ms=12000,
        idempotency_key="key-orch-03",
    ))

    # 6. Next question should trigger STOPPING due to question bank exhaustion
    stop_q = await orchestrator.get_next_question(NextQuestionQuery(session_id=session_id, student_id="student-orch-01"))
    assert stop_q.should_stop is True
    assert stop_q.question is None
    assert stop_q.stopping_reason is not None

    # Verify session automatically transitioned to COMPLETED
    completed_summary = await orchestrator.get_session_summary(session_id, "student-orch-01")
    assert completed_summary.status == SessionStatus.COMPLETED.value
    assert completed_summary.completed_at is not None
    assert completed_summary.completion_reason is not None

    from app.infrastructure.persistence.repositories.session_repo import AssessmentSessionRepository
    completed_session = await AssessmentSessionRepository(db_session).get_session_with_responses(session_id)
    parameter_snapshots = completed_session.context_metadata["response_parameter_snapshots"]
    assert len(parameter_snapshots) == 3
    assert {item["question_version_id"] for item in parameter_snapshots} == {
        response.question_version_id for response in completed_session.responses
    }
    assert all({"difficulty", "discrimination", "guessing", "dimensions", "calibration_status"} <= item.keys()
               for item in parameter_snapshots)

    # Subsequent attempt to submit on COMPLETED session raises SessionNotActiveError
    with pytest.raises(SessionNotActiveError):
        await orchestrator.submit_answer(SubmitAnswerCommand(
            session_id=session_id,
            student_id="student-orch-01",
            question_version_id=q1.question.question_version_id,
            answer={"selected_option": "B"},
            response_time_ms=5000,
            idempotency_key="key-orch-after-complete",
        ))


@pytest.mark.asyncio
async def test_workflow_orchestrator_abandon(db_session: AsyncSession, seeded_data):
    profile, _ = seeded_data
    orchestrator = AssessmentWorkflowOrchestrator(db_session)

    start_res = await orchestrator.start_assessment(StartAssessmentCommand(
        student_id="student-abandon-01",
        student_age=14,
        profile_code=profile.code,
    ))
    session_id = start_res.session_id

    # Abandon
    abandoned = await orchestrator.abandon_assessment(session_id, "student-abandon-01")
    assert abandoned.status == SessionStatus.ABANDONED.value

    # Next question on abandoned session raises SessionNotActiveError
    with pytest.raises(SessionNotActiveError):
        await orchestrator.get_next_question(NextQuestionQuery(
            session_id=session_id,
            student_id="student-abandon-01",
        ))


# ---------------------------------------------------------------------------
# TASK-029: REST API INTEGRATION TESTS
# ---------------------------------------------------------------------------

@pytest.fixture
def test_client(db_session: AsyncSession, monkeypatch):
    """Configures async test client with dependency overrides."""
    current_test_user = {"id": "student-api-01", "roles": ["ROLE_PARENT"]}
    child_id = "11111111-1111-4111-8111-111111111111"
    payment_id = "44444444-4444-4444-8444-444444444444"
    from app.infrastructure.persistence.models.payment import AssessmentPaymentModel
    db_session.add(AssessmentPaymentModel(id=payment_id, student_id=child_id, parent_id=current_test_user["id"],
        school_id="school-1", school_name="School", price=100, amount=100, discount_percent=0, status="PAID"))

    async def fake_child_context(student_id, credentials):
        if current_test_user["id"] == "different-attacker" or student_id != child_id:
            from fastapi import HTTPException
            raise HTTPException(status_code=403, detail="Forbidden")
        return {"studentId": child_id, "age": 15, "status": "PAYMENT_APPROVED", "schoolId": "school-1", "schoolName": "School"}

    monkeypatch.setattr("app.api.v1.endpoints.assessments.child_context", fake_child_context)

    async def override_get_db():
        yield db_session

    def override_get_current_user():
        return AuthenticatedUser(user_id=current_test_user["id"], roles=current_test_user["roles"])

    app.dependency_overrides[get_db_session] = override_get_db
    app.dependency_overrides[get_current_user] = override_get_current_user

    class AssessmentTestClient(AsyncClient):
        async def post(self, url, **kwargs):
            if url == "/api/v1/assessments/start" and "json" in kwargs:
                kwargs["json"] = {"payment_id": payment_id, **kwargs["json"]}
            return await super().post(url, **kwargs)

    client = AssessmentTestClient(transport=ASGITransport(app=app), base_url="http://test", headers={"Authorization": "Bearer test"})
    yield client, current_test_user

    app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_api_start_assessment(test_client, seeded_data):
    client, user = test_client
    profile, _ = seeded_data

    response = await client.post(
        "/api/v1/assessments/start",
        json={
            "student_id": "11111111-1111-4111-8111-111111111111",
            "profile_code": profile.code,
        }
    )

    assert response.status_code == 201
    data = response.json()
    assert "session_id" in data
    assert data["student_id"] == "11111111-1111-4111-8111-111111111111"
    assert data["status"] == "IN_PROGRESS"
    assert "initial_scores" in data


@pytest.mark.asyncio
async def test_child_age_school_snapshot_and_second_parent(test_client, seeded_data, db_session):
    client, user = test_client
    profile, _ = seeded_data
    response = await client.post("/api/v1/assessments/start", json={
        "student_id": "11111111-1111-4111-8111-111111111111", "age": 99, "profile_code": profile.code,
    })
    assert response.status_code == 201
    assert response.json()["student_age"] == 15
    session_id = response.json()["session_id"]
    session = await AssessmentSessionRepository(db_session).get_by_id(session_id)
    assert session.context_metadata["school_id"] == "school-1"
    assert session.context_metadata["school_name"] == "School"
    user["id"] = "second-linked-parent"
    assert (await client.get(f"/api/v1/assessments/{session_id}")).status_code == 200


@pytest.mark.asyncio
async def test_start_requires_payment(test_client, seeded_data, monkeypatch):
    client, _ = test_client
    profile, _ = seeded_data

    response = await client.post("/api/v1/assessments/start", json={
        "student_id": "11111111-1111-4111-8111-111111111111", "profile_code": profile.code,
        "payment_id": "55555555-5555-4555-8555-555555555555",
    })
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_failed_session_start_does_not_consume_payment(test_client, seeded_data, db_session, monkeypatch):
    from app.infrastructure.persistence.models.payment import AssessmentPaymentModel

    client, _ = test_client
    profile, _ = seeded_data

    async def fail_start(self, command):
        raise RuntimeError("session creation failed")

    monkeypatch.setattr(AssessmentWorkflowOrchestrator, "start_assessment", fail_start)
    await db_session.commit()
    result = await client.post("/api/v1/assessments/start", json={
        "student_id": "11111111-1111-4111-8111-111111111111", "profile_code": profile.code})
    assert result.status_code == 500
    payment = await db_session.get(AssessmentPaymentModel, "44444444-4444-4444-8444-444444444444")
    assert payment is not None and payment.status == "PAID" and payment.session_id is None


@pytest.mark.asyncio
async def test_school_sees_only_status_and_parent_cannot_list_school(test_client, seeded_data, monkeypatch):
    client, user = test_client
    profile, _ = seeded_data
    child_id = "11111111-1111-4111-8111-111111111111"
    assert (await client.post("/api/v1/assessments/start", json={"student_id": child_id, "profile_code": profile.code})).status_code == 201
    school_id = "22222222-2222-4222-8222-222222222222"
    assert (await client.get(f"/api/v1/assessments/school-status?school_id={school_id}")).status_code == 403

    async def fake_school(path, credentials):
        return [{"id": child_id, "nationalId": "sensitive"}]

    monkeypatch.setattr("app.api.v1.endpoints.assessments.auth_get", fake_school)
    user["roles"] = ["ROLE_SCHOOL_MANAGER"]
    response = await client.get(f"/api/v1/assessments/school-status?school_id={school_id}")
    assert response.status_code == 200
    assert response.json() == [{"student_id": child_id, "status": "IN_PROGRESS"}]
    assert (await client.get("/api/v1/assessments/clinical/reports")).status_code == 403


@pytest.mark.asyncio
async def test_child_bridge_rejects_mismatched_identity(monkeypatch):
    from fastapi import HTTPException
    from app.api.v1.endpoints.assessments import child_context

    async def mismatched_identity(path, credentials):
        return {"studentId": "33333333-3333-4333-8333-333333333333", "age": 15,
                "status": "PAYMENT_APPROVED", "schoolId": "school-1", "schoolName": "School"}

    monkeypatch.setattr("app.api.v1.endpoints.assessments.auth_get", mismatched_identity)
    with pytest.raises(HTTPException) as error:
        await child_context("11111111-1111-4111-8111-111111111111", None)
    assert error.value.status_code == 503


@pytest.mark.asyncio
async def test_school_discount_payment_failure_success_and_single_use(test_client, seeded_data, db_session, monkeypatch):
    from datetime import timedelta
    from app.config import settings

    client, user = test_client
    profile, _ = seeded_data
    school = "22222222-2222-4222-8222-222222222222"
    child_id = "11111111-1111-4111-8111-111111111111"

    async def fake_child(student_id, credentials):
        return {"studentId": student_id, "age": 15, "schoolId": school, "schoolName": "School"}

    async def fake_schools(path, credentials):
        return [{"id": school, "kind": "SCHOOL", "status": "APPROVED"}]

    monkeypatch.setattr("app.api.v1.endpoints.payments.child_context", fake_child)
    monkeypatch.setattr("app.api.v1.endpoints.assessments.child_context", fake_child)
    monkeypatch.setattr("app.api.v1.endpoints.payments.auth_get", fake_schools)
    monkeypatch.setattr(settings, "MOCK_PAYMENT_GATEWAY_ENABLED", True)
    monkeypatch.setattr(settings, "APP_ENV", "test")
    user["roles"] = ["ROLE_ADMIN"]
    assert (await client.put("/api/v1/assessments/payments/admin/price", json={"amount": 1000})).status_code == 200
    assert (await client.get("/api/v1/assessments/payments/admin/price")).json()["amount"] == 1000
    discount = await client.post("/api/v1/assessments/payments/admin/discounts", json={
        "code": "SCHOOL50", "school_id": school, "percent": 50,
        "expires_at": (datetime.now(timezone.utc) + timedelta(days=1)).isoformat(),
    })
    assert discount.status_code == 201
    user["roles"] = ["ROLE_PARENT"]
    assert (await client.get("/api/v1/assessments/payments/admin/price")).status_code == 403
    assert (await client.get("/api/v1/assessments/payments/price")).json()["amount"] == 1000
    payload = {"student_id": child_id, "discount_code": "school50"}
    failed = await client.post("/api/v1/assessments/payments", json=payload)
    assert failed.status_code == 201 and failed.json()["amount"] == 500
    failed_result = await client.post(f"/api/v1/assessments/payments/{failed.json()['id']}/mock-result", json={"success": False})
    assert failed_result.json()["status"] == "FAILED"
    failed_attempts = await client.get(f"/api/v1/assessments/payments/{failed.json()['id']}/attempts")
    assert failed_attempts.status_code == 200 and [item["status"] for item in failed_attempts.json()] == ["FAILED"]
    paid = await client.post("/api/v1/assessments/payments", json=payload)
    assert paid.status_code == 201
    success = await client.post(f"/api/v1/assessments/payments/{paid.json()['id']}/mock-result", json={"success": True})
    assert success.json()["status"] == "PAID"
    paid_attempts = await client.get(f"/api/v1/assessments/payments/{paid.json()['id']}/attempts")
    assert paid_attempts.status_code == 200 and [item["status"] for item in paid_attempts.json()] == ["VERIFIED"]
    from app.infrastructure.persistence.models.payment import PaymentEventModel
    from sqlalchemy import select
    events = (await db_session.scalars(select(PaymentEventModel.event_type).where(
        PaymentEventModel.payment_id == paid.json()["id"]).order_by(PaymentEventModel.created_at))).all()
    assert set(events) == {"ORDER_CREATED", "ATTEMPT_CREATED", "PAYMENT_VERIFIED"}
    assert (await client.post("/api/v1/assessments/payments", json=payload)).status_code == 409
    start = await client.post("/api/v1/assessments/start", json={
        "student_id": child_id, "payment_id": paid.json()["id"], "profile_code": profile.code})
    assert start.status_code == 201
    events = (await db_session.scalars(select(PaymentEventModel.event_type).where(
        PaymentEventModel.payment_id == paid.json()["id"]))).all()
    assert "ASSESSMENT_STARTED" in events
    again = await client.post("/api/v1/assessments/start", json={
        "student_id": child_id, "payment_id": paid.json()["id"], "profile_code": profile.code})
    assert again.status_code == 409


@pytest.mark.asyncio
async def test_irankish_start_callback_verifies_before_marking_paid(test_client, seeded_data, db_session, monkeypatch):
    from datetime import timedelta
    from app.config import settings
    from app.application.irankish_gateway import KishToken

    client, user = test_client
    child_id = "11111111-1111-4111-8111-111111111111"
    school = "22222222-2222-4222-8222-222222222222"

    async def child_context(student_id, credentials):
        return {"studentId": student_id, "age": 15, "schoolId": school, "schoolName": "School"}

    async def make_token(amount, request_id):
        assert amount == 1000 and len(request_id) == 20
        return KishToken("IKC-TOKEN-1", datetime.now(timezone.utc) + timedelta(minutes=10))

    confirmations = []

    async def confirm(token, reference, trace, amount):
        confirmations.append((token, reference, trace, amount))

    monkeypatch.setattr("app.api.v1.endpoints.payments.child_context", child_context)
    monkeypatch.setattr("app.api.v1.endpoints.payments.ikc.configured", lambda: True)
    monkeypatch.setattr("app.api.v1.endpoints.payments.ikc.make_token", make_token)
    monkeypatch.setattr("app.api.v1.endpoints.payments.ikc.confirm", confirm)
    monkeypatch.setattr(settings, "IKC_ACCEPTOR_ID", "123456789012345")
    monkeypatch.setattr(settings, "IKC_RETURN_URL", "https://example.test/workspace")
    user["roles"] = ["ROLE_ADMIN"]
    assert (await client.put("/api/v1/assessments/payments/admin/price", json={"amount": 1000})).status_code == 200
    user["roles"] = ["ROLE_PARENT"]
    order = await client.post("/api/v1/assessments/payments", json={"student_id": child_id})
    assert order.status_code == 201
    payment_id = order.json()["id"]
    started = await client.post(f"/api/v1/assessments/payments/{payment_id}/irankish/start")
    assert started.status_code == 200 and started.json()["method"] == "POST"
    assert started.json()["field"] == "tokenIdentity"
    assert (await client.post(f"/api/v1/assessments/payments/{payment_id}/irankish/start")).json()["token"] == "IKC-TOKEN-1"
    attempt = (await client.get(f"/api/v1/assessments/payments/{payment_id}/attempts")).json()[0]
    assert attempt["status"] == "TOKENIZED"
    callback = {"token": "IKC-TOKEN-1", "RequestId": "wrong", "acceptorId": settings.IKC_ACCEPTOR_ID,
                "responseCode": "00", "amount": "1000", "retrievalReferenceNumber": "123456789012",
                "systemTraceAuditNumber": "123456"}
    assert (await client.post("/api/v1/assessments/payments/callback/irankish", data=callback)).status_code == 303
    assert (await client.get(f"/api/v1/assessments/payments/{payment_id}")).json()["status"] == "PENDING"
    assert confirmations == []
    from app.infrastructure.persistence.models.payment import PaymentAttemptModel
    from sqlalchemy import select
    stored = await db_session.scalar(select(PaymentAttemptModel).where(PaymentAttemptModel.id == attempt["id"]))
    async def mismatched_inquiry(token, request_id):
        return {"status": True, "responseCode": "00", "result": {
            "requestId": stored.request_id, "terminalId": "02000001", "acceptorId": settings.IKC_ACCEPTOR_ID,
            "amount": 999, "responseCode": "00", "tokenIdentity": token}}

    monkeypatch.setattr("app.api.v1.endpoints.payments.ikc.inquire", mismatched_inquiry)
    inquiry = await client.post(f"/api/v1/assessments/payments/{payment_id}/irankish/reconcile")
    assert inquiry.status_code == 200 and inquiry.json()["status"] == "PENDING"
    callback["RequestId"] = stored.request_id
    result = await client.post("/api/v1/assessments/payments/callback/irankish", data=callback)
    assert result.status_code == 303 and "status=paid" in result.headers["location"]
    assert confirmations == [("IKC-TOKEN-1", "123456789012", "123456", 1000)]
    assert (await client.get(f"/api/v1/assessments/payments/{payment_id}")).json()["status"] == "PAID"
    assert (await client.post("/api/v1/assessments/payments/callback/irankish", data=callback)).status_code == 303
    assert len(confirmations) == 1
    stored = await db_session.get(PaymentAttemptModel, attempt["id"])
    assert stored.provider_reference_id == "123456789012" and stored.provider_trace_id == "123456"


@pytest.mark.asyncio
async def test_free_discount_and_wrong_school_are_checked(test_client, seeded_data, monkeypatch):
    from datetime import timedelta
    client, user = test_client
    school = "22222222-2222-4222-8222-222222222222"
    child_id = "11111111-1111-4111-8111-111111111111"

    async def fake_child(student_id, credentials):
        return {"studentId": student_id, "age": 15, "schoolId": school, "schoolName": "School"}

    async def fake_schools(path, credentials):
        return [{"id": school, "kind": "SCHOOL", "status": "APPROVED"}]

    monkeypatch.setattr("app.api.v1.endpoints.payments.child_context", fake_child)
    monkeypatch.setattr("app.api.v1.endpoints.payments.auth_get", fake_schools)
    user["roles"] = ["ROLE_ADMIN"]
    await client.put("/api/v1/assessments/payments/admin/price", json={"amount": 1000})
    expired = await client.post("/api/v1/assessments/payments/admin/discounts", json={
        "code": "EXPIRED", "school_id": school, "percent": 50,
        "expires_at": (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()})
    assert expired.status_code == 400
    response = await client.post("/api/v1/assessments/payments/admin/discounts", json={
        "code": "FREE", "school_id": school, "percent": 100,
        "expires_at": (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()})
    assert response.status_code == 201
    user["roles"] = ["ROLE_PARENT"]
    response = await client.post("/api/v1/assessments/payments", json={"student_id": child_id, "discount_code": "FREE"})
    assert response.status_code == 201 and response.json()["amount"] == 0 and response.json()["status"] == "PAID"
    assert (await client.post("/api/v1/assessments/payments", json={"student_id": child_id, "discount_code": "FREE"})).status_code == 409
    payments = await client.get(f"/api/v1/assessments/payments/children/{child_id}")
    assert payments.status_code == 200 and any(item["id"] == response.json()["id"] for item in payments.json())

    async def transferred_child(student_id, credentials):
        return {"studentId": student_id, "age": 15, "schoolId": "33333333-3333-4333-8333-333333333333", "schoolName": "Other"}

    monkeypatch.setattr("app.api.v1.endpoints.payments.child_context", transferred_child)
    wrong_school = await client.post("/api/v1/assessments/payments", json={"student_id": child_id, "discount_code": "FREE"})
    assert wrong_school.status_code == 422

    async def young_child(student_id, credentials):
        return {"studentId": student_id, "age": 4, "schoolId": school, "schoolName": "School"}

    monkeypatch.setattr("app.api.v1.endpoints.payments.child_context", young_child)
    assert (await client.post("/api/v1/assessments/payments", json={"student_id": child_id})).status_code == 422


@pytest.mark.asyncio
async def test_individual_full_discount_is_listed_and_starts_assessment(test_client, seeded_data, monkeypatch):
    from datetime import timedelta
    client, user = test_client
    profile, _ = seeded_data
    child_id = "11111111-1111-4111-8111-111111111111"

    async def independent_child(student_id, credentials):
        return {"studentId": student_id, "age": 15, "schoolId": None, "nationalId": "0084575948", "parentMobile": "09123456789"}

    monkeypatch.setattr("app.api.v1.endpoints.payments.child_context", independent_child)
    monkeypatch.setattr("app.api.v1.endpoints.assessments.child_context", independent_child)
    user["roles"] = ["ROLE_ADMIN"]
    assert (await client.put("/api/v1/assessments/payments/admin/price", json={"amount": 1000})).status_code == 200
    created = await client.post("/api/v1/assessments/payments/admin/discounts", json={
        "code": "FAMILY100", "scope": "INDIVIDUAL", "target_national_id": "0084575948", "percent": 100,
        "expires_at": (datetime.now(timezone.utc) + timedelta(days=1)).isoformat(),
    })
    assert created.status_code == 201
    assert any(item["code"] == "FAMILY100" for item in (await client.get("/api/v1/assessments/payments/admin/discounts")).json())
    user["roles"] = ["ROLE_PARENT"]
    assert (await client.get("/api/v1/assessments/payments/price")).json()["amount"] == 1000
    payment = await client.post("/api/v1/assessments/payments", json={"student_id": child_id, "discount_code": "family100"})
    assert payment.status_code == 201 and payment.json()["status"] == "PAID" and payment.json()["amount"] == 0
    payments = await client.get(f"/api/v1/assessments/payments/children/{child_id}")
    assert payments.status_code == 200 and any(item["id"] == payment.json()["id"] for item in payments.json())
    assert (await client.post("/api/v1/assessments/payments", json={"student_id": child_id, "discount_code": "family100"})).status_code == 409
    started = await client.post("/api/v1/assessments/start", json={"student_id": child_id, "payment_id": payment.json()["id"], "profile_code": profile.code})
    assert started.status_code == 201


@pytest.mark.asyncio
async def test_api_get_status(test_client, seeded_data):
    client, user = test_client
    profile, _ = seeded_data

    # Start
    start_resp = await client.post("/api/v1/assessments/start", json={"student_id": "11111111-1111-4111-8111-111111111111", "profile_code": profile.code})
    session_id = start_resp.json()["session_id"]

    # Get Status
    status_resp = await client.get(f"/api/v1/assessments/{session_id}")
    assert status_resp.status_code == 200
    data = status_resp.json()
    assert data["session_id"] == session_id
    assert data["status"] == "IN_PROGRESS"
    assert data["response_count"] == 0


@pytest.mark.asyncio
async def test_api_get_next_question_and_answer(test_client, seeded_data):
    client, user = test_client
    profile, questions = seeded_data

    # 1. Start
    start_resp = await client.post("/api/v1/assessments/start", json={"student_id": "11111111-1111-4111-8111-111111111111", "profile_code": profile.code})
    session_id = start_resp.json()["session_id"]

    # 2. Get Next Question
    next_resp = await client.get(f"/api/v1/assessments/{session_id}/next-question")
    assert next_resp.status_code == 200
    next_data = next_resp.json()
    assert next_data["should_stop"] is False
    assert next_data["question"] is not None

    # CRITICAL: Verify correct_answer is NEVER disclosed in API output
    q = next_data["question"]
    assert "correct_answer" not in q
    for opt in q["options"]:
        assert "is_correct" not in opt
        assert "key" in opt
        assert "text" in opt

    q_ver_id = q["question_version_id"]

    # 3. Submit Answer
    ans_resp = await client.post(
        f"/api/v1/assessments/{session_id}/answers",
        json={
            "question_version_id": q_ver_id,
            "answer": {"selected_option": "B"},
            "response_time_ms": 11000,
            "idempotency_key": "api-idemp-001",
        }
    )
    assert ans_resp.status_code == 200
    ans_data = ans_resp.json()
    assert ans_data["is_correct"] is True
    assert ans_data["score"] == 1.0
    assert ans_data["is_retry"] is False
    assert "correct_answer" not in ans_data


@pytest.mark.asyncio
async def test_api_idempotency_retry(test_client, seeded_data):
    client, user = test_client
    profile, questions = seeded_data

    start_resp = await client.post("/api/v1/assessments/start", json={"student_id": "11111111-1111-4111-8111-111111111111", "profile_code": profile.code})
    session_id = start_resp.json()["session_id"]

    next_resp = await client.get(f"/api/v1/assessments/{session_id}/next-question")
    q_ver_id = next_resp.json()["question"]["question_version_id"]

    payload = {
        "question_version_id": q_ver_id,
        "answer": {"selected_option": "B"},
        "response_time_ms": 11000,
        "idempotency_key": "api-idemp-unique",
    }

    # Attempt 1
    resp1 = await client.post(f"/api/v1/assessments/{session_id}/answers", json=payload)
    assert resp1.status_code == 200
    assert resp1.json()["is_retry"] is False

    # Attempt 2 (Identical Retry)
    resp2 = await client.post(f"/api/v1/assessments/{session_id}/answers", json=payload)
    assert resp2.status_code == 200
    assert resp2.json()["is_retry"] is True
    assert resp2.json()["response_id"] == resp1.json()["response_id"]


@pytest.mark.asyncio
async def test_api_idempotency_conflict(test_client, seeded_data):
    client, user = test_client
    profile, questions = seeded_data

    start_resp = await client.post("/api/v1/assessments/start", json={"student_id": "11111111-1111-4111-8111-111111111111", "profile_code": profile.code})
    session_id = start_resp.json()["session_id"]

    next_resp = await client.get(f"/api/v1/assessments/{session_id}/next-question")
    q_ver_id = next_resp.json()["question"]["question_version_id"]

    # Attempt 1
    await client.post(
        f"/api/v1/assessments/{session_id}/answers",
        json={
            "question_version_id": q_ver_id,
            "answer": {"selected_option": "B"},
            "response_time_ms": 11000,
            "idempotency_key": "conflict-key",
        }
    )

    # Attempt 2 with conflicting answer
    resp_conflict = await client.post(
        f"/api/v1/assessments/{session_id}/answers",
        json={
            "question_version_id": q_ver_id,
            "answer": {"selected_option": "A"},
            "response_time_ms": 11000,
            "idempotency_key": "conflict-key",
        }
    )
    assert resp_conflict.status_code == 409


@pytest.mark.asyncio
async def test_api_forbidden_access(test_client, seeded_data):
    client, user = test_client
    profile, _ = seeded_data

    start_resp = await client.post("/api/v1/assessments/start", json={"student_id": "11111111-1111-4111-8111-111111111111", "profile_code": profile.code})
    session_id = start_resp.json()["session_id"]

    # Switch user
    user["id"] = "different-attacker"

    resp = await client.get(f"/api/v1/assessments/{session_id}")
    assert resp.status_code == 403


@pytest.mark.asyncio
async def test_api_report_endpoint_session_not_found(test_client):
    client, _ = test_client
    resp = await client.get("/api/v1/assessments/any-uuid/report")
    assert resp.status_code == 404


# ---------------------------------------------------------------------------
# TASK-030: END-TO-END MULTI-STEP VERIFICATION
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_e2e_complete_flow_via_api(test_client, seeded_data, db_session, monkeypatch):
    """
    Simulates a full end-to-end student assessment session through the REST API:
    1. Start session
    2. Repeatedly fetch next question & submit answer
    3. Detect test completion
    4. Verify session status is COMPLETED
    5. Verify subsequent questions/answers are rejected with 409
    """
    client, user = test_client
    profile, questions = seeded_data

    # Step 1: Start Assessment
    start_resp = await client.post("/api/v1/assessments/start", json={"student_id": "11111111-1111-4111-8111-111111111111", "profile_code": profile.code})
    assert start_resp.status_code == 201
    session_id = start_resp.json()["session_id"]

    answered_count = 0
    while True:
        # Step 2: Next Question
        next_resp = await client.get(f"/api/v1/assessments/{session_id}/next-question")
        assert next_resp.status_code == 200
        next_data = next_resp.json()

        if next_data["should_stop"]:
            assert next_data["stopping_reason"] is not None
            break

        q = next_data["question"]
        answered_count += 1

        # Step 3: Submit Answer
        ans_resp = await client.post(
            f"/api/v1/assessments/{session_id}/answers",
            json={
                "question_version_id": q["question_version_id"],
                "answer": {"selected_option": "B"},
                "response_time_ms": 10000,
                "idempotency_key": f"e2e-idemp-{answered_count}",
            }
        )
        assert ans_resp.status_code == 200

    assert answered_count == len(questions)

    # Step 4: Verify Session is COMPLETED
    status_resp = await client.get(f"/api/v1/assessments/{session_id}")
    assert status_resp.status_code == 200
    status_data = status_resp.json()
    assert status_data["status"] == "COMPLETED"
    assert status_data["completed_at"] is not None
    assert status_data["response_count"] == len(questions)
    from app.infrastructure.persistence.repositories.report_repo import AssessmentReportRepository
    assert await AssessmentReportRepository(db_session).get_by_session_id(session_id) is not None
    user["id"] = "second-linked-parent"
    pending_report = await client.get(f"/api/v1/assessments/{session_id}/report")
    assert pending_report.status_code == 200
    assert pending_report.json()["technical_audit"] is None
    assert (await client.post(f"/api/v1/assessments/{session_id}/exploration-preview", json={})).status_code == 200
    assert (await client.post(f"/api/v1/assessments/{session_id}/clinical-report/approve")).status_code == 403

    clinic_id = "22222222-2222-4222-8222-222222222222"
    other_clinic_id = "33333333-3333-4333-8333-333333333333"
    async def identity(path, credentials):
        if path.endswith("/available-clinics"):
            return [{"id": clinic_id, "name": "Clinic"}, {"id": other_clinic_id, "name": "Other"}]
        if path.endswith("/organization-applications"):
            return [{"id": clinic_id if user["id"] == "clinic-manager" else other_clinic_id, "kind": "CLINIC", "status": "APPROVED"}]
        if path.endswith("/clinic-memberships"):
            return [{"clinicId": clinic_id if user["id"] == "counselor" else other_clinic_id, "status": "ACTIVE"}]
        if path.endswith("/active"):
            return {"active": True}
        return [{"role": "COUNSELOR" if user["roles"] == ["ROLE_COUNSELOR"] else "CLINIC_MANAGER", "status": "APPROVED"}]
    monkeypatch.setattr("app.api.v1.endpoints.assessments.auth_get", identity)
    user["roles"] = ["ROLE_COUNSELOR"]
    user["id"] = "counselor"
    assert (await client.get("/api/v1/assessments/clinical/reports/grouped")).json() == []
    assert (await client.get(f"/api/v1/assessments/{session_id}/clinical-report")).status_code == 404
    assert (await client.post(f"/api/v1/assessments/{session_id}/clinical-report/approve")).status_code == 404
    user["roles"] = ["ROLE_PARENT"]
    user["id"] = "different-attacker"
    assert (await client.post(f"/api/v1/assessments/{session_id}/referrals", json={"clinic_id": clinic_id})).status_code == 403
    user["id"] = "second-linked-parent"
    assert (await client.post(f"/api/v1/assessments/{session_id}/referrals", json={"clinic_id": "55555555-5555-4555-8555-555555555555"})).status_code == 404
    assert (await client.post(f"/api/v1/assessments/{session_id}/referrals", json={"clinic_id": clinic_id})).status_code == 200
    assert (await client.post(f"/api/v1/assessments/{session_id}/referrals", json={"clinic_id": clinic_id})).status_code == 200
    assert (await client.get(f"/api/v1/assessments/{session_id}/referrals")).json()["clinic_ids"] == [clinic_id]
    user["roles"] = ["ROLE_CLINIC_MANAGER"]
    user["id"] = "other-manager"
    assert (await client.get("/api/v1/assessments/clinical/reports/grouped")).json() == []
    assert (await client.get(f"/api/v1/assessments/{session_id}/clinical-report")).status_code == 404
    user["id"] = "clinic-manager"
    assert (await client.get("/api/v1/assessments/clinical/reports/grouped")).json()[0]["reports"][0]["session_id"] == session_id
    user["roles"] = ["ROLE_COUNSELOR"]
    user["id"] = "counselor"
    grouped = await client.get("/api/v1/assessments/clinical/reports/grouped")
    assert grouped.status_code == 200 and grouped.json()[0]["school_name"] == "School"
    clinical_report = await client.get(f"/api/v1/assessments/{session_id}/clinical-report")
    assert clinical_report.status_code == 200
    assert clinical_report.json()["clinician_review_status"] == "PENDING_REVIEW"
    assert clinical_report.json()["technical_audit"] is not None
    assert clinical_report.json()["student_age_at_assessment"] > 0
    assert clinical_report.json()["question_bank_version"]
    assert clinical_report.json()["completion_reason"] == next_data["stopping_reason"]
    exploration = clinical_report.json()["exploration"]
    assert exploration["pathways"] and all(path["general"] for path in exploration["pathways"])
    assert len(exploration["plan"]["weeks"]) == 4
    preview_content = clinical_report.json()["parent_content"]
    assert preview_content is not None
    assert len(preview_content["dimensions"]) == 5

    approved_resp = await client.post(
        f"/api/v1/assessments/{session_id}/clinical-report/approve",
        json={"clinician_notes": "تأیید نهایی برای ارائه به خانواده."},
    )
    assert approved_resp.status_code == 200
    assert approved_resp.json()["clinician_review_status"] == "APPROVED"
    assert approved_resp.json()["clinician_notes"] == "تأیید نهایی برای ارائه به خانواده."
    assert approved_resp.json()["parent_content"] == preview_content

    async def revoked_clinician(path, credentials):
        return [{"role": "COUNSELOR", "status": "REJECTED"}]
    monkeypatch.setattr("app.api.v1.endpoints.assessments.auth_get", revoked_clinician)
    assert (await client.get("/api/v1/assessments/clinical/reports/grouped")).status_code == 403
    assert (await client.post(f"/api/v1/assessments/{session_id}/clinical-report/approve")).status_code == 403

    user["roles"] = ["ROLE_PARENT"]
    report = await client.get(f"/api/v1/assessments/{session_id}/report")
    assert report.status_code == 200
    assert report.json()["school_name"] == "School"
    assert report.json()["clinician_review_status"] == "APPROVED"
    assert report.json()["technical_audit"] is None
    assert report.json()["parent_content"] == preview_content
    assert report.json()["exploration"] == exploration
    preview = await client.post(f"/api/v1/assessments/{session_id}/exploration-preview", json={"interests": ["data"], "max_minutes": 10})
    assert preview.status_code == 200
    assert all(item["minutes"] <= 10 for item in preview.json()["activities"])
    assert (await client.post(f"/api/v1/assessments/{session_id}/exploration-preview", json={"interests": ["unknown"]})).status_code == 400
    assert report.json()["clinician_notes"] == "تأیید نهایی برای ارائه به خانواده."
    assert (await client.get(f"/api/v1/assessments/{session_id}/report")).json() == report.json()

    # Step 5: Verify subsequent action rejected
    post_complete_resp = await client.get(f"/api/v1/assessments/{session_id}/next-question")
    # Next question on completed session returns 409 Conflict
    assert post_complete_resp.status_code == 409


@pytest.mark.asyncio
async def test_selection_trace_security_rbac(test_client, seeded_data, monkeypatch):
    """
    VAHAB-03 Verification:
    Tests that /api/v1/internal/simulations/selection-trace is protected by RBAC:
    - STUDENT role -> 403 Forbidden
    - CLINICIAN / ADMIN role -> 200 OK
    """
    client, user = test_client
    async def clinical_access(path, credentials):
        if path.endswith('/active'):
            return {'active': True}
        return [{'role': role.removeprefix('ROLE_'), 'status': 'APPROVED'} for role in user['roles']]
    monkeypatch.setattr('app.api.v1.endpoints.assessments.auth_get', clinical_access)
    payload = {
        "seed": 42,
        "student_age": 12,
        "max_questions": 3,
    }

    # 1. As default STUDENT user -> 403 Forbidden
    resp_student = await client.post("/api/v1/internal/simulations/selection-trace", json=payload)
    assert resp_student.status_code == 403

    # 2. As CLINICIAN user -> 200 OK
    user["roles"] = ["ROLE_COUNSELOR"]
    resp_clinician = await client.post("/api/v1/internal/simulations/selection-trace", json=payload)
    assert resp_clinician.status_code == 200
    data = resp_clinician.json()
    assert data["seed"] == 42
    assert "steps" in data

    user["roles"] = ["ROLE_CLINIC_MANAGER"]
    assert (await client.post("/api/v1/internal/simulations/selection-trace", json=payload)).status_code == 200

    user["roles"] = ["ROLE_COUNSELOR"]
    async def inactive_clinic(path, credentials):
        if path.endswith('/active'):
            return {'active': False}
        return [{'role': 'COUNSELOR', 'status': 'APPROVED'}]
    monkeypatch.setattr('app.api.v1.endpoints.assessments.auth_get', inactive_clinic)
    assert (await client.post("/api/v1/internal/simulations/selection-trace", json=payload)).status_code == 403

    # 3. As ADMIN user -> 200 OK
    user["roles"] = ["ADMIN"]
    resp_admin = await client.post("/api/v1/internal/simulations/selection-trace", json=payload)
    assert resp_admin.status_code == 200

