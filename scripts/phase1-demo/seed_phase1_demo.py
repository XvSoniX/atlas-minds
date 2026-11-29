"""Create the phase-1 school demo through the gateway.

Passwords are written only to the gitignored .env.demo at the repo root.
The first ROLE_ADMIN cannot be granted over HTTP. On that first run the script
prints the SQL from docs/security.md and exits. Run it again after the insert.
"""
from __future__ import annotations

import json
import secrets
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ENV_PATH = ROOT / ".env.demo"
ADMIN_ROLE_ID = "6f1c0a3e-7b2d-4e91-9c4a-1d8e5a0b2f11"

ACCOUNTS = (
    ("CLINIC_ADMIN", "DEMO_CLINIC_ADMIN_USERNAME", "DEMO_CLINIC_ADMIN_PASSWORD", "demo.clinic.admin"),
    ("CLINICIAN", "DEMO_CLINICIAN_USERNAME", "DEMO_CLINICIAN_PASSWORD", "demo.clinician"),
    ("PARENT", "DEMO_PARENT_USERNAME", "DEMO_PARENT_PASSWORD", "demo.parent"),
    ("STUDENT", "DEMO_STUDENT_USERNAME", "DEMO_STUDENT_PASSWORD", "demo.student"),
)

ROLE_NAMES = {
    "CLINIC_ADMIN": "ROLE_CLINIC_ADMIN",
    "CLINICIAN": "ROLE_CLINICIAN",
    "PARENT": "ROLE_PARENT",
    "STUDENT": "ROLE_STUDENT",
}


def load_env(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.exists():
        return values
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key.strip()] = value.strip()
    return values


def write_env(path: Path, values: dict[str, str]) -> None:
    lines = [f"{key}={value}" for key, value in values.items()]
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def request(method: str, url: str, body: dict | None = None, token: str | None = None) -> tuple[int, dict | list | None]:
    data = None if body is None else json.dumps(body).encode("utf-8")
    headers = {"Accept": "application/json"}
    if body is not None:
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=30) as response:
            raw = response.read().decode("utf-8")
            parsed = json.loads(raw) if raw else None
            return response.status, parsed
    except urllib.error.HTTPError as error:
        raw = error.read().decode("utf-8")
        try:
            parsed = json.loads(raw) if raw else None
        except json.JSONDecodeError:
            parsed = {"detail": raw}
        return error.code, parsed


def ensure_passwords(env: dict[str, str]) -> None:
    env.setdefault("GATEWAY_URL", "http://localhost:8080")
    for _role, username_key, password_key, default_username in ACCOUNTS:
        env.setdefault(username_key, default_username)
        if not env.get(password_key):
            env[password_key] = secrets.token_urlsafe(18)
    write_env(ENV_PATH, env)


def register_or_login(base: str, username: str, password: str) -> tuple[str, str]:
    status, payload = request(
        "POST",
        f"{base}/api/v1/auth/register",
        {"identifier": username, "identifierType": "USERNAME", "password": password},
    )
    if status not in (200, 201, 409):
        raise SystemExit(f"register {username} failed: {status} {payload}")
    status, payload = request(
        "POST",
        f"{base}/api/v1/auth/login",
        {"identifier": username, "identifierType": "USERNAME", "password": password},
    )
    if status != 200 or not isinstance(payload, dict):
        raise SystemExit(f"login {username} failed: {status} {payload}")
    return str(payload["id"]), str(payload["accessToken"])


def role_catalog(base: str, token: str) -> dict[str, str]:
    status, payload = request("GET", f"{base}/api/v1/auth/admin/roles", token=token)
    if status in (401, 403):
        return {}
    if status != 200 or not isinstance(payload, list):
        raise SystemExit(f"role catalog failed: {status} {payload}")
    return {str(item["name"]): str(item["id"]) for item in payload}


def ensure_role(base: str, token: str, catalog: dict[str, str], name: str) -> str:
    if name in catalog:
        return catalog[name]
    status, payload = request(
        "POST",
        f"{base}/api/v1/auth/admin/roles",
        {"name": name, "description": name},
        token,
    )
    if status == 409:
        catalog.update(role_catalog(base, token))
        return catalog[name]
    if status not in (200, 201) or not isinstance(payload, dict):
        raise SystemExit(f"create role {name} failed: {status} {payload}")
    catalog[name] = str(payload["id"])
    return catalog[name]


def assign_role(base: str, token: str, user_id: str, role_id: str) -> None:
    status, payload = request(
        "POST",
        f"{base}/api/v1/auth/admin/users/{user_id}/roles",
        {"roleId": role_id},
        token,
    )
    if status not in (200, 204, 409):
        raise SystemExit(f"assign {role_id} to {user_id} failed: {status} {payload}")


