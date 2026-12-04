"""Opt-in end-to-end test against the disposable Phase 5 Compose stack."""
import asyncio
import os
from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

import asyncpg
import httpx
import pytest


pytestmark = [pytest.mark.asyncio, pytest.mark.skipif(
    os.getenv("PHASE5_DISPOSABLE_CONFIRM") != "zango-phase5-isolated",
    reason="requires the disposable Phase 5 Compose stack",
)]


async def test_java_review_resolution_synchronizes_to_assessment():
    suffix = uuid4().hex[:12]
    credentials = {"identifier": f"review-sync-{suffix}", "identifierType": "USERNAME", "password": "example-password"}
    auth_base = "http://modular-monolith:8090/api/v1/auth"
    consulting_base = "http://modular-monolith:8090/api/v1/consulting"
    assessment_base = "http://127.0.0.1:8000/api/v1/assessments"
    code = f"SYNC-{suffix}"
    async with httpx.AsyncClient(timeout=30) as client:
        registration = await client.post(auth_base + "/register", json=credentials)
        assert registration.status_code == 201, registration.text
        db = await asyncpg.connect(host="postgres", user="phase9_auth", password="dev-only-auth", database="atlasminds_auth")
        try:
            assert await db.fetchval("select current_setting('cluster_name')") == "zango_phase9_isolated"
            await db.execute("INSERT INTO user_roles (user_id, role_id, assigned_at) SELECT $1, id, now() FROM roles WHERE name = 'ROLE_ADMIN'", UUID(registration.json()["id"]))
        finally:
            await db.close()
        login = await client.post(auth_base + "/login", json=credentials)
        assert login.status_code == 200, login.text
        headers = {"Authorization": f"Bearer {login.json()['accessToken']}"}
        question = await client.post(assessment_base + "/admin/questions", headers=headers, json={
            "code": code, "content": "Sync test", "options": [{"key": "A", "text": "A"}],
            "correct_answer": "A", "dimensions": {"logical_reasoning": 1.0}, "difficulty": 0.1,
            "discrimination": 1.0, "min_age": 8, "max_age": 12,
        })
        assert question.status_code == 201, question.text
        review = await client.put(f"{consulting_base}/reviews/ITEM/{code}", headers=headers,
                                  json={"orgId": str(uuid4()), "targetVersion": "1.0", "status": "DRAFT", "relevance": 4, "suggestedAction": "KEEP"})
        assert review.status_code == 200, review.text
        for action, expected in [("HOLD", "DRAFT"), ("ACCEPTED", "PUBLISHED")]:
            response = await client.post(consulting_base + "/resolutions", headers=headers,
                json={"targetId": code, "targetVersion": "1.0", "action": action, "reason": "Integration test"})
            assert response.status_code == 201, response.text
            for _ in range(20):
                await asyncio.sleep(1)
                sync = await client.get(f"{consulting_base}/resolutions/{code}/sync", headers=headers)
                assert sync.status_code == 200, sync.text
                if sync.json() and not sync.json()[0]["pending"]:
                    break
            else:
                pytest.fail(f"Synchronization did not complete: {sync.text}")
            listed = await client.get(assessment_base + "/admin/questions", headers=headers)
            assert listed.status_code == 200, listed.text
            matched = [item for item in listed.json() if item["code"] == code]
            assert len(matched) == 1 and matched[0]["status"] == expected


