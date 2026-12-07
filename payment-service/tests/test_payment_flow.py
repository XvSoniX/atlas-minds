from datetime import datetime, timedelta, timezone
from uuid import uuid4

import httpx
import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app import api, gateway
from app.base import Base
from app.config import settings
from app.database import get_db_session
from app.main import app
from app.models import AssessmentPaymentModel, PaymentAttemptModel, PaymentEventModel
from app.security import AuthenticatedUser, token_verifier


@pytest.mark.asyncio
async def test_payment_log_and_assessment_grant(tmp_path, monkeypatch):
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'payment.db'}")
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)

    async def session():
        async with factory() as db:
            yield db

    async def child_context(student_id, credentials):
        return {"studentId": student_id, "age": 10, "schoolId": str(school_id),
                "schoolName": "Test School", "status": "ACTIVE"}

    async def eligible(age):
        assert age == 10

    grants = []

    async def grant(payment):
        grants.append(payment.id)
        return True

    school_id, student_id = uuid4(), uuid4()
    monkeypatch.setattr(token_verifier, "verify_token", lambda token: AuthenticatedUser(
        "admin" if token == "admin" else "parent", ["ADMIN" if token == "admin" else "PARENT"]))
    monkeypatch.setattr(api, "child_context", child_context)
    monkeypatch.setattr(api, "assessment_eligible", eligible)
    monkeypatch.setattr(api, "grant_assessment", grant)
    monkeypatch.setattr(settings, "MOCK_PAYMENT_GATEWAY_ENABLED", True)
    monkeypatch.setattr(settings, "APP_ENV", "test")
    monkeypatch.setattr(settings, "INTERNAL_SERVICE_TOKEN", "test-internal")
    app.dependency_overrides[get_db_session] = session
    try:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            price = await client.put("/api/v1/payments/admin/price", json={"amount": 10000},
                                     headers={"Authorization": "Bearer admin"})
            assert price.status_code == 200, price.text
            created = await client.post("/api/v1/payments", json={"student_id": str(student_id)},
                                        headers={"Authorization": "Bearer parent"})
            assert created.status_code == 201, created.text
            payment_id = created.json()["id"]
            paid = await client.post(f"/api/v1/payments/{payment_id}/mock-result", json={"success": True},
                                     headers={"Authorization": "Bearer parent"})
            assert paid.status_code == 200, paid.text
            assert paid.json()["status"] == "PAID" and paid.json()["grant_synced"] is True
            assert grants == [payment_id]
            unauthorized = await client.post(f"/api/v1/payments/internal/{payment_id}/started",
                                             json={"session_id": str(uuid4())})
            assert unauthorized.status_code == 401
            started = await client.post(f"/api/v1/payments/internal/{payment_id}/started",
                                        json={"session_id": str(uuid4())},
                                        headers={"X-Internal-Service-Token": "test-internal"})
            assert started.status_code == 200, started.text
        async with factory() as db:
            payment = await db.get(AssessmentPaymentModel, payment_id)
            attempts = (await db.scalars(select(PaymentAttemptModel).where(PaymentAttemptModel.payment_id == payment_id))).all()
            events = (await db.scalars(select(PaymentEventModel).where(PaymentEventModel.payment_id == payment_id))).all()
            assert payment.status == "STARTED"
            assert len(attempts) == 1 and attempts[0].status == "VERIFIED"
            assert {event.event_type for event in events} >= {
                "ORDER_CREATED", "ATTEMPT_CREATED", "PAYMENT_VERIFIED",
                "ASSESSMENT_GRANT_SYNCED", "ASSESSMENT_STARTED"}
    finally:
        app.dependency_overrides.clear()
        await engine.dispose()