def main() -> None:
    env = load_env(ENV_PATH)
    ensure_passwords(env)
    base = env["GATEWAY_URL"].rstrip("/")

    users: dict[str, dict[str, str]] = {}
    for role, username_key, password_key, _default in ACCOUNTS:
        user_id, token = register_or_login(base, env[username_key], env[password_key])
        users[role] = {"id": user_id, "token": token, "username": env[username_key]}
        env[f"DEMO_{role}_USER_ID"] = user_id

    admin = users["CLINIC_ADMIN"]
    catalog = role_catalog(base, admin["token"])
    if "ROLE_ADMIN" not in catalog and not catalog:
        print("The clinic-admin account can sign in, but it is not ROLE_ADMIN yet.")
        print("Run this once against auth-db, then run the script again:")
        print(
            "docker compose exec auth-db psql -U atlasminds -d atlasminds_auth -c "
            f"\"INSERT INTO user_roles (user_id, role_id, assigned_at) "
            f"VALUES ('{admin['id']}', '{ADMIN_ROLE_ID}', now());\""
        )
        write_env(ENV_PATH, env)
        raise SystemExit(2)

    catalog = role_catalog(base, admin["token"])
    if "ROLE_ADMIN" not in catalog:
        raise SystemExit("Admin token was accepted but ROLE_ADMIN is missing from the catalog.")

    for role, role_name in ROLE_NAMES.items():
        role_id = ensure_role(base, admin["token"], catalog, role_name)
        assign_role(base, admin["token"], users[role]["id"], role_id)
    assign_role(base, admin["token"], admin["id"], catalog["ROLE_ADMIN"])

    for role, username_key, password_key, _default in ACCOUNTS:
        user_id, token = register_or_login(base, env[username_key], env[password_key])
        users[role]["id"] = user_id
        users[role]["token"] = token

    org_id = env.get("DEMO_ORG_ID", "")
    if org_id:
        status, _payload = request("GET", f"{base}/api/v1/consulting/orgs/{org_id}", token=admin["token"])
        if status != 200:
            org_id = ""
    if not org_id:
        status, payload = request(
            "POST",
            f"{base}/api/v1/consulting/orgs",
            {"name": "مدرسه دمو اطلس", "type": "SCHOOL", "quotaLimit": 100},
            admin["token"],
        )
        if status not in (200, 201) or not isinstance(payload, dict):
            raise SystemExit(f"create organization failed: {status} {payload}")
        org_id = str(payload["id"])
        env["DEMO_ORG_ID"] = org_id

    status, members = request("GET", f"{base}/api/v1/consulting/orgs/{org_id}/members", token=admin["token"])
    member_ids = {str(item["authUserId"]) for item in members} if status == 200 and isinstance(members, list) else set()
    if users["CLINICIAN"]["id"] not in member_ids:
        status, invite = request(
            "POST",
            f"{base}/api/v1/consulting/orgs/{org_id}/invites",
            {"targetRole": "CLINICIAN", "title": "مشاور مدرسه", "validityDays": 30},
            admin["token"],
        )
        if status not in (200, 201) or not isinstance(invite, dict):
            raise SystemExit(f"invite clinician failed: {status} {invite}")
        status, accepted = request(
            "POST",
            f"{base}/api/v1/consulting/invites/{invite['inviteToken']}/accept",
            token=users["CLINICIAN"]["token"],
        )
        if status not in (200, 201):
            raise SystemExit(f"accept invite failed: {status} {accepted}")

    status, examinee = request("GET", f"{base}/api/v1/consulting/me/examinee", token=users["STUDENT"]["token"])
    if status == 404:
        status, examinee = request(
            "POST",
            f"{base}/api/v1/consulting/orgs/{org_id}/examinees",
            {
                "parentAuthUserId": users["PARENT"]["id"],
                "birthYearMonth": "2015-06",
                "gradeLevel": "5",
                "studentAuthUserId": users["STUDENT"]["id"],
            },
            admin["token"],
        )
        if status not in (200, 201) or not isinstance(examinee, dict):
            raise SystemExit(f"create examinee failed: {status} {examinee}")
    elif status != 200 or not isinstance(examinee, dict):
        raise SystemExit(f"read examinee failed: {status} {examinee}")

    env["DEMO_EXAMINEE_ID"] = str(examinee["id"])
    if not examinee.get("activeConsent"):
        status, consent = request(
            "POST",
            f"{base}/api/v1/consulting/examinees/{examinee['id']}/consents",
            {"accepted": True, "consentVersion": "v1", "revoke": False},
            users["PARENT"]["token"],
        )
        if status not in (200, 201):
            raise SystemExit(f"record consent failed: {status} {consent}")

    status, profile = request(
        "GET",
        f"{base}/api/v1/users/by-auth-id/{users['STUDENT']['id']}",
        token=users["STUDENT"]["token"],
    )
    if status == 404:
        status, profile = request(
            "POST",
            f"{base}/api/v1/users",
            {
                "authUserId": users["STUDENT"]["id"],
                "firstName": "دانش‌آموز",
                "lastName": "دمو",
                "dateOfBirth": "2015-06-15",
            },
            users["STUDENT"]["token"],
        )
        if status not in (200, 201):
            print(f"student profile was not created: {status} {profile}")
    elif status not in (200, 201):
        print(f"student profile was not read: {status} {profile}")

    write_env(ENV_PATH, env)
    print("Demo accounts are ready. Usernames and passwords are in .env.demo.")
    for role, _username_key, _password_key, _default in ACCOUNTS:
        print(f"{role}: {users[role]['username']}")


if __name__ == "__main__":
    try:
        main()
    except urllib.error.URLError as error:
        print(f"Gateway is not reachable: {error}")
        sys.exit(1)