async def test_reviewer_decision_controls_question_eligibility():
    suffix = uuid4().hex[:12]
    code = f"REVIEW-{suffix}"
    credentials = {"identifier": f"reviewer-{suffix}", "identifierType": "USERNAME", "password": "example-password"}
    auth_base = "http://modular-monolith:8090/api/v1/auth"
    assessment_base = "http://127.0.0.1:8000/api/v1/assessments"
    consulting_base = "http://modular-monolith:8090/api/v1/consulting"
    async with httpx.AsyncClient(timeout=30) as client:
        registered = await client.post(auth_base + "/register", json=credentials)
        assert registered.status_code == 201, registered.text
        db = await asyncpg.connect(host="postgres", user="phase9_auth", password="dev-only-auth", database="atlasminds_auth")
        try:
            assert await db.fetchval("select current_setting('cluster_name')") == "zango_phase9_isolated"
            await db.execute("INSERT INTO user_roles (user_id, role_id, assigned_at) SELECT $1, id, now() FROM roles WHERE name = 'ROLE_ADMIN'", UUID(registered.json()["id"]))
        finally:
            await db.close()
        login = await client.post(auth_base + "/login", json=credentials)
        assert login.status_code == 200, login.text
        headers = {"Authorization": f"Bearer {login.json()['accessToken']}"}
        created = await client.post(assessment_base + "/admin/questions", headers=headers, json={
            "code": code, "content": "Review gate test", "options": [{"key": "A", "text": "Yes"}],
            "correct_answer": "A", "dimensions": {"logical_reasoning": 1.0}, "difficulty": 0,
            "discrimination": 1.0, "min_age": 8, "max_age": 12,
        })
        assert created.status_code == 201, created.text
        assert created.json()["review_status"] == "PENDING" and not created.json()["is_active"]
        forbidden_activation = await client.put(assessment_base + f"/admin/questions/{created.json()['id']}/active", headers=headers, json={"active": True})
        assert forbidden_activation.status_code == 409
        org_id = str(uuid4())
        for action, expected in [("KEEP", "ACCEPTED"), ("NEEDS_REVISION", "NEEDS_REVISION"), ("DROP", "REJECTED")]:
            review = await client.put(f"{consulting_base}/reviews/ITEM/{code}", headers=headers, json={
                "orgId": org_id, "targetVersion": "1", "status": "SUBMITTED", "relevance": 4,
                "suggestedAction": action, "notes": "Clarify wording" if action == "NEEDS_REVISION" else "",
            })
            assert review.status_code == 200, review.text
            for _ in range(20):
                await asyncio.sleep(1)
                listed = await client.get(assessment_base + "/admin/questions", headers=headers)
                assert listed.status_code == 200, listed.text
                question = next(item for item in listed.json() if item["code"] == code)
                if question["review_status"] == expected:
                    break
            else:
                pytest.fail(f"Review decision did not synchronize: {action} -> {question}")
            assert question["is_active"] is (expected == "ACCEPTED")