@pytest.mark.asyncio
async def test_irankish_callback_confirms_before_grant(tmp_path, monkeypatch):
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'gateway.db'}")
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)

    async def session():
        async with factory() as db:
            yield db

    student_id, school_id = uuid4(), uuid4()

    async def child_context(student, credentials):
        return {"studentId": student, "age": 10, "schoolId": str(school_id),
                "schoolName": "Test School", "status": "ACTIVE"}

    async def eligible(age):
        assert age == 10

    confirmed, grants = [], []

    async def token(amount, request_id):
        return gateway.KishToken("TEST-TOKEN", datetime.now(timezone.utc) + timedelta(minutes=10))

    async def confirm(token, reference, trace, amount):
        confirmed.append((token, reference, trace, amount))

    async def grant(payment):
        grants.append(payment.id)
        return True

    monkeypatch.setattr(token_verifier, "verify_token", lambda token: AuthenticatedUser(
        "admin" if token == "admin" else "parent", ["ADMIN" if token == "admin" else "PARENT"]))
    monkeypatch.setattr(api, "child_context", child_context)
    monkeypatch.setattr(api, "assessment_eligible", eligible)
    monkeypatch.setattr(api, "grant_assessment", grant)
    monkeypatch.setattr(gateway, "configured", lambda: True)
    monkeypatch.setattr(gateway, "make_token", token)
    monkeypatch.setattr(gateway, "confirm", confirm)
    monkeypatch.setattr(settings, "IKC_ACCEPTOR_ID", "123456789012345")
    monkeypatch.setattr(settings, "IKC_RETURN_URL", "https://example.test/workspace")
    app.dependency_overrides[get_db_session] = session
    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            assert (await client.put("/api/v1/payments/admin/price", json={"amount": 1000},
                                     headers={"Authorization": "Bearer admin"})).status_code == 200
            created = await client.post("/api/v1/payments", json={"student_id": str(student_id)},
                                        headers={"Authorization": "Bearer parent"})
            payment_id = created.json()["id"]
            started = await client.post(f"/api/v1/payments/{payment_id}/irankish/start",
                                        headers={"Authorization": "Bearer parent"})
            assert started.status_code == 200 and started.json()["token"] == "TEST-TOKEN"
            async with factory() as db:
                attempt = await db.scalar(select(PaymentAttemptModel).where(PaymentAttemptModel.payment_id == payment_id))
                request_id = attempt.request_id
            callback = {"token": "TEST-TOKEN", "RequestId": "wrong", "acceptorId": settings.IKC_ACCEPTOR_ID,
                        "amount": "1000", "responseCode": "00", "retrievalReferenceNumber": "123456789012",
                        "systemTraceAuditNumber": "123456"}
            assert (await client.post("/api/v1/payments/callback/irankish", data=callback)).status_code == 303
            assert confirmed == [] and grants == []
            callback["RequestId"] = request_id
            result = await client.post("/api/v1/payments/callback/irankish", data=callback)
            assert result.status_code == 303 and "status=paid" in result.headers["location"]
            assert confirmed == [("TEST-TOKEN", "123456789012", "123456", 1000)]
            assert grants == [payment_id]
            assert (await client.post("/api/v1/payments/callback/irankish", data=callback)).status_code == 303
            assert len(confirmed) == 1
        async with factory() as db:
            payment = await db.get(AssessmentPaymentModel, payment_id)
            events = (await db.scalars(select(PaymentEventModel.event_type).where(PaymentEventModel.payment_id == payment_id))).all()
            assert payment.status == "PAID" and payment.grant_synced
            assert "CALLBACK_MISMATCH" in events and "PAYMENT_VERIFIED" in events
    finally:
        app.dependency_overrides.clear()
        await engine.dispose()



