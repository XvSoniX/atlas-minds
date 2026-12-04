"""Opt-in check against the isolated local Compose stack only."""

import os
from uuid import UUID, uuid4

import asyncpg
import httpx
import pytest


def national_id(seed: int) -> str:
    prefix = f"{seed % 1_000_000_000:09d}"
    remainder = sum(int(digit) * (10 - index) for index, digit in enumerate(prefix)) % 11
    return prefix + str(remainder if remainder < 2 else 11 - remainder)


@pytest.mark.asyncio
async def test_admin_student_crud_and_deletion_request():
    if os.environ.get("PHASE5_DISPOSABLE_CONFIRM") != "zango-phase5-isolated":
        pytest.skip("Run only on the disposable local stack")
    base = "http://modular-monolith:8090/api/v1/auth"
    suffix = uuid4().hex[:10]
    credentials = {"identifier": f"student-admin-{suffix}", "identifierType": "USERNAME", "password": "example-password"}
    async with httpx.AsyncClient(timeout=30) as client:
        registered = await client.post(base + "/register", json=credentials)
        assert registered.status_code == 201, registered.text
        db = await asyncpg.connect(host="postgres", user="phase9_auth", password="dev-only-auth", database="atlasminds_auth")
        try:
            assert await db.fetchval("select current_setting('cluster_name')") == "zango_phase9_isolated"
            await db.execute("INSERT INTO user_roles (user_id, role_id, assigned_at) SELECT $1, id, now() FROM roles WHERE name = 'ROLE_ADMIN'", UUID(registered.json()["id"]))
        finally:
            await db.close()
        login = await client.post(base + "/login", json=credentials)
        assert login.status_code == 200, login.text
        headers = {"Authorization": f"Bearer {login.json()['accessToken']}"}
        schools = await client.get(base + "/admin/organization-applications/all", headers=headers)
        assert schools.status_code == 200, schools.text
        school = next(item for item in schools.json() if item["kind"] == "SCHOOL" and item["status"] == "APPROVED")
        data = {"firstName": "Test", "lastName": "Student", "nationalId": national_id(uuid4().int),
                "parentMobileOne": "09123456789", "parentMobileTwo": None}
        created = await client.post(base + "/admin/students", params={"schoolId": school["id"]}, headers=headers, json=data)
        assert created.status_code == 201, created.text
        student_id = created.json()["id"]
        assert created.json()["active"]
        listed = await client.get(base + "/admin/students", headers=headers)
        assert listed.status_code == 200 and any(item["id"] == student_id for item in listed.json())
        changed = await client.put(base + f"/admin/students/{student_id}", headers=headers, json={**data, "firstName": "Updated"})
        assert changed.status_code == 200 and changed.json()["firstName"] == "Updated"
        requested = await client.post(base + f"/schools/{school['id']}/students/{student_id}/deletion-requests",
                                      headers=headers, json={"reason": "Duplicate test entry"})
        assert requested.status_code == 200 and requested.json()["status"] == "PENDING"
        blocked = await client.delete(base + f"/admin/students/{student_id}", headers=headers)
        assert blocked.status_code == 409
        decided = await client.post(base + f"/admin/student-deletion-requests/{requested.json()['id']}/decision",
                                    headers=headers, json={"approve": True, "note": ""})
        assert decided.status_code == 200 and decided.json()["status"] == "APPROVED"
        missing = await client.get(base + f"/admin/students/{student_id}", headers=headers)
        assert missing.status_code == 404
