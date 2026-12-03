import asyncio
import os
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.api.v1.endpoints.payments import mark_paid
from app.infrastructure.persistence.models.payment import AssessmentPaymentModel, DiscountModel, DiscountRedemptionModel


@pytest.mark.asyncio
@pytest.mark.skipif(os.getenv("PHASE4_DISPOSABLE_POSTGRES") != "true", reason="requires disposable PostgreSQL")
async def test_concurrent_redemptions_allow_only_one_success():
    url = os.environ["DATABASE_URL"]
    if not url.endswith("/phase4_test"):
        raise RuntimeError("Refusing to use a non-test database")
    engine = create_async_engine(url)
    factory = async_sessionmaker(engine, expire_on_commit=False)
    student, school, discount_id = str(uuid4()), str(uuid4()), str(uuid4())
    payment_ids = [str(uuid4()), str(uuid4())]
    async with factory() as db:
        db.add(DiscountModel(id=discount_id, code=str(uuid4()), school_id=school, percent=50,
                             expires_at=datetime.now(timezone.utc) + timedelta(days=1), active=True, created_by="admin"))
        await db.flush()
        for payment_id in payment_ids:
            db.add(AssessmentPaymentModel(id=payment_id, student_id=student, parent_id="parent", school_id=school,
                school_name="School", price=1000, amount=500, discount_id=discount_id, discount_percent=50, status="PENDING"))
        await db.commit()

    async def settle(payment_id):
        async with factory() as db:
            payment = await db.get(AssessmentPaymentModel, payment_id)
            try:
                await mark_paid(db, payment, school)
                await db.commit()
                return "PAID"
            except HTTPException as exc:
                await db.rollback()
                return exc.status_code

    results = await asyncio.gather(*(settle(payment_id) for payment_id in payment_ids))
    assert results.count("PAID") == 1 and results.count(409) == 1
    async with factory() as db:
        redemptions = (await db.scalars(select(DiscountRedemptionModel).where(DiscountRedemptionModel.discount_id == discount_id))).all()
        assert len(redemptions) == 1
    await engine.dispose()