@pytest.mark.asyncio
async def test_reconcile_pascal_case_inquiry_and_retry_after_cancelled_callback(tmp_path, monkeypatch):
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'reconcile.db'}")
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)

    async def session():
        async with factory() as db:
            yield db

    student_id, school_id = uuid4(), uuid4()

    async def child_context(student, credentials):
        return {"studentId": student, "age": 10, "schoolId": str(school_id),
                "schoolName": "Test School", "status": "ACTIVE"}

    async def eligible(age):
        assert age == 10

    tokens = iter(["TOKEN-1", "TOKEN-2"])
    confirmed, grants = [], []

    async def token(amount, request_id):
        return gateway.KishToken(next(tokens), datetime.now(timezone.utc) + timedelta(minutes=10))

    async def confirm(tok, reference, trace, amount):
        confirmed.append((tok, reference, trace, amount))

    async def grant(payment):
        grants.append(payment.id)
        return True

    inquiries = []

    async def inquire(tok=None, request_id=None):
        return inquiries.pop(0)

    monkeypatch.setattr(token_verifier, "verify_token", lambda tok: AuthenticatedUser(
        "admin" if tok == "admin" else "parent", ["ADMIN" if tok == "admin" else "PARENT"]))
    monkeypatch.setattr(api, "child_context", child_context)
    monkeypatch.setattr(api, "assessment_eligible", eligible)
    monkeypatch.setattr(api, "grant_assessment", grant)
    monkeypatch.setattr(gateway, "configured", lambda: True)
    monkeypatch.setattr(gateway, "make_token", token)
    monkeypatch.setattr(gateway, "confirm", confirm)
    monkeypatch.setattr(gateway, "inquire", inquire)
    monkeypatch.setattr(settings, "IKC_TERMINAL_ID", "02000001")
    monkeypatch.setattr(settings, "IKC_ACCEPTOR_ID", "123456789012345")
    monkeypatch.setattr(settings, "IKC_RETURN_URL", "https://example.test/workspace")
    app.dependency_overrides[get_db_session] = session
    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            assert (await client.put("/api/v1/payments/admin/price", json={"amount": 1000},
                                     headers={"Authorization": "Bearer admin"})).status_code == 200
            created = await client.post("/api/v1/payments", json={"student_id": str(student_id)},
                                        headers={"Authorization": "Bearer parent"})
            payment_id = created.json()["id"]

            first = await client.post(f"/api/v1/payments/{payment_id}/irankish/start",
                                      headers={"Authorization": "Bearer parent"})
            assert first.status_code == 200 and first.json()["token"] == "TOKEN-1"
            async with factory() as db:
                attempt1 = await db.scalar(select(PaymentAttemptModel).where(PaymentAttemptModel.provider_transaction_id == "TOKEN-1"))
                req1 = attempt1.request_id

            # User cancels on gateway -> callback reports responseCode 17 -> attempt becomes UNKNOWN
            cancel_cb = {"token": "TOKEN-1", "RequestId": req1, "acceptorId": settings.IKC_ACCEPTOR_ID,
                         "amount": "1000", "responseCode": "17"}
            assert (await client.post("/api/v1/payments/callback/irankish", data=cancel_cb)).status_code == 303

            # Retrying start_irankish auto-reconciles UNKNOWN attempt via inquiry (not found) and issues TOKEN-2
            inquiries.append({"Status": False, "responseCode": "920"})
            second = await client.post(f"/api/v1/payments/{payment_id}/irankish/start",
                                       headers={"Authorization": "Bearer parent"})
            assert second.status_code == 200 and second.json()["token"] == "TOKEN-2"

            async with factory() as db:
                attempt2 = await db.scalar(select(PaymentAttemptModel).where(PaymentAttemptModel.provider_transaction_id == "TOKEN-2"))
                req2 = attempt2.request_id

            # Reconcile with PascalCase Status/Result and 5-digit systemTraceAuditNumber
            inquiries.append({
                "Status": True,
                "responseCode": "00",
                "Result": {
                    "tokenIdentity": "TOKEN-2",
                    "terminalId": "02000001",
                    "acceptorId": settings.IKC_ACCEPTOR_ID,
                    "retrievalReferenceNumber": "123456789012",
                    "systemTraceAuditNumber": "88710",
                    "amount": 1000,
                    "requestId": req2,
                    "isVerified": False,
                    "isReversed": False,
                    "responseCode": "00",
                },
            })
            reconciled = await client.post(f"/api/v1/payments/{payment_id}/irankish/reconcile",
                                           headers={"Authorization": "Bearer parent"})
            assert reconciled.status_code == 200
            assert reconciled.json()["status"] == "PAID"
            assert confirmed == [("TOKEN-2", "123456789012", "88710", 1000)]
            assert grants == [payment_id]
    finally:
        app.dependency_overrides.clear()
        await engine.dispose()