async def test_registration_payment_assessment_report_and_transfer():
    suffix = uuid4().hex[:12]
    password = "example-password"
    auth_base = "http://modular-monolith:8090/api/v1/auth"
    assessment_base = "http://127.0.0.1:8000/api/v1/assessments"
    db = await asyncpg.connect(host="postgres", user="phase9_auth", password="dev-only-auth", database="atlasminds_auth")
    assert await db.fetchval("select current_setting('cluster_name')") == "zango_phase9_isolated"

    async with httpx.AsyncClient(timeout=30) as client:
        async def call(method, base, path, token=None, expected=200, **kwargs):
            response = await client.request(method, base + path, headers={"Authorization": f"Bearer {token}"} if token else {}, **kwargs)
            assert response.status_code == expected, f"{method} {path}: {response.status_code} {response.text}"
            return response.json() if response.content else None

        async def account(name):
            credentials = {"identifier": f"p5-{name}-{suffix}", "identifierType": "USERNAME", "password": password}
            registered = await call("POST", auth_base, "/register", expected=201, json=credentials)
            login = await call("POST", auth_base, "/login", json=credentials)
            return credentials, registered["id"], login["accessToken"]

        async def login(credentials):
            return (await call("POST", auth_base, "/login", json=credentials))["accessToken"]

        admin_credentials, admin_id, _ = await account("admin")
        try:
            inserted = await db.execute("INSERT INTO user_roles (user_id, role_id, assigned_at) SELECT $1, id, now() FROM roles WHERE name = 'ROLE_ADMIN'", UUID(admin_id))
            assert inserted == "INSERT 0 1"
        finally:
            await db.close()
        admin = await login(admin_credentials)

        async def approved(name, role, mobile, document=False, clinic_id=None, clinic_manager_token=None):
            credentials, _, token = await account(name)
            if name == "parent1":
                await call("GET", auth_base, "/children", token, 403)
                await call("GET", assessment_base, "/payments/price", token, 403)
            data = {"firstName": "Ali", "lastName": "Test", "nationalId": "0012345679", "mobile": mobile, "organizationName": "School"}
            application = await call("PUT", auth_base, f"/role-applications/{role}", token, json=data)
            path = f"/role-applications/{application['id']}"
            await call("POST", auth_base, path + "/otp", token, 204)
            if name == "parent1":
                await call("POST", auth_base, path + "/otp/verify", token, 400, json={"code": "00000"})
            await call("POST", auth_base, path + "/otp/verify", token, 204, json={"code": "12345"})
            if document:
                await call("PUT", auth_base, path + "/document", token, 204, files={"file": ("proof.pdf", b"%PDF-example", "application/pdf")})
            if role == "COUNSELOR":
                assert clinic_id and clinic_manager_token
                request = await call("POST", auth_base, path + "/clinic-request", token, json={"clinicId": clinic_id})
                await call("POST", auth_base, f"/clinics/{clinic_id}/counselors/{request['id']}/decision", clinic_manager_token, json={"approve": True})
            else:
                submitted = await call("POST", auth_base, path + "/submit", token)
                if submitted["status"] != "APPROVED":
                    await call("POST", auth_base, f"/admin/role-applications/{application['id']}/review", admin, json={"decision": "APPROVED"})
            return await login(credentials)

        manager1 = await approved("manager1", "SCHOOL_MANAGER", "09123456780", True)
        manager2 = await approved("manager2", "SCHOOL_MANAGER", "09123456784", True)
        parent1 = await approved("parent1", "PARENT", "09123456781")
        parent2 = await approved("parent2", "PARENT", "09123456782")
        parent3 = await approved("parent3", "PARENT", "09123456781")
        mismatch = await approved("mismatch", "PARENT", "09123456783")
        clinic_manager = await approved("clinicmanager", "CLINIC_MANAGER", "09123456787", True)
        clinic = await call("POST", auth_base, "/organization-applications/CLINIC", clinic_manager, json={"name": f"Clinic {suffix}", "centerType": "Clinic", "address": "Address", "telephone": "02112345678"})
        clinic_path = f"/organization-applications/{clinic['id']}"
        await call("PUT", auth_base, clinic_path + "/document", clinic_manager, 204, files={"file": ("license.pdf", b"%PDF-license", "application/pdf")})
        await call("POST", auth_base, clinic_path + "/submit", clinic_manager)
        await call("POST", auth_base, f"/admin/organization-applications/{clinic['id']}/review", admin, json={"decision": "APPROVED"})
        counselor_mobile = f"09{uuid4().int % 1000000000:09d}"
        invitation = await call("POST", auth_base, f"/clinics/{clinic['id']}/counselors", clinic_manager, json={"firstName": "Ali", "lastName": "Test", "mobile": counselor_mobile})
        counselor = await approved("counselor", "COUNSELOR", counselor_mobile, clinic_id=clinic["id"], clinic_manager_token=clinic_manager)

        async def school(manager, name):
            result = await call("POST", auth_base, "/organization-applications/SCHOOL", manager, json={"name": name})
            school_id = result["id"]
            await call("POST", auth_base, f"/organization-applications/{school_id}/submit", manager)
            await call("POST", auth_base, f"/admin/organization-applications/{school_id}/review", admin, json={"decision": "APPROVED"})
            return school_id

        school_name = f"Phase5 School A {suffix}"
        school1 = await school(manager1, school_name)
        school2 = await school(manager2, f"Phase5 School B {suffix}")
        digits = f"{uuid4().int % 1000000000:09d}"
        remainder = sum(int(digit) * (10 - index) for index, digit in enumerate(digits)) % 11
        national_id = digits + str(remainder if remainder < 2 else 11 - remainder)
        student = await call("POST", auth_base, f"/schools/{school1}/students", manager1, json={"firstName": "Ali", "lastName": "Test", "nationalId": national_id, "parentMobileOne": "09123456781", "parentMobileTwo": "09123456782"})
        student_id = student["id"]
        child = {"firstName": "Ali", "lastName": "Test", "nationalId": national_id, "birthDateJalali": "1394/01/01"}
        await call("POST", auth_base, "/children", parent1, 400, json={**child, "birthDateJalali": "1402/12/30"})
        await call("POST", auth_base, "/children", mismatch, 404, json=child)
        assert (await call("POST", auth_base, "/children", parent1, json=child))["schoolName"] == school_name
        await call("POST", auth_base, "/children", parent2, json=child)
        await call("POST", auth_base, "/children", parent3, 409, json=child)
        async def school_status(expected):
            statuses = await call("GET", assessment_base, f"/school-status?school_id={school1}", manager1)
            assert {item["student_id"]: item["status"] for item in statuses}[student_id] == expected

        await school_status("NOT_STARTED")
        await call("PUT", assessment_base, "/payments/admin/price", admin, json={"amount": 10000})

        async def discount(code, school_id, percent, expiry):
            await call("POST", assessment_base, "/payments/admin/discounts", admin, 201, json={"code": code, "school_id": school_id, "percent": percent, "expires_at": expiry.isoformat()})

        now = datetime.now(timezone.utc)
        code = f"P5{suffix}"
        await discount(code, school1, 50, now + timedelta(days=1))
        await discount(f"FREE{suffix}", school1, 100, now + timedelta(days=1))
        await discount(f"OTHER{suffix}", school2, 50, now + timedelta(days=1))
        await discount(f"EXPIRED{suffix}", school1, 50, now + timedelta(seconds=2))
        await asyncio.sleep(3)
        for invalid in (f"OTHER{suffix}", f"EXPIRED{suffix}"):
            await call("POST", assessment_base, "/payments", parent1, 422, json={"student_id": student_id, "discount_code": invalid})
        failed = await call("POST", assessment_base, "/payments", parent1, 201, json={"student_id": student_id, "discount_code": code})
        assert failed["amount"] == 5000
        assert (await call("POST", assessment_base, f"/payments/{failed['id']}/mock-result", parent1, json={"success": False}))["status"] == "FAILED"
        paid = await call("POST", assessment_base, "/payments", parent1, 201, json={"student_id": student_id, "discount_code": code})
        assert (await call("POST", assessment_base, f"/payments/{paid['id']}/mock-result", parent1, json={"success": True}))["status"] == "PAID"
        await call("POST", assessment_base, "/payments", parent1, 409, json={"student_id": student_id, "discount_code": code})
        free = await call("POST", assessment_base, "/payments", parent1, 201, json={"student_id": student_id, "discount_code": f"FREE{suffix}"})
        assert free["amount"] == 0 and free["status"] == "PAID"
        await call("POST", assessment_base, "/payments", parent1, 409, json={"student_id": student_id, "discount_code": f"FREE{suffix}"})
        await call("POST", assessment_base, "/start", parent1, 409, json={"student_id": student_id, "payment_id": failed["id"]})
        started = await call("POST", assessment_base, "/start", parent1, 201, json={"student_id": student_id, "payment_id": paid["id"]})
        session = started["session_id"]
        await school_status("IN_PROGRESS")
        await call("POST", assessment_base, "/start", parent1, 409, json={"student_id": student_id, "payment_id": paid["id"]})
        for _ in range(100):
            next_question = await call("GET", assessment_base, f"/{session}/next-question", parent1)
            if next_question["should_stop"]:
                break
            question = next_question["question"]
            await call("POST", assessment_base, f"/{session}/answers", parent1, json={"question_version_id": question["question_version_id"], "answer": {"selected_option": question["options"][0]["key"]}, "response_time_ms": 15000, "idempotency_key": uuid4().hex})
        else:
            pytest.fail("assessment did not finish after 100 answers")
        await school_status("COMPLETED")
        await call("GET", assessment_base, f"/{session}/report", parent1, 403)
        await call("GET", assessment_base, f"/{session}/report", manager1, 403)
        groups = await call("GET", assessment_base, "/clinical/reports/grouped", counselor)
        assert any(group["school_name"] == school_name and any(item["session_id"] == session for item in group["reports"]) for group in groups)
        await call("GET", assessment_base, f"/{session}/clinical-report", counselor)
        await call("POST", assessment_base, f"/{session}/clinical-report/approve", parent1, 403)
        approved = await call("POST", assessment_base, f"/{session}/clinical-report/approve", counselor)
        assert approved["clinician_review_status"] == "APPROVED"
        report1 = await call("GET", assessment_base, f"/{session}/report", parent1)
        assert report1 == await call("GET", assessment_base, f"/{session}/report", parent2)
        assert report1["technical_audit"] is None
        await call("POST", auth_base, f"/children/{student_id}/transfers", parent1, 400, json={"destinationSchoolId": str(uuid4())})
        transfer = await call("POST", auth_base, f"/children/{student_id}/transfers", parent1, json={"destinationSchoolId": school2})
        decision = f"/school-transfers/{transfer['id']}/decision"
        await call("POST", auth_base, decision, manager2, 403, json={"approve": True})
        assert (await call("POST", auth_base, decision, manager1, json={"approve": True}))["status"] == "DESTINATION_PENDING"
        assert (await call("POST", auth_base, decision, manager2, json={"approve": True}))["status"] == "COMPLETED"
        assert (await call("GET", auth_base, "/children", parent2))[0]["schoolId"] == school2
        groups = await call("GET", assessment_base, "/clinical/reports/grouped", counselor)
        assert any(group["school_name"] == school_name and any(item["session_id"] == session for item in group["reports"]) for group in groups)
        await call("DELETE", auth_base, f"/clinics/{clinic['id']}/counselors/{invitation['id']}", clinic_manager)
        await call("GET", assessment_base, "/clinical/reports/grouped", counselor, 403)
        await call("DELETE", auth_base, f"/schools/{school2}/students/{student_id}", manager2)
        assert await call("GET", assessment_base, f"/{session}/report", parent2) == report1
        await call("POST", assessment_base, "/payments", parent1, 409, json={"student_id": student_id})
        await call("POST", assessment_base, "/start", parent1, 409, json={"student_id": student_id, "payment_id": free["id"]})
